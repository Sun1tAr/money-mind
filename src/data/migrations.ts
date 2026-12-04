/**
 * Аддитивные идемпотентные миграции схемы — ЗД-002 (v1), ЗД-001 ИН-004 (v2),
 * ЗД-019 ИН-006 (v3), ЗД-002 ИН-002 (v4).
 *
 * Источник: docs/arch/ИН-001/data-model.md §8; docs/arch/ИН-004/data-model.md §6;
 *           docs/arch/ИН-006/data-model.md §6; docs/arch/ИН-002/data-model.md §7.
 * Правила: миграции применяются только вперёд, повторный запуск ничего не меняет
 * (контроль по `schema_version`; DDL использует `IF NOT EXISTS`), существующие данные
 * не теряются (миграции аддитивны).
 *
 * Каждая миграция применяется в одной транзакции (TM-N5): сбой оставляет прежнюю
 * `schema_version` без частичных изменений.
 */
import type { Db } from './db.ts';
import {
  CREATE_CATEGORY_KEY_INDEX,
  CREATE_SCHEMA_VERSION_TABLE,
  SCHEMA_V1,
  SCHEMA_V2,
  SCHEMA_V3,
  SCHEMA_V4,
  SCHEMA_VERSION,
} from './schema.ts';

/** Одна миграция: номер версии, список инструкций и данные-зависимые шаги. */
export interface Migration {
  version: number;
  statements: readonly string[];
  /**
   * Данные-зависимые шаги (нормализация имён), выполняются после `statements`
   * в той же транзакции. Для миграций из одних DDL не задаётся.
   */
  apply?: (db: Db) => Promise<void>;
}

/** Реестр миграций в порядке возрастания версии. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, statements: SCHEMA_V1 },
  { version: 2, statements: SCHEMA_V2 },
  { version: 3, statements: SCHEMA_V3, apply: applySchemaV3 },
  { version: 4, statements: SCHEMA_V4 },
];

/**
 * Нормализованный ключ имени категории: `trim` + Unicode-lowercase.
 *
 * `String.prototype.toLowerCase()` сворачивает регистр и для кириллицы
 * («Дом»/«дом»/«ДОМ» → «дом»), в отличие от `COLLATE NOCASE` SQLite (только ASCII).
 * [data-model §3.1; F-01]
 */
function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

/** Строка `CATEGORY` для шагов миграции v3. */
interface CategoryNameRow {
  id: string;
  name: string;
}

/**
 * Дедупликация имён категорий без учёта регистра (data-model §6, M0): у дубликатов по
 * нормализованному ключу более поздние (по `created_at`, затем `rowid`) получают
 * числовой суффикс « (N)» с сохранением исходного имени. Строки и ссылки счетов не
 * теряются; меняется только имя. [F-07]
 */
async function dedupeCategoryNames(db: Db): Promise<void> {
  const rows = await db.all<CategoryNameRow>(
    'SELECT id, name FROM CATEGORY ORDER BY created_at ASC, rowid ASC',
  );
  const claimed = new Set<string>();
  for (const row of rows) {
    const key = normalizeCategoryName(row.name);
    if (!claimed.has(key)) {
      claimed.add(key);
      continue;
    }
    let suffix = 2;
    let candidate = `${row.name} (${suffix})`;
    while (claimed.has(normalizeCategoryName(candidate))) {
      suffix += 1;
      candidate = `${row.name} (${suffix})`;
    }
    await db.run('UPDATE CATEGORY SET name = ? WHERE id = ?', [candidate, row.id]);
    claimed.add(normalizeCategoryName(candidate));
  }
}

/** Backfill `CATEGORY.name_key` из текущего `name` для всех существующих строк. [data-model §6] */
async function backfillCategoryNameKeys(db: Db): Promise<void> {
  const rows = await db.all<CategoryNameRow>('SELECT id, name FROM CATEGORY');
  for (const row of rows) {
    await db.run('UPDATE CATEGORY SET name_key = ? WHERE id = ?', [
      normalizeCategoryName(row.name),
      row.id,
    ]);
  }
}

/**
 * Данные-зависимые шаги миграции v3 (после `ALTER TABLE CATEGORY ADD COLUMN name_key`):
 * дедупликация имён, backfill `name_key`, создание уникального индекса `ux_category_key`.
 * Выполняются в той же транзакции, что и `statements`. [data-model §6]
 */
async function applySchemaV3(db: Db): Promise<void> {
  await dedupeCategoryNames(db);
  await backfillCategoryNameKeys(db);
  await db.exec(CREATE_CATEGORY_KEY_INDEX);
}

/**
 * Приводит схему хранилища к текущей версии.
 *
 * Включает контроль внешних ключей, создаёт таблицу версий, применяет недостающие
 * миграции в транзакции и фиксирует их версии. Безопасна к повторному вызову.
 */
export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec(CREATE_SCHEMA_VERSION_TABLE);

  const applied = await db.all<{ version: number }>(
    'SELECT version FROM schema_version',
  );
  const current = applied.reduce((max, row) => Math.max(max, row.version), 0);

  const pending = [...MIGRATIONS]
    .filter((migration) => migration.version > current)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    await db.transaction(async () => {
      for (const statement of migration.statements) {
        await db.exec(statement);
      }
      if (migration.apply) {
        await migration.apply(db);
      }
      await db.run(
        'INSERT INTO schema_version (version, applied_at) VALUES (?, ?)',
        [migration.version, Date.now()],
      );
    });
  }
}

export { SCHEMA_VERSION };
