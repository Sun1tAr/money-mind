/**
 * Тесты `ConfirmationService.confirm` — ЗД-005. Покрывают КП-004, КП-005.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4, §5; data-model.md §3, §6; РШ-013
 * (подтверждение — отдельная запись на период `(account_id, YYYY-MM)`).
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок), база in-memory: проверяются
 * настоящий upsert и ограничение `UNIQUE(account_id, period)`, без подмены движка.
 * Запуск (без сторонних зависимостей, Node >= 22.18 — нативное исполнение TS):
 *   node --test tests/services/confirmation-service.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteConfirmationRepository } from '../../src/data/confirmation-repository.ts';
import { LocalConfirmationService } from '../../src/services/confirmation-service.ts';
import { LocalMonthViewService } from '../../src/services/month-view-service.ts';
import type { Account } from '../../src/domain/types.ts';

/** In-memory реализация контракта `Db` поверх встроенного `node:sqlite` (как в ЗД-002/ЗД-003). */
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

interface Harness {
  db: Db;
  accounts: SqliteAccountRepository;
  confirmations: SqliteConfirmationRepository;
  service: LocalConfirmationService;
  view: LocalMonthViewService;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const accounts = new SqliteAccountRepository(db);
  const confirmations = new SqliteConfirmationRepository(db);
  return {
    db,
    accounts,
    confirmations,
    service: new LocalConfirmationService(confirmations),
    view: new LocalMonthViewService({ accounts, confirmations }),
  };
}

type NewAccount = Omit<Account, 'id' | 'createdAt' | 'updatedAt'>;

function validInput(overrides: Partial<NewAccount> = {}): NewAccount {
  return {
    type: 'out',
    title: 'Платёж',
    amountMinor: 100_000,
    planDay: 5,
    dueDay: 10,
    ...overrides,
  };
}

// --- КП-004: подтверждение исходящего счёта ---------------------------------

test('КП-004: confirm фиксирует Confirmation за период для исходящего счёта', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput({ type: 'out', planDay: 5 }));

  await service.confirm(account.id, '2026-11');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored.length, 1);
  assert.equal(stored[0].accountId, account.id);
  assert.equal(stored[0].period, '2026-11');
});

// --- КП-005: подтверждение входящего счёта ----------------------------------

test('КП-005: confirm фиксирует Confirmation за период для входящего счёта', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput({ type: 'in', planDay: 6 }));

  await service.confirm(account.id, '2026-11');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored.length, 1);
  assert.equal(stored[0].accountId, account.id);
});

test('КП-004/005: после подтверждения вхождение переходит в состояние done', async (t) => {
  const { accounts, service, view } = await setup(t);
  const outgoing = await accounts.create(validInput({ type: 'out', planDay: 5 }));
  const incoming = await accounts.create(validInput({ type: 'in', planDay: 6 }));

  await service.confirm(outgoing.id, '2026-11');
  await service.confirm(incoming.id, '2026-11');

  const occurrences = await view.build('2026-11', { hideDone: false });
  const done = new Map(occurrences.map((o) => [o.account.id, o.done]));
  assert.equal(done.get(outgoing.id), true, 'исходящий счёт «оплачено»');
  assert.equal(done.get(incoming.id), true, 'входящий счёт «получено»');
});

// --- Идемпотентность: повторное нажатие -------------------------------------

test('повторное подтверждение обновляет confirmedAt, не создаёт дубль и не падает', async (t) => {
  const { db, accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  const realNow = Date.now;
  t.after(() => {
    Date.now = realNow;
  });

  Date.now = () => 1_000;
  await service.confirm(account.id, '2026-11');
  const first = (await confirmations.listByPeriod('2026-11'))[0];

  Date.now = () => 2_000;
  await assert.doesNotReject(() => service.confirm(account.id, '2026-11'));
  const second = (await confirmations.listByPeriod('2026-11'))[0];

  assert.equal(second.id, first.id, 'та же запись — дубля нет');
  assert.equal(first.confirmedAt, 1_000);
  assert.equal(second.confirmedAt, 2_000, 'confirmedAt обновлён');

  const rows = await db.all<{ n: number }>(
    'SELECT COUNT(*) AS n FROM CONFIRMATION WHERE account_id = ?',
    [account.id],
  );
  assert.equal(rows[0].n, 1);
});

// --- Независимость периодов -------------------------------------------------

test('подтверждение одного месяца не переносится на следующий', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  await service.confirm(account.id, '2026-11');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  assert.equal(await confirmations.isConfirmed(account.id, '2026-12'), false);
  assert.equal((await confirmations.listByPeriod('2026-12')).length, 0);
});

// --- Границы: валидация периода ---------------------------------------------

test('confirm отклоняет период не в формате YYYY-MM', async (t) => {
  const { accounts, service } = await setup(t);
  const account = await accounts.create(validInput());

  await assert.rejects(() => service.confirm(account.id, '2026/11'));
  await assert.rejects(() => service.confirm(account.id, '2026-13'));
  await assert.rejects(() => service.confirm(account.id, ''));
});
