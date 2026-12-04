/**
 * Тест структуры схемы v4 — ЗД-001 ИН-004 (v2), ЗД-019 ИН-006 (v3), ЗД-002 ИН-002 (v4).
 * Покрывает КП-015 (ТР-014, РШ-017).
 *
 * Фиксирует эталонную структуру схемы **v4** (ИН-002), независимую от `src/data/schema.ts`,
 * и сравнивает с ней фактическую схему БД после миграций: состав и порядок колонок каждой
 * таблицы, индексы, UNIQUE и FOREIGN KEY. Любое незаявленное поле/таблица/индекс дают
 * непустой diff и падение теста.
 *
 * Замена прежней проверки ИН-003 («схема v1 неизменна», КП-009): ИН-004, ИН-006 и ИН-002
 * осознанно меняют схему (v1 → v2 → v3 → v4, аддитивно). Совместимость чтения данных прежних
 * версий проверяется отдельно — `migration-v2.test.ts`, `migration-v3.test.ts`, `migration-v4.test.ts`.
 *
 * Источник эталона: docs/arch/ИН-004/data-model.md §2..§4; docs/arch/ИН-006/data-model.md §3.1, §6;
 * docs/arch/ИН-002/data-model.md §2..§4.
 * Драйвер — встроенный `node:sqlite` (реальный движок, база in-memory), без подмен.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { MIGRATIONS, migrate } from '../../src/data/migrations.ts';
import { SCHEMA_VERSION } from '../../src/data/schema.ts';

/**
 * In-memory реализация контракта `Db` поверх встроенного `node:sqlite`.
 * Устройство реализует тот же контракт другим драйвером (ЗД-008).
 */
function createInMemoryDb(): Db {
  const sqlite = new DatabaseSync(':memory:');
  let depth = 0;

  return {
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
    async run(sql: string, params: readonly SqlValue[] = []): Promise<RunResult> {
      const result = sqlite.prepare(sql).run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowid: result.lastInsertRowid,
      };
    },
    async all<T = Record<string, SqlValue>>(
      sql: string,
      params: readonly SqlValue[] = [],
    ): Promise<T[]> {
      return sqlite.prepare(sql).all(...params) as unknown as T[];
    },
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      const nested = depth > 0;
      const savepoint = `sp_${depth}`;
      sqlite.exec(nested ? `SAVEPOINT ${savepoint}` : 'BEGIN');
      depth += 1;
      try {
        const result = await fn();
        depth -= 1;
        sqlite.exec(nested ? `RELEASE ${savepoint}` : 'COMMIT');
        return result;
      } catch (error) {
        depth -= 1;
        sqlite.exec(nested ? `ROLLBACK TO ${savepoint}` : 'ROLLBACK');
        if (nested) sqlite.exec(`RELEASE ${savepoint}`);
        throw error;
      }
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };
}

/**
 * Эталонная структура схемы v4 — независимое описание, не выведенное из реализации.
 * Колонки: `имя:тип:NOT NULL:PK`. [data-model §2; ИН-006 §3.1; ИН-002 §2]
 */
const EXPECTED_COLUMNS: Record<string, readonly string[]> = {
  ACCOUNT: [
    'id:TEXT:0:1',
    'type:TEXT:1:0',
    'title:TEXT:1:0',
    'amount_minor:INTEGER:1:0',
    'link:TEXT:0:0',
    'description:TEXT:0:0',
    'plan_day:INTEGER:1:0',
    'due_day:INTEGER:1:0',
    'created_at:INTEGER:1:0',
    'updated_at:INTEGER:1:0',
    'category_id:TEXT:0:0',
    'payment_method:TEXT:0:0',
    'payment_value:TEXT:0:0',
  ],
  CONFIRMATION: [
    'id:TEXT:0:1',
    'account_id:TEXT:1:0',
    'period:TEXT:1:0',
    'confirmed_at:INTEGER:1:0',
    'actual_amount_minor:INTEGER:0:0',
  ],
  CATEGORY: [
    'id:TEXT:0:1',
    'name:TEXT:1:0',
    'created_at:INTEGER:1:0',
    'updated_at:INTEGER:1:0',
    'name_key:TEXT:0:0',
  ],
  NOTIFICATION_SETTINGS: [
    'id:INTEGER:0:1',
    'remind_time:TEXT:1:0',
    'out_mode:TEXT:1:0',
    'in_mode:TEXT:1:0',
    'show_amount:INTEGER:1:0',
    'updated_at:INTEGER:1:0',
  ],
  schema_version: ['version:INTEGER:1:0', 'applied_at:INTEGER:1:0'],
};

/** Индексы схемы v4: имя → таблица и колонки по порядку. [data-model §4; ИН-006 §3.1] */
const EXPECTED_INDEXES: Record<string, { table: string; columns: string[] }> = {
  idx_confirmation_account_id: { table: 'CONFIRMATION', columns: ['account_id'] },
  idx_account_category_id: { table: 'ACCOUNT', columns: ['category_id'] },
  ux_category_key: { table: 'CATEGORY', columns: ['name_key'] },
};

interface ColumnInfo {
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

/** Подпись колонки в сравнимом виде: `имя:тип:NOT NULL:PK`. */
function columnSignature(column: ColumnInfo): string {
  return `${column.name}:${column.type}:${column.notnull}:${column.pk}`;
}

/** Колонки таблицы в порядке объявления. */
async function tableColumns(db: Db, table: string): Promise<string[]> {
  const rows = await db.all<ColumnInfo>(`PRAGMA table_info(${table})`);
  return rows.map(columnSignature);
}

// --- КП-015: версия и реестр миграций --------------------------------------

test('КП-015: schema_version = 4 и зарегистрированы миграции v1, v2, v3, v4', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const rows = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );

  assert.deepEqual(rows.map((r) => r.version), [1, 2, 3, 4], 'применены все версии схемы');
  assert.equal(SCHEMA_VERSION, 4, 'константа SCHEMA_VERSION = 4');
  assert.deepEqual(
    MIGRATIONS.map((m) => m.version),
    [1, 2, 3, 4],
    'зарегистрированы миграции v1..v4',
  );
});

// --- КП-015: структура схемы v4 --------------------------------------------

test('КП-015: состав и порядок колонок таблиц совпадает со схемой v4', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  for (const [table, expected] of Object.entries(EXPECTED_COLUMNS)) {
    assert.deepEqual(await tableColumns(db, table), expected, `структура таблицы ${table}`);
  }
});

test('КП-015: схема v4 аддитивна — таблицы CATEGORY и NOTIFICATION_SETTINGS, прежние сохранены', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const tables = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );

  assert.deepEqual(
    tables.map((r) => r.name),
    ['ACCOUNT', 'CATEGORY', 'CONFIRMATION', 'NOTIFICATION_SETTINGS', 'schema_version'],
    'v1-таблицы не потеряны, добавлены CATEGORY и NOTIFICATION_SETTINGS',
  );
});

test('КП-015: индексы CONFIRMATION(account_id), ACCOUNT(category_id), CATEGORY(name_key) присутствуют', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  for (const [indexName, expected] of Object.entries(EXPECTED_INDEXES)) {
    const info = await db.all<{ name: string }>(`PRAGMA index_info(${indexName})`);
    assert.deepEqual(
      info.map((c) => c.name),
      expected.columns,
      `индекс ${indexName} по колонкам ${expected.columns.join(', ')}`,
    );
  }
});

test('КП-015: UNIQUE(account_id, period) и FK CASCADE на CONFIRMATION сохранены', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const indexList = await db.all<{ name: string; unique: number; origin: string }>(
    'PRAGMA index_list(CONFIRMATION)',
  );
  const unique = indexList.find((i) => i.unique === 1 && i.origin === 'u');
  assert.ok(unique, 'у CONFIRMATION есть UNIQUE-ограничение');
  const uniqueColumns = await db.all<{ name: string }>(`PRAGMA index_info(${unique.name})`);
  assert.deepEqual(
    uniqueColumns.map((c) => c.name),
    ['account_id', 'period'],
    'UNIQUE(account_id, period) без изменений',
  );

  const fks = await db.all<{ table: string; from: string; to: string; on_delete: string }>(
    'PRAGMA foreign_key_list(CONFIRMATION)',
  );
  assert.deepEqual(
    fks.map((fk) => ({ table: fk.table, from: fk.from, to: fk.to, onDelete: fk.on_delete })),
    [{ table: 'ACCOUNT', from: 'account_id', to: 'id', onDelete: 'CASCADE' }],
    'FK account_id → ACCOUNT.id ON DELETE CASCADE без изменений',
  );
});

test('КП-015/КП-024: уникальность CATEGORY задана индексом ux_category_key, а не UNIQUE-ограничением', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const indexList = await db.all<{ name: string; unique: number; origin: string }>(
    'PRAGMA index_list(CATEGORY)',
  );
  // `origin='pk'` — автоиндекс первичного ключа, `origin='u'` — UNIQUE-ограничение таблицы,
  // `origin='c'` — индекс, созданный `CREATE INDEX`. ИН-006 добавляет уникальный индекс
  // по нормализованному ключу (F-01), не пересоздавая таблицу (аддитивность).
  const constraints = indexList.filter((i) => i.unique === 1 && i.origin === 'u');
  assert.deepEqual(constraints, [], 'UNIQUE-ограничение таблицы CATEGORY не создаётся');

  const keyIndex = indexList.find((i) => i.name === 'ux_category_key');
  assert.ok(keyIndex, 'создан уникальный индекс ux_category_key');
  assert.equal(keyIndex.unique, 1, 'ux_category_key уникален');
});

test('КП-015: повторная migrate идемпотентна — версии и структура не дублируются', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);
  await migrate(db);

  const versions = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );
  assert.deepEqual(versions.map((r) => r.version), [1, 2, 3, 4], 'повторный запуск не добавляет версий');
  assert.deepEqual(
    await tableColumns(db, 'ACCOUNT'),
    EXPECTED_COLUMNS.ACCOUNT,
    'повторный запуск не дублирует колонки',
  );
});
