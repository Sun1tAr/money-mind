/**
 * Тесты `MonthViewService.build` — ЗД-003. Покрывают КП-001, КП-008, КП-011, КП-015.
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок), база in-memory; сервис
 * проверяется вместе с реальными репозиториями ЗД-002 через публичную границу `build`.
 * Запуск (без сторонних зависимостей, Node >= 22.18):
 *   node --test tests/services/month-view-service.test.ts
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
import { LocalMonthViewService } from '../../src/services/month-view-service.ts';
import type { Account } from '../../src/domain/types.ts';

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

interface Harness {
  accounts: SqliteAccountRepository;
  confirmations: SqliteConfirmationRepository;
  categories: SqliteCategoryRepository;
  view: LocalMonthViewService;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const accounts = new SqliteAccountRepository(db);
  const confirmations = new SqliteConfirmationRepository(db);
  const categories = new SqliteCategoryRepository(db);
  return {
    accounts,
    confirmations,
    categories,
    view: new LocalMonthViewService({ accounts, confirmations, categories }),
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

// --- КП-001: счета текущего месяца, порядок от старой к новой ------------------

test('КП-001: вхождения текущего периода отсортированы по возрастанию planDay', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ title: 'Поздний', planDay: 20 }));
  await accounts.create(validInput({ title: 'Ранний', planDay: 5 }));
  await accounts.create(validInput({ title: 'Средний', planDay: 12 }));

  const occurrences = await view.build('2026-11', { hideDone: false });

  assert.deepEqual(
    occurrences.map((o) => o.account.planDay),
    [5, 12, 20],
  );
  assert.deepEqual(
    occurrences.map((o) => o.planDate),
    ['2026-11-05', '2026-11-12', '2026-11-20'],
  );
  for (const occurrence of occurrences) {
    assert.equal(occurrence.period, '2026-11');
  }
});

test('КП-001: период вхождения — запрошенный месяц, а не месяц создания счёта', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 3 }));

  const occurrences = await view.build('2027-01', { hideDone: false });

  assert.equal(occurrences.length, 1);
  assert.equal(occurrences[0].period, '2027-01');
  assert.equal(occurrences[0].planDate, '2027-01-03');
});

test('planDate нормализуется к длине месяца: planDay 31 в феврале', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 31 }));

  const nonLeap = await view.build('2026-02', { hideDone: false });
  assert.equal(nonLeap[0].planDate, '2026-02-28');

  const leap = await view.build('2028-02', { hideDone: false });
  assert.equal(leap[0].planDate, '2028-02-29');
});

test('пустое хранилище даёт пустой список вхождений', async (t) => {
  const { view } = await setup(t);
  assert.deepEqual(await view.build('2026-11', { hideDone: false }), []);
});

// --- КП-003: доход выше расхода внутри дня -----------------------------------

test('КП-003: в один день доход показан выше расхода независимо от порядка создания', async (t) => {
  const { accounts, view } = await setup(t);
  // Расход создан первым — при сортировке только по дате он оказался бы выше.
  await accounts.create(validInput({ type: 'out', title: 'Аренда', planDay: 5 }));
  await accounts.create(validInput({ type: 'in', title: 'Оплата', planDay: 5 }));

  const occurrences = await view.build('2026-11', { hideDone: false });

  assert.deepEqual(
    occurrences.map((o) => o.account.type),
    ['in', 'out'],
  );
  assert.deepEqual(
    occurrences.map((o) => o.account.title),
    ['Оплата', 'Аренда'],
  );
});

test('КП-003: внутри одного дня все доходы выше всех расходов', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ type: 'out', title: 'Р-1', planDay: 8 }));
  await accounts.create(validInput({ type: 'in', title: 'Д-1', planDay: 8 }));
  await accounts.create(validInput({ type: 'out', title: 'Р-2', planDay: 8 }));
  await accounts.create(validInput({ type: 'in', title: 'Д-2', planDay: 8 }));

  const occurrences = await view.build('2026-11', { hideDone: false });

  // Порядок внутри одного типа не задан требованием — проверяем только группировку.
  assert.deepEqual(
    occurrences.map((o) => o.account.type),
    ['in', 'in', 'out', 'out'],
  );
  assert.deepEqual(
    occurrences.map((o) => o.account.title).sort(),
    ['Д-1', 'Д-2', 'Р-1', 'Р-2'],
  );
});

test('КП-003: порядок дней по дате не меняется, правило действует только внутри дня', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ type: 'in', title: 'День 20', planDay: 20 }));
  await accounts.create(validInput({ type: 'out', title: 'День 3', planDay: 3 }));
  await accounts.create(validInput({ type: 'in', title: 'День 3 — доход', planDay: 3 }));
  await accounts.create(validInput({ type: 'out', title: 'День 20 — расход', planDay: 20 }));

  const occurrences = await view.build('2026-11', { hideDone: false });

  assert.deepEqual(
    occurrences.map((o) => o.account.title),
    ['День 3 — доход', 'День 3', 'День 20', 'День 20 — расход'],
  );
  assert.deepEqual(
    occurrences.map((o) => o.planDate),
    ['2026-11-03', '2026-11-03', '2026-11-20', '2026-11-20'],
  );
});

// --- КП-015: месяц крайней даты ----------------------------------------------

test('КП-015: dueDay >= planDay — крайняя дата в том же месяце', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 5, dueDay: 10 }));

  const [occurrence] = await view.build('2026-11', { hideDone: false });

  assert.equal(occurrence.planDate, '2026-11-05');
  assert.equal(occurrence.dueDate, '2026-11-10');
});

test('КП-015: dueDay == planDay — крайняя дата в том же месяце', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 10, dueDay: 10 }));

  const [occurrence] = await view.build('2026-11', { hideDone: false });

  assert.equal(occurrence.dueDate, '2026-11-10');
});

test('КП-015: dueDay < planDay — крайняя дата в следующем месяце', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 28, dueDay: 5 }));

  const [occurrence] = await view.build('2026-11', { hideDone: false });

  assert.equal(occurrence.planDate, '2026-11-28');
  assert.equal(occurrence.dueDate, '2026-12-05');
});

test('КП-015: крайняя дата в следующем месяце переходит через год', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ planDay: 28, dueDay: 5 }));

  const [occurrence] = await view.build('2026-12', { hideDone: false });

  assert.equal(occurrence.dueDate, '2027-01-05');
});

test('КП-015: день крайней даты нормализуется к длине целевого месяца', async (t) => {
  const { accounts, view } = await setup(t);
  // planDay 31, dueDay 30 < 31 → следующий месяц (февраль, 28 дней) → 28.
  await accounts.create(validInput({ planDay: 31, dueDay: 30 }));

  const [occurrence] = await view.build('2026-01', { hideDone: false });

  assert.equal(occurrence.planDate, '2026-01-31');
  assert.equal(occurrence.dueDate, '2026-02-28');
});

// --- КП-008: подтверждённые скрыты при hideDone -------------------------------

test('КП-008: hideDone исключает подтверждённые, неоплаченный остаётся; done выставлен', async (t) => {
  const { accounts, confirmations, view } = await setup(t);
  const paid = await accounts.create(validInput({ title: 'Оплачен', planDay: 5 }));
  const unpaid = await accounts.create(validInput({ title: 'Не оплачен', planDay: 8 }));
  await confirmations.confirm(paid.id, '2026-11');

  const hidden = await view.build('2026-11', { hideDone: true });
  assert.deepEqual(
    hidden.map((o) => o.account.id),
    [unpaid.id],
  );

  const shown = await view.build('2026-11', { hideDone: false });
  assert.equal(shown.length, 2);
  assert.deepEqual(
    shown.map((o) => o.done),
    [true, false],
  );
});

// --- КП-011: повторяемость — новый месяц снова неподтверждён ------------------

test('КП-011: подтверждение одного месяца не переносится на следующий', async (t) => {
  const { accounts, confirmations, view } = await setup(t);
  const account = await accounts.create(validInput({ planDay: 5 }));
  await confirmations.confirm(account.id, '2026-11');

  const november = await view.build('2026-11', { hideDone: true });
  assert.deepEqual(november, [], 'подтверждённый ноябрь скрыт');

  const december = await view.build('2026-12', { hideDone: true });
  assert.equal(december.length, 1, 'в декабре счёт снова показан без пересоздания');
  assert.equal(december[0].account.id, account.id);
  assert.equal(december[0].done, false);
  assert.equal(december[0].planDate, '2026-12-05');
});

// --- Границы: валидация периода ----------------------------------------------

test('build отклоняет период не в формате YYYY-MM', async (t) => {
  const { view } = await setup(t);
  await assert.rejects(() => view.build('2026/11', { hideDone: false }));
  await assert.rejects(() => view.build('2026-13', { hideDone: false }));
  await assert.rejects(() => view.build('', { hideDone: false }));
});

// --- КП-007: фильтр вхождений по категории -----------------------------------

test('КП-007: фильтр по категории возвращает только счета этой категории', async (t) => {
  const { accounts, categories, view } = await setup(t);
  const home = await categories.create({ name: 'Дом' });
  const work = await categories.create({ name: 'Работа' });
  const rent = await accounts.create(validInput({ title: 'Аренда', categoryId: home.id }));
  await accounts.create(validInput({ title: 'Офис', categoryId: work.id }));

  const filtered = await view.build('2026-11', { hideDone: false }, home.id);

  assert.deepEqual(
    filtered.map((o) => o.account.id),
    [rent.id],
  );
  assert.deepEqual(
    filtered.map((o) => o.account.title),
    ['Аренда'],
  );
});

test('КП-007: фильтр «none» возвращает только счета без категории', async (t) => {
  const { accounts, categories, view } = await setup(t);
  const home = await categories.create({ name: 'Дом' });
  await accounts.create(validInput({ title: 'С категорией', categoryId: home.id }));
  const bare = await accounts.create(validInput({ title: 'Без категории' }));

  const filtered = await view.build('2026-11', { hideDone: false }, 'none');

  assert.deepEqual(
    filtered.map((o) => o.account.id),
    [bare.id],
  );
});

test('КП-007: фильтр по несуществующей категории даёт пустой список', async (t) => {
  const { accounts, view } = await setup(t);
  await accounts.create(validInput({ title: 'Без категории' }));

  const filtered = await view.build('2026-11', { hideDone: false }, 'no-such-category');

  assert.deepEqual(filtered, []);
});

test('КП-007: фильтр категории сочетается с hideDone', async (t) => {
  const { accounts, confirmations, categories, view } = await setup(t);
  const home = await categories.create({ name: 'Дом' });
  const paid = await accounts.create(validInput({ title: 'Оплачен', categoryId: home.id }));
  const unpaid = await accounts.create(
    validInput({ title: 'Не оплачен', planDay: 8, categoryId: home.id }),
  );
  await confirmations.confirm(paid.id, '2026-11');

  const visible = await view.build('2026-11', { hideDone: true }, home.id);

  assert.deepEqual(
    visible.map((o) => o.account.id),
    [unpaid.id],
  );
});

// --- КП-015: вызов без фильтра совместим с прежним поведением ----------------

test('КП-015: без фильтра возвращаются счета всех категорий', async (t) => {
  const { accounts, categories, view } = await setup(t);
  const home = await categories.create({ name: 'Дом' });
  const withCategory = await accounts.create(validInput({ title: 'С категорией', categoryId: home.id }));
  const withoutCategory = await accounts.create(validInput({ title: 'Без категории', planDay: 8 }));

  const all = await view.build('2026-11', { hideDone: false });
  assert.deepEqual(
    all.map((o) => o.account.id),
    [withCategory.id, withoutCategory.id],
  );

  const explicitNull = await view.build('2026-11', { hideDone: false }, null);
  assert.deepEqual(
    explicitNull.map((o) => o.account.id),
    [withCategory.id, withoutCategory.id],
  );
});
