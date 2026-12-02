/**
 * Аддитивные идемпотентные миграции схемы — ЗД-002 (v1), ЗД-001 ИН-004 (v2).
 *
 * Источник: docs/arch/ИН-001/data-model.md §8; docs/arch/ИН-004/data-model.md §6.
 * Правила: миграции применяются только вперёд, повторный запуск ничего не меняет
 * (контроль по `schema_version`; DDL использует `IF NOT EXISTS`), существующие данные
 * не теряются (миграция v1→v2 аддитивна).
 *
 * Каждая миграция применяется в одной транзакции (TM-N5): сбой оставляет прежнюю
 * `schema_version` без частичных изменений.
 */
import type { Db } from './db.ts';
import {
  CREATE_SCHEMA_VERSION_TABLE,
  SCHEMA_V1,
  SCHEMA_V2,
  SCHEMA_VERSION,
} from './schema.ts';

/** Одна миграция: номер версии и список инструкций. */
export interface Migration {
  version: number;
  statements: readonly string[];
}

/** Реестр миграций в порядке возрастания версии. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, statements: SCHEMA_V1 },
  { version: 2, statements: SCHEMA_V2 },
];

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
      await db.run(
        'INSERT INTO schema_version (version, applied_at) VALUES (?, ?)',
        [migration.version, Date.now()],
      );
    });
  }
}

export { SCHEMA_VERSION };
