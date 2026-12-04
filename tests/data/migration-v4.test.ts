/**
 * Тест миграции v3 → v4 — ЗД-002 ИН-002. Покрывает КП-006, КП-007, КП-015.
 *
 * Проверяет наблюдаемое поведение схемы v4 на реальном движке `node:sqlite` (in-memory):
 * - КП-006/КП-007: миграция создаёт singleton-таблицу `NOTIFICATION_SETTINGS` со строкой по
 *   умолчанию (`id=1`, `remind_time='12:00'`, `out_mode=in_mode='two_dates'`, `show_amount=0`);
 * - КП-015: версия схемы = 4, зарегистрированы миграции v1..v4, структура аддитивна;
 * - инварианты схемы: `CHECK (id = 1)` (ровно одна строка), формат `HH:MM`, допустимые режимы
 *   и флаг суммы (`0`/`1`);
 * - атомарность (в одной транзакции): сбой оставляет `schema_version = 3` без частичных изменений;
 * - идемпотентность повторного запуска.
 *
 * Драйвер — встроенный `node:sqlite`; миграция выполняется на подготовленном состоянии v3.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { MIGRATIONS, migrate } from '../../src/data/migrations.ts';
import {
  CREATE_CATEGORY_KEY_INDEX,
  CREATE_SCHEMA_VERSION_TABLE,
  SCHEMA_V1,
  SCHEMA_V2,
  SCHEMA_V3,
  SCHEMA_VERSION,
} from '../../src/data/schema.ts';

/** In-memory реализация контракта `Db` поверх встроенного `node:sqlite`. */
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

/** Приводит БД к состоянию схемы v3 (таблицы v1+v2+v3, записи версий 1, 2 и 3). */
async function seedV3(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec(CREATE_SCHEMA_VERSION_TABLE);
  for (const statement of SCHEMA_V1) {
    await db.exec(statement);
  }
  for (const statement of SCHEMA_V2) {
    await db.exec(statement);
  }
  for (const statement of SCHEMA_V3) {
    await db.exec(statement);
  }
  await db.exec(CREATE_CATEGORY_KEY_INDEX);
  for (const version of [1, 2, 3]) {
    await db.run('INSERT INTO schema_version (version, applied_at) VALUES (?, ?)', [
      version,
      1,
    ]);
  }
}

interface SettingsRow {
  id: number;
  remind_time: string;
  out_mode: string;
  in_mode: string;
  show_amount: number;
  updated_at: number;
}

async function readSettings(db: Db): Promise<SettingsRow[]> {
  return db.all<SettingsRow>('SELECT * FROM NOTIFICATION_SETTINGS ORDER BY id');
}

async function tableExists(db: Db, table: string): Promise<boolean> {
  const rows = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    [table],
  );
  return rows.length > 0;
}

async function appliedVersions(db: Db): Promise<number[]> {
  const rows = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );
  return rows.map((r) => r.version);
}

/** Обёртка `Db`, падающая на выбранной инструкции `exec`. */
function failingOnExec(db: Db, marker: string): Db {
  return {
    ...db,
    exec(sql: string): Promise<void> {
      if (sql.includes(marker)) {
        return Promise.reject(new Error(`имитация сбоя миграции на: ${marker}`));
      }
      return db.exec(sql);
    },
  };
}

// --- КП-015: версия и реестр миграций ---------------------------------------

test('КП-015: schema_version = 4 и зарегистрированы миграции v1..v4', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());

  await migrate(db);

  assert.deepEqual(await appliedVersions(db), [1, 2, 3, 4], 'применены все версии схемы');
  assert.equal(SCHEMA_VERSION, 4, 'константа SCHEMA_VERSION = 4');
  assert.deepEqual(
    MIGRATIONS.map((m) => m.version),
    [1, 2, 3, 4],
    'зарегистрированы миграции v1..v4',
  );
});

// --- КП-006/КП-007: таблица настроек и строка по умолчанию -------------------

test('КП-006/КП-007: миграция v3→v4 создаёт NOTIFICATION_SETTINGS со строкой по умолчанию', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV3(db);

  await migrate(db);

  assert.ok(await tableExists(db, 'NOTIFICATION_SETTINGS'), 'таблица настроек создана');

  const rows = await readSettings(db);
  assert.equal(rows.length, 1, 'ровно одна строка настроек');
  assert.equal(rows[0].id, 1, 'singleton-строка имеет id = 1');
  assert.equal(rows[0].remind_time, '12:00', 'КП-006: время по умолчанию 12:00');
  assert.equal(rows[0].out_mode, 'two_dates', 'КП-007: режим исходящих по умолчанию «Две даты»');
  assert.equal(rows[0].in_mode, 'two_dates', 'КП-007: режим входящих по умолчанию «Две даты»');
  assert.equal(rows[0].show_amount, 0, 'КП-015: показ суммы по умолчанию выключен');
  assert.ok(rows[0].updated_at > 0, 'updated_at заполнен (epoch ms)');
});

// --- Инварианты схемы --------------------------------------------------------

test('singleton: id = 1 обязателен, id = 2 и вторая строка id = 1 отклоняются', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  await assert.rejects(
    () =>
      db.run(
        "INSERT INTO NOTIFICATION_SETTINGS (id, remind_time, out_mode, in_mode, show_amount, updated_at) VALUES (2, '12:00', 'two_dates', 'two_dates', 0, 1)",
      ),
    'строка с id ≠ 1 отклоняется CHECK',
  );

  await assert.rejects(
    () =>
      db.run(
        "INSERT INTO NOTIFICATION_SETTINGS (id, remind_time, out_mode, in_mode, show_amount, updated_at) VALUES (1, '09:00', 'daily', 'off', 1, 1)",
      ),
    'вторая строка id = 1 отклоняется PRIMARY KEY',
  );

  assert.equal((await readSettings(db)).length, 1, 'в таблице осталась одна строка');
});

test('CHECK: недопустимый формат времени отклоняется схемой', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  await assert.rejects(() =>
    db.run(
      "UPDATE NOTIFICATION_SETTINGS SET remind_time = '9:00' WHERE id = 1",
    ),
  );
  await assert.rejects(() =>
    db.run(
      "UPDATE NOTIFICATION_SETTINGS SET remind_time = '12:0' WHERE id = 1",
    ),
  );
  await assert.doesNotReject(() =>
    db.run("UPDATE NOTIFICATION_SETTINGS SET remind_time = '23:59' WHERE id = 1"),
  );
});

test('CHECK: недопустимый режим и флаг суммы отклоняются схемой', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);

  await assert.rejects(() =>
    db.run("UPDATE NOTIFICATION_SETTINGS SET out_mode = 'sometimes' WHERE id = 1"),
  );
  await assert.rejects(() =>
    db.run("UPDATE NOTIFICATION_SETTINGS SET in_mode = 'two_dates2' WHERE id = 1"),
  );
  await assert.rejects(() =>
    db.run('UPDATE NOTIFICATION_SETTINGS SET show_amount = 2 WHERE id = 1'),
  );
  await assert.doesNotReject(() =>
    db.run("UPDATE NOTIFICATION_SETTINGS SET out_mode = 'daily', in_mode = 'off', show_amount = 1 WHERE id = 1"),
  );
});

// --- Аддитивность и идемпотентность -----------------------------------------

test('КП-015: схема v4 аддитивна — данные v3 сохранены, добавлена таблица настроек', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV3(db);
  await db.run(
    "INSERT INTO ACCOUNT (id, type, title, amount_minor, link, description, plan_day, due_day, created_at, updated_at, category_id, payment_method, payment_value) VALUES ('acc-1', 'out', 'Аренда', 100000, NULL, NULL, 5, 10, 1, 1, NULL, NULL, NULL)",
  );

  await migrate(db);

  const accounts = await db.all<{ id: string; title: string }>(
    'SELECT id, title FROM ACCOUNT WHERE id = ?',
    ['acc-1'],
  );
  assert.equal(accounts.length, 1, 'данные v3 не потеряны');
  assert.equal(accounts[0].title, 'Аренда');
  assert.ok(await tableExists(db, 'NOTIFICATION_SETTINGS'), 'таблица настроек добавлена');
});

test('миграция v3→v4 идемпотентна: повторный запуск не дублирует строку и версии', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV3(db);

  await migrate(db);
  await migrate(db);

  assert.deepEqual(await appliedVersions(db), [1, 2, 3, 4], 'повторный запуск не добавляет версий');
  assert.equal((await readSettings(db)).length, 1, 'INSERT OR IGNORE не создаёт вторую строку');
});

// --- Атомарность -------------------------------------------------------------

test('сбой миграции v3→v4 откатывается — schema_version = 3 без частичных изменений', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV3(db);

  const failing = failingOnExec(db, 'INSERT OR IGNORE INTO NOTIFICATION_SETTINGS');
  await assert.rejects(() => migrate(failing), /имитация сбоя миграции/);

  assert.deepEqual(await appliedVersions(db), [1, 2, 3], 'версия схемы осталась 3');
  assert.ok(
    !(await tableExists(db, 'NOTIFICATION_SETTINGS')),
    'частично созданная таблица откачена',
  );
});
