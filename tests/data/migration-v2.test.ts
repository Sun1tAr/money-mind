/**
 * Тест миграции v1 → v2 — ЗД-001 ИН-004. Покрывает КП-002, КП-003, КП-015.
 *
 * Проверяет наблюдаемое поведение схемы v2 на реальном движке `node:sqlite` (in-memory):
 * - backfill `out`+`link` → `payment_method='link'`/`payment_value` (data-model §6, M4);
 * - аддитивность и совместимость чтения строк v1 (КП-015, ТР-014);
 * - фактическую сумму закрытия периода `CONFIRMATION.actual_amount_minor` (КП-002/КП-003,
 *   R1/ADR-001) — на уровне данных: сохраняется, читается, обновляется upsert-ом, ≥ 0;
 * - транзакционность миграции (TM-N5): сбой оставляет `schema_version=1` без частичных
 *   изменений.
 *
 * Драйвер — встроенный `node:sqlite`; миграция выполняется на подготовленном состоянии v1.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { CREATE_SCHEMA_VERSION_TABLE, SCHEMA_V1 } from '../../src/data/schema.ts';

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

/** Приводит БД к состоянию схемы v1 (как до ИН-004): таблицы v1 + запись версии 1. */
async function seedV1(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec(CREATE_SCHEMA_VERSION_TABLE);
  for (const statement of SCHEMA_V1) {
    await db.exec(statement);
  }
  await db.run('INSERT INTO schema_version (version, applied_at) VALUES (1, ?)', [Date.now()]);
}

/** Вставляет строку ACCOUNT в схеме v1 (до миграции). */
async function insertV1Account(
  db: Db,
  account: { id: string; type: 'in' | 'out'; link: string | null },
): Promise<void> {
  await db.run(
    `INSERT INTO ACCOUNT
       (id, type, title, amount_minor, link, description, plan_day, due_day, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [account.id, account.type, 'Счёт', 100_000, account.link, null, 5, 10, 1, 1],
  );
}

interface AccountV2Row {
  id: string;
  type: string;
  link: string | null;
  payment_method: string | null;
  payment_value: string | null;
}

async function readAccount(db: Db, id: string): Promise<AccountV2Row> {
  const rows = await db.all<AccountV2Row>(
    'SELECT id, type, link, payment_method, payment_value FROM ACCOUNT WHERE id = ?',
    [id],
  );
  return rows[0];
}

async function columnNames(db: Db, table: string): Promise<string[]> {
  const rows = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.map((r) => r.name);
}

// --- Backfill способа оплаты из прежнего поля link (data-model §6, M4) ------

test('КП-015: миграция переносит link исходящих счетов в payment_method=link/payment_value', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV1(db);
  await insertV1Account(db, { id: 'out-http', type: 'out', link: 'https://bank.example/pay' });
  await insertV1Account(db, { id: 'out-empty', type: 'out', link: '' });
  await insertV1Account(db, { id: 'out-null', type: 'out', link: null });
  await insertV1Account(db, { id: 'out-nonhttp', type: 'out', link: 'ftp://bank.example/x' });
  await insertV1Account(db, { id: 'in-http', type: 'in', link: 'https://bank.example/pay' });

  await migrate(db);

  const http = await readAccount(db, 'out-http');
  assert.equal(http.payment_method, 'link', 'исходящий с link получает режим «ссылка»');
  assert.equal(http.payment_value, 'https://bank.example/pay', 'значение link перенесено');
  assert.equal(http.link, 'https://bank.example/pay', 'прежнее поле link не удалено (deprecated)');

  assert.deepEqual(
    { ...(await readAccount(db, 'out-empty')) },
    { id: 'out-empty', type: 'out', link: '', payment_method: null, payment_value: null },
    'пустой link не переносится',
  );
  assert.equal((await readAccount(db, 'out-null')).payment_method, null, 'NULL link не переносится');

  const nonHttp = await readAccount(db, 'out-nonhttp');
  assert.equal(nonHttp.payment_method, 'link', 'непустое значение вне http(s) переносится как есть');
  assert.equal(nonHttp.payment_value, 'ftp://bank.example/x', 'значение копируется без фильтра (F3)');

  const income = await readAccount(db, 'in-http');
  assert.equal(income.payment_method, null, 'у дохода (type=in) способ оплаты остаётся NULL');
  assert.equal(income.payment_value, null, 'у дохода (type=in) реквизит остаётся NULL');
});

// --- Совместимость и аддитивность (КП-015) ---------------------------------

test('КП-015: данные v1 читаются после миграции, колонки v1 сохранены', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV1(db);
  await insertV1Account(db, { id: 'acc-1', type: 'out', link: null });
  await db.run(
    'INSERT INTO CONFIRMATION (id, account_id, period, confirmed_at) VALUES (?, ?, ?, ?)',
    ['conf-1', 'acc-1', '2026-11', 1],
  );

  await migrate(db);

  const account = await readAccount(db, 'acc-1');
  assert.equal(account.id, 'acc-1', 'счёт v1 читается');
  assert.ok((await columnNames(db, 'ACCOUNT')).includes('link'), 'колонка link сохранена (deprecated)');

  const confirmation = await db.all<{ period: string; actual_amount_minor: number | null }>(
    'SELECT period, actual_amount_minor FROM CONFIRMATION WHERE id = ?',
    ['conf-1'],
  );
  assert.deepEqual(
    confirmation.map((row) => ({ ...row })),
    [{ period: '2026-11', actual_amount_minor: null }],
    'подтверждение v1 читается, фактическая сумма NULL без падения',
  );
});

// --- Фактическая сумма закрытия периода (КП-002, КП-003; R1/ADR-001) -------

test('КП-002/КП-003: CONFIRMATION сохраняет и обновляет фактическую сумму, плановой нет', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);
  await insertV1Account(db, { id: 'acc-1', type: 'out', link: null });

  assert.ok(
    !(await columnNames(db, 'CONFIRMATION')).includes('amount_minor'),
    'плановая сумма в закрытии периода не дублируется (инвариант 2)',
  );

  // Подтверждение с фактической суммой 970 ₽ (97000 копеек) — КП-002.
  await db.run(
    `INSERT INTO CONFIRMATION (id, account_id, period, actual_amount_minor, confirmed_at)
     VALUES (?, ?, ?, ?, ?)`,
    ['conf-1', 'acc-1', '2026-11', 97_000, 1],
  );
  const saved = await db.all<{ actual_amount_minor: number }>(
    'SELECT actual_amount_minor FROM CONFIRMATION WHERE account_id = ? AND period = ?',
    ['acc-1', '2026-11'],
  );
  assert.equal(saved[0].actual_amount_minor, 97_000, 'сохранена фактическая сумма, не плановая');

  // Повторное подтверждение (upsert) обновляет фактическую сумму — КП-003.
  await db.run(
    `INSERT INTO CONFIRMATION (id, account_id, period, actual_amount_minor, confirmed_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (account_id, period) DO UPDATE
       SET actual_amount_minor = excluded.actual_amount_minor`,
    ['conf-2', 'acc-1', '2026-11', 100_000, 2],
  );
  const updated = await db.all<{ actual_amount_minor: number }>(
    'SELECT actual_amount_minor FROM CONFIRMATION WHERE account_id = ? AND period = ?',
    ['acc-1', '2026-11'],
  );
  assert.equal(updated[0].actual_amount_minor, 100_000, 'upsert обновил фактическую сумму');
});

test('КП-002: отрицательная фактическая сумма отклоняется схемой (>= 0)', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await migrate(db);
  await insertV1Account(db, { id: 'acc-1', type: 'out', link: null });

  await assert.rejects(() =>
    db.run(
      `INSERT INTO CONFIRMATION (id, account_id, period, actual_amount_minor, confirmed_at)
       VALUES (?, ?, ?, ?, ?)`,
      ['conf-bad', 'acc-1', '2026-11', -1, 1],
    ),
  );
});

// --- Транзакционность миграции (TM-N5) -------------------------------------

/**
 * Обёртка `Db`, делегирующая реальному драйверу, но падающая на выбранной инструкции
 * `exec`. Имитирует сбой миграции в середине, после части DDL.
 */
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

test('TM-N5: сбой миграции откатывается — schema_version=1 без частичных изменений', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV1(db);
  await insertV1Account(db, { id: 'acc-1', type: 'out', link: 'https://bank.example/pay' });

  const failing = failingOnExec(db, 'idx_account_category_id');

  await assert.rejects(() => migrate(failing), /имитация сбоя миграции/);

  const versions = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );
  assert.deepEqual(versions.map((r) => r.version), [1], 'версия схемы осталась 1');

  const tables = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  assert.ok(
    !tables.some((r) => r.name === 'CATEGORY'),
    'частично созданная CATEGORY откачена',
  );
  assert.ok(
    !(await columnNames(db, 'ACCOUNT')).includes('category_id'),
    'ACCOUNT без частично добавленных колонок',
  );
  assert.ok(
    !(await columnNames(db, 'CONFIRMATION')).includes('actual_amount_minor'),
    'CONFIRMATION без частично добавленных колонок',
  );

  const account = await db.all<{ id: string; link: string | null }>(
    'SELECT id, link FROM ACCOUNT WHERE id = ?',
    ['acc-1'],
  );
  assert.equal(account[0].link, 'https://bank.example/pay', 'данные v1 не изменены после отката');
});
