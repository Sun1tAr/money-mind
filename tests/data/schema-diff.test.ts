/**
 * Тест неизменности модели данных — ЗД-016. Покрывает КП-009 (ТР-009, РШ-017).
 *
 * ИН-003 — косметические правки; модель данных наследуется от ИН-001 без изменения.
 * Тест фиксирует эталонную схему ИН-001 (`ACCOUNT`, `CONFIRMATION`, `schema_version`
 * и индекс) — независимую от `src/data/schema.ts` — и сравнивает с ней фактическую
 * схему БД после миграций. Любое новое поле/таблица/индекс или изменённый инвариант
 * (CHECK/UNIQUE/FK) дают непустой diff и падение теста.
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок, база in-memory), без подмен.
 * Запуск (из каталога проекта):
 *   node --test --experimental-strip-types tests/data/schema-diff.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { MIGRATIONS, migrate } from '../../src/data/migrations.ts';
import { SCHEMA_VERSION } from '../../src/data/schema.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteConfirmationRepository } from '../../src/data/confirmation-repository.ts';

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
 * Эталонная схема выпущенного ИН-001 — источник истины, не зависящий от реализации.
 * [data-model.md §1; archive/ИН-001/docs/arch/data-model.md]
 */
const IN_001_SCHEMA: ReadonlyArray<{ name: string; sql: string }> = [
  {
    name: 'ACCOUNT',
    sql: `CREATE TABLE ACCOUNT (
      id           TEXT    PRIMARY KEY,
      type         TEXT    NOT NULL CHECK (type IN ('in', 'out')),
      title        TEXT    NOT NULL,
      amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
      link         TEXT,
      description  TEXT,
      plan_day     INTEGER NOT NULL CHECK (plan_day BETWEEN 1 AND 31),
      due_day      INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
      created_at   INTEGER NOT NULL,
      updated_at   INTEGER NOT NULL
    )`,
  },
  {
    name: 'CONFIRMATION',
    sql: `CREATE TABLE CONFIRMATION (
      id           TEXT    PRIMARY KEY,
      account_id   TEXT    NOT NULL,
      period       TEXT    NOT NULL,
      confirmed_at INTEGER NOT NULL,
      UNIQUE (account_id, period),
      FOREIGN KEY (account_id) REFERENCES ACCOUNT (id) ON DELETE CASCADE
    )`,
  },
  {
    name: 'schema_version',
    sql: `CREATE TABLE schema_version (
      version    INTEGER NOT NULL,
      applied_at INTEGER NOT NULL
    )`,
  },
  {
    name: 'idx_confirmation_account_id',
    sql: `CREATE INDEX idx_confirmation_account_id
      ON CONFIRMATION (account_id)`,
  },
];

/** Приводит DDL к сравнимому виду: единичные пробелы, без `IF NOT EXISTS` и `;`. */
function normalizeDdl(sql: string): string {
  return sql
    .replace(/\s+/g, ' ')
    .replace(/;\s*$/, '')
    .replace(/CREATE TABLE IF NOT EXISTS/i, 'CREATE TABLE')
    .replace(/CREATE INDEX IF NOT EXISTS/i, 'CREATE INDEX')
    .trim();
}

interface SchemaObject {
  name: string;
  sql: string;
}

/** Ключевые сущности схемы по алфавиту, без внутренних объектов SQLite. */
function toComparable(objects: readonly { name: string; sql: string }[]): SchemaObject[] {
  return objects
    .map((object) => ({ name: object.name, sql: normalizeDdl(object.sql) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// --- КП-009: модель данных не изменена -------------------------------------

test('КП-009: schema_version = 1 и единственная миграция v1 — без изменений', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const rows = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );

  assert.deepEqual(rows.map((r) => r.version), [1], 'в schema_version ровно одна запись версии 1');
  assert.equal(SCHEMA_VERSION, 1, 'константа SCHEMA_VERSION = 1');
  assert.deepEqual(MIGRATIONS.map((m) => m.version), [1], 'зарегистрирована только миграция v1');
});

test('КП-009: schema diff с моделью ИН-001 пуст — нет новых полей/таблиц/индексов', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const rows = await db.all<{ name: string; sql: string | null }>(
    "SELECT name, sql FROM sqlite_master " +
      "WHERE type IN ('table', 'index') AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL",
  );

  assert.deepEqual(
    toComparable(rows.map((r) => ({ name: r.name, sql: r.sql ?? '' }))),
    toComparable(IN_001_SCHEMA),
    'фактическая схема совпадает с моделью ИН-001: diff пуст',
  );
});

// --- КП-009: подтверждение и учёт работают как прежде ----------------------

test('КП-009: подтверждение счёта сохраняет сумму и статус как прежде', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  const accounts = new SqliteAccountRepository(db);
  const confirmations = new SqliteConfirmationRepository(db);

  const created = await accounts.create({
    type: 'out',
    title: 'Аренда офиса',
    amountMinor: 4_500_000,
    planDay: 5,
    dueDay: 10,
  });

  await confirmations.confirm(created.id, '2026-11');

  assert.equal((await accounts.get(created.id))?.amountMinor, 4_500_000, 'сумма счёта не изменилась');
  assert.equal(
    await confirmations.isConfirmed(created.id, '2026-11'),
    true,
    'статус подтверждения сохранён',
  );
});
