/**
 * Тесты `AccountService` — ЗД-004. Покрывают КП-010, КП-012, КП-013.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §3, §5, §6; РШ-019, РШ-020.
 * Драйвер — встроенный `node:sqlite` (реальный движок SQLite), база in-memory:
 * проверяются настоящие транзакция удаления и каскад подтверждений, без подмены движка.
 * Запуск (без сторонних зависимостей, Node >= 22.18 — нативное исполнение TS):
 *   node --test --experimental-test-coverage tests/services/account-service.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteConfirmationRepository } from '../../src/data/confirmation-repository.ts';
import { AccountServiceImpl } from '../../src/services/account-service.ts';

/** In-memory реализация контракта `Db` поверх встроенного `node:sqlite` (как в ЗД-002). */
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
  service: AccountServiceImpl;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const accounts = new SqliteAccountRepository(db);
  const confirmations = new SqliteConfirmationRepository(db);
  return { db, accounts, confirmations, service: new AccountServiceImpl(accounts) };
}

/** «Сырая» форма создания счёта с полным набором полей. */
function form(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'out',
    title: 'Аренда офиса',
    amountMinor: 4_500_000,
    link: 'https://bank.example/pay',
    description: 'Ежемесячный платёж',
    planDay: 5,
    dueDay: 10,
    ...overrides,
  };
}

// --- КП-010: создание счёта -------------------------------------------------

test('КП-010: create сохраняет счёт с указанными полями', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(form());

  assert.equal(result.ok, true);
  if (!result.ok) return;

  const stored = await accounts.get(result.account.id);
  assert.deepEqual(stored, result.account);
  assert.equal(stored?.type, 'out');
  assert.equal(stored?.title, 'Аренда офиса');
  assert.equal(stored?.amountMinor, 4_500_000);
  assert.equal(stored?.link, 'https://bank.example/pay');
  assert.equal(stored?.description, 'Ежемесячный платёж');
  assert.equal(stored?.planDay, 5);
  assert.equal(stored?.dueDay, 10);
});

test('КП-010: create нормализует числовые поля, введённые строкой', async (t) => {
  const { service } = await setup(t);

  const result = await service.create(form({ amountMinor: '123456', planDay: '3', dueDay: '28' }));

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.amountMinor, 123456);
  assert.equal(result.account.planDay, 3);
  assert.equal(result.account.dueDay, 28);
});

test('КП-010: create без необязательных полей сохраняется без link и description', async (t) => {
  const { service } = await setup(t);

  const result = await service.create(form({ link: '', description: '' }));

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.link, undefined);
  assert.equal(result.account.description, undefined);
});

test('КП-010: create с невалидным вводом возвращает все ошибки и не сохраняет', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create({
    type: 'out',
    title: '   ',
    amountMinor: -5,
    planDay: 0,
    dueDay: 40,
  });

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['title', 'amountMinor', 'planDay', 'dueDay'],
  );
  assert.equal((await accounts.list()).length, 0, 'частичного сохранения нет');
});

test('КП-010: create отклоняет небезопасную схему ссылки (TM-I4) и не сохраняет', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(form({ link: 'javascript:alert(1)' }));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['link'],
  );
  assert.equal((await accounts.list()).length, 0);
});

// --- КП-012: редактирование счёта -------------------------------------------

test('КП-012: update сохраняет изменённые поля, id и createdAt не меняются', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({
      title: 'Аренда склада',
      amountMinor: 5_000_000,
      planDay: 7,
      dueDay: 20,
      link: 'https://bank.example/new',
    }),
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.id, created.account.id);
  assert.equal(result.account.createdAt, created.account.createdAt);

  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.title, 'Аренда склада');
  assert.equal(stored?.amountMinor, 5_000_000);
  assert.equal(stored?.planDay, 7);
  assert.equal(stored?.dueDay, 20);
  assert.equal(stored?.link, 'https://bank.example/new');
});

test('КП-012: update не сбрасывает подтверждение текущего периода (РШ-019)', async (t) => {
  const { confirmations, service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;
  await confirmations.confirm(created.account.id, '2026-11');

  const result = await service.update(created.account.id, form({ title: 'Новое имя', planDay: 9 }));
  assert.equal(result.ok, true);

  assert.equal(
    await confirmations.isConfirmed(created.account.id, '2026-11'),
    true,
    'подтверждение за период сохранено',
  );
  assert.equal((await confirmations.listByPeriod('2026-11')).length, 1, 'дубля не появилось');
});

test('КП-012: update с невалидным вводом возвращает ошибки и не меняет сохранённый счёт', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form({ title: 'Исходное' }));
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(created.account.id, form({ title: '', amountMinor: -1 }));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['title', 'amountMinor'],
  );

  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.title, 'Исходное', 'счёт не изменён');
  assert.equal(stored?.amountMinor, created.account.amountMinor);
});

test('КП-012: update очищает необязательную ссылку пустым значением', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(created.account.id, form({ link: '' }));

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.link, undefined);
});

// --- КП-013: удаление счёта -------------------------------------------------

test('КП-013: remove удаляет счёт из хранилища', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;

  await service.remove(created.account.id);

  assert.equal(await accounts.get(created.account.id), undefined);
  assert.equal((await accounts.list()).length, 0);
});

test('КП-013: remove каскадно удаляет подтверждения счёта', async (t) => {
  const { db, confirmations, service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;
  await confirmations.confirm(created.account.id, '2026-11');
  await confirmations.confirm(created.account.id, '2026-12');

  await service.remove(created.account.id);

  const rows = await db.all<{ n: number }>(
    'SELECT COUNT(*) AS n FROM CONFIRMATION WHERE account_id = ?',
    [created.account.id],
  );
  assert.equal(rows[0].n, 0);
  assert.equal(await confirmations.isConfirmed(created.account.id, '2026-11'), false);
});

test('КП-013: remove идемпотентен — повторный вызов не падает', async (t) => {
  const { service } = await setup(t);
  const created = await service.create(form());
  assert.equal(created.ok, true);
  if (!created.ok) return;

  await service.remove(created.account.id);
  await assert.doesNotReject(() => service.remove(created.account.id));
});

test('remove для неизвестного id не падает (идемпотентность)', async (t) => {
  const { service } = await setup(t);
  await assert.doesNotReject(() => service.remove('нет-такого-id'));
});
