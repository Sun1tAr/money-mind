/**
 * Тесты `AccountService` — ЗД-004 (ИН-001), ЗД-006 (ИН-004), ЗД-025 (ИН-006).
 * Покрывают КП-010, КП-012, КП-013 (регрессия ИН-001),
 * КП-005, КП-008, КП-009, КП-010, КП-013, КП-014 (ИН-004) и
 * КП-021 (идентификатор приложения в режиме `app`, ИН-006).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §3, §5, §6; docs/arch/ИН-004/api/contracts.md
 *           §1, §2, §3, §5; docs/arch/ИН-006/data-model.md §3.2 (D7), §5 (инварианты 3–5);
 *           adr/002; РШ-006, РШ-011..РШ-015.
 * Драйвер — встроенный `node:sqlite` (реальный движок SQLite), база in-memory:
 * проверяются настоящие сохранение, перезапись и очистка полей, без подмены движка.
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
import { SqliteCategoryRepository } from '../../src/data/category-repository.ts';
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
  categories: SqliteCategoryRepository;
  confirmations: SqliteConfirmationRepository;
  service: AccountServiceImpl;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const accounts = new SqliteAccountRepository(db);
  const categories = new SqliteCategoryRepository(db);
  const confirmations = new SqliteConfirmationRepository(db);
  return { db, accounts, categories, confirmations, service: new AccountServiceImpl(accounts) };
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

// --- КП-010 (ИН-001): создание счёта ----------------------------------------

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

// --- КП-012 (ИН-001): редактирование счёта ---------------------------------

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

// --- КП-013 (ИН-001): удаление счёта ---------------------------------------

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

// --- КП-005: одна категория на счёт (перезапись) ---------------------------

test('КП-005: create сохраняет categoryId', async (t) => {
  const { accounts, categories, service } = await setup(t);
  const dom = await categories.create({ name: 'Дом' });

  const result = await service.create(form({ categoryId: dom.id }));

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.categoryId, dom.id);
  assert.equal((await accounts.get(result.account.id))?.categoryId, dom.id);
});

test('КП-005: повторное назначение категории перезаписывает прежнюю', async (t) => {
  const { accounts, categories, service } = await setup(t);
  const dom = await categories.create({ name: 'Дом' });
  const work = await categories.create({ name: 'Работа' });

  const created = await service.create(form({ categoryId: dom.id }));
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(created.account.id, form({ categoryId: work.id }));

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.categoryId, work.id, 'у счёта ровно одна категория — «Работа»');
  assert.notEqual(stored?.categoryId, dom.id, 'счёт не принадлежит двум категориям');
});

test('КП-005: категорию можно снять (пустое значение → без категории)', async (t) => {
  const { accounts, categories, service } = await setup(t);
  const dom = await categories.create({ name: 'Дом' });
  const created = await service.create(form({ categoryId: dom.id }));
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(created.account.id, form({ categoryId: '' }));

  assert.equal(result.ok, true);
  assert.equal((await accounts.get(created.account.id))?.categoryId, undefined);
});

// --- КП-008/КП-009: способ оплаты у расхода ---------------------------------

test('КП-008: выбранный режим способа оплаты сохраняется и переоткрывается', async (t) => {
  const { accounts, service } = await setup(t);

  const created = await service.create(form({ paymentMethod: 'app', paymentValue: '' }));
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.account.paymentMethod, 'app');

  const reopened = await accounts.get(created.account.id);
  assert.equal(reopened?.paymentMethod, 'app', 'выбран режим «приложение на устройстве»');
  assert.equal(reopened?.paymentValue, undefined, 'режим app значения не хранит');
});

test('КП-009: доступны и сохраняются три режима способа оплаты', async (t) => {
  const { accounts, service } = await setup(t);

  const link = await service.create(
    form({ paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );
  assert.equal(link.ok, true);
  if (!link.ok) return;
  const storedLink = await accounts.get(link.account.id);
  assert.equal(storedLink?.paymentMethod, 'link');
  assert.equal(storedLink?.paymentValue, 'https://bank.example/pay');

  const app = await service.create(form({ paymentMethod: 'app', paymentValue: '' }));
  assert.equal(app.ok, true);
  if (!app.ok) return;
  assert.equal((await accounts.get(app.account.id))?.paymentMethod, 'app');

  const bank = await service.create(
    form({ paymentMethod: 'bank', paymentValue: '+7 999 123-45-67' }),
  );
  assert.equal(bank.ok, true);
  if (!bank.ok) return;
  const storedBank = await accounts.get(bank.account.id);
  assert.equal(storedBank?.paymentMethod, 'bank');
  assert.equal(storedBank?.paymentValue, '+7 999 123-45-67');
});

test('КП-009: небезопасная схема ссылки отклоняется и не сохраняется (TM-N4)', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(
    form({ paymentMethod: 'link', paymentValue: 'javascript:alert(1)' }),
  );

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['paymentValue'],
  );
  assert.equal((await accounts.list()).length, 0);
});

test('КП-009: неизвестный режим отклоняется и не сохраняется', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(form({ paymentMethod: 'card', paymentValue: '1234' }));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['paymentMethod'],
  );
  assert.equal((await accounts.list()).length, 0);
});

test('КП-010: у счёта один способ оплаты — смена режима перезаписывает пару', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(
    form({ paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({ paymentMethod: 'bank', paymentValue: '+7 999 123-45-67' }),
  );

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.paymentMethod, 'bank', 'сохранён только выбранный способ');
  assert.equal(stored?.paymentValue, '+7 999 123-45-67');
});

test('КП-010: update сохраняет способ оплаты расхода при повторном сохранении', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(
    form({ paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({ title: 'Новое имя', paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );

  assert.equal(result.ok, true);
  assert.equal((await accounts.get(created.account.id))?.paymentMethod, 'link');
});

// --- КП-013/КП-014 + инвариант 5: у дохода способа оплаты нет --------------

test('КП-013: create входящего счёта принудительно очищает способ оплаты', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(
    form({ type: 'in', paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.paymentMethod, undefined);
  assert.equal(result.account.paymentValue, undefined);

  const stored = await accounts.get(result.account.id);
  assert.equal(stored?.paymentMethod, undefined, 'у дохода способ оплаты не хранится');
  assert.equal(stored?.paymentValue, undefined);
});

test('КП-014: update входящего счёта не сохраняет способ оплаты', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form({ type: 'in' }));
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({ type: 'in', paymentMethod: 'bank', paymentValue: '+7 999 123-45-67' }),
  );

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.paymentMethod, undefined);
  assert.equal(stored?.paymentValue, undefined);
});

test('инвариант 5: смена типа out→in очищает сохранённый способ оплаты (PII)', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(
    form({ paymentMethod: 'bank', paymentValue: '+7 999 123-45-67' }),
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal((await accounts.get(created.account.id))?.paymentMethod, 'bank');

  const result = await service.update(created.account.id, form({ type: 'in' }));

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.type, 'in');
  assert.equal(stored?.paymentMethod, undefined, 'реквизиты не остаются в хранилище');
  assert.equal(stored?.paymentValue, undefined);
});

test('КП-013: входящий счёт с небезопасным значением не даёт ошибки и очищается', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(
    form({ type: 'in', paymentMethod: 'link', paymentValue: 'javascript:alert(1)' }),
  );

  assert.equal(result.ok, true, 'у дохода способ оплаты не проверяется — он не хранится');
  if (!result.ok) return;
  const stored = await accounts.get(result.account.id);
  assert.equal(stored?.paymentMethod, undefined);
  assert.equal(stored?.paymentValue, undefined);
});

test('КП-005: входящему счёту можно назначить категорию', async (t) => {
  const { accounts, categories, service } = await setup(t);
  const salary = await categories.create({ name: 'Зарплата' });

  const result = await service.create(form({ type: 'in', categoryId: salary.id }));

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal((await accounts.get(result.account.id))?.categoryId, salary.id);
});

// --- КП-021 (ИН-006): идентификатор приложения в режиме «Приложение» ---------

test('КП-021: create сохраняет выбранный идентификатор приложения', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(
    form({ paymentMethod: 'app', paymentValue: 'com.example.bank' }),
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.account.paymentMethod, 'app');
  assert.equal(result.account.paymentValue, 'com.example.bank');

  const reopened = await accounts.get(result.account.id);
  assert.equal(reopened?.paymentMethod, 'app');
  assert.equal(reopened?.paymentValue, 'com.example.bank', 'выбор приложения сохранён и переоткрыт');
});

test('КП-021: update сохраняет выбранный идентификатор приложения', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(form({ paymentMethod: 'app', paymentValue: '' }));
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({ paymentMethod: 'app', paymentValue: 'com.example.bank' }),
  );

  assert.equal(result.ok, true);
  assert.equal(
    (await accounts.get(created.account.id))?.paymentValue,
    'com.example.bank',
    'выбор приложения сохранён при правке',
  );
});

test('КП-021: режим app без выбора сохраняется без значения', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(form({ paymentMethod: 'app', paymentValue: '' }));

  assert.equal(result.ok, true);
  if (!result.ok) return;
  const stored = await accounts.get(result.account.id);
  assert.equal(stored?.paymentMethod, 'app');
  assert.equal(stored?.paymentValue, undefined, 'приложение не выбрано — значения нет');
});

test('КП-021: смена режима app→link перезаписывает идентификатор реквизитом', async (t) => {
  const { accounts, service } = await setup(t);
  const created = await service.create(
    form({ paymentMethod: 'app', paymentValue: 'com.example.bank' }),
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.update(
    created.account.id,
    form({ paymentMethod: 'link', paymentValue: 'https://bank.example/pay' }),
  );

  assert.equal(result.ok, true);
  const stored = await accounts.get(created.account.id);
  assert.equal(stored?.paymentMethod, 'link', 'пара перезаписана новым режимом');
  assert.equal(stored?.paymentValue, 'https://bank.example/pay');
});

test('КП-021: невалидный идентификатор приложения отклоняется без записи', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(form({ paymentMethod: 'app', paymentValue: 12345 }));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['paymentValue'],
  );
  assert.equal((await accounts.list()).length, 0, 'невалидный идентификатор не сохраняется');
});

test('КП-021: идентификатор приложения у дохода очищается (инвариант 5)', async (t) => {
  const { accounts, service } = await setup(t);

  const result = await service.create(
    form({ type: 'in', paymentMethod: 'app', paymentValue: 'com.example.bank' }),
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  const stored = await accounts.get(result.account.id);
  assert.equal(stored?.paymentMethod, undefined);
  assert.equal(stored?.paymentValue, undefined, 'у дохода идентификатор не хранится');
});
