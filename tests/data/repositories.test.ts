/**
 * Тесты слоя хранилища — ЗД-002 (v1), ЗД-002 ИН-004 (v2).
 * Покрывают КП-002, КП-003 (фактическая сумма закрытия), КП-005 (одна категория на счёт),
 * КП-006 (создание и список категорий), а также сохранение полей v2
 * (`category_id`/`payment_method`/`payment_value`).
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок SQLite), база in-memory.
 * Подмены движка нет: проверяются реальные UNIQUE, FOREIGN KEY CASCADE и CHECK.
 * Запуск (без сторонних зависимостей, Node >= 22.5):
 *   node --test tests/data/repositories.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteConfirmationRepository } from '../../src/data/confirmation-repository.ts';
import { SqliteCategoryRepository } from '../../src/data/category-repository.ts';
import type { Account, PaymentMethod } from '../../src/domain/types.ts';

/**
 * In-memory реализация контракта `Db` поверх встроенного `node:sqlite`.
 * Устройство (ЗД-008) реализует тот же контракт другим драйвером.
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

interface Harness {
  db: Db;
  accounts: SqliteAccountRepository;
  confirmations: SqliteConfirmationRepository;
  categories: SqliteCategoryRepository;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  return {
    db,
    accounts: new SqliteAccountRepository(db),
    confirmations: new SqliteConfirmationRepository(db),
    categories: new SqliteCategoryRepository(db),
  };
}

type NewAccount = Omit<Account, 'id' | 'createdAt' | 'updatedAt'>;

function validInput(overrides: Partial<NewAccount> = {}): NewAccount {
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

// --- Миграции и схема -------------------------------------------------------

test('migrate идемпотентна: повторный запуск не добавляет записей в schema_version', async (t) => {
  const { db } = await setup(t);
  await migrate(db);

  const rows = await db.all<{ version: number }>('SELECT version FROM schema_version');
  // Схема v2 (ИН-004): применяются миграции v1 и v2; повторный запуск ничего не добавляет.
  assert.deepEqual(rows.map((r) => r.version), [1, 2]);
});

test('схема создаёт индекс по CONFIRMATION(account_id)', async (t) => {
  const { db } = await setup(t);
  const indexes = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'CONFIRMATION'",
  );
  assert.ok(indexes.some((i) => i.name === 'idx_confirmation_account_id'));
});

// --- AccountRepository: create / get / list / update / delete --------------

test('create возвращает запись с UUID и временными метками, get её находит', async (t) => {
  const { accounts } = await setup(t);

  const before = Date.now();
  const created = await accounts.create(validInput());
  const after = Date.now();

  assert.equal(typeof created.id, 'string');
  assert.ok(created.id.length > 0);
  assert.ok(created.createdAt >= before && created.createdAt <= after);
  assert.equal(created.updatedAt, created.createdAt);

  assert.deepEqual(await accounts.get(created.id), created);
});

test('get для неизвестного id возвращает undefined', async (t) => {
  const { accounts } = await setup(t);
  assert.equal(await accounts.get('нет-такого-id'), undefined);
});

test('list возвращает все созданные счета', async (t) => {
  const { accounts } = await setup(t);
  const a = await accounts.create(validInput({ title: 'Счёт A' }));
  const b = await accounts.create(validInput({ title: 'Счёт B', type: 'in' }));

  const list = await accounts.list();
  assert.equal(list.length, 2);
  assert.deepEqual(new Set(list.map((x) => x.id)), new Set([a.id, b.id]));
});

test('update изменяет только переданные поля и не трогает id/createdAt', async (t) => {
  const { accounts } = await setup(t);
  const created = await accounts.create(validInput());

  const updated = await accounts.update(created.id, {
    title: 'Аренда склада',
    amountMinor: 5_000_000,
  });

  assert.equal(updated.id, created.id);
  assert.equal(updated.title, 'Аренда склада');
  assert.equal(updated.amountMinor, 5_000_000);
  assert.equal(updated.link, created.link);
  assert.equal(updated.createdAt, created.createdAt);
  assert.ok(updated.updatedAt >= created.updatedAt);

  assert.deepEqual(await accounts.get(created.id), updated);
});

test('update пустой ссылкой снимает необязательное поле link', async (t) => {
  const { accounts } = await setup(t);
  const created = await accounts.create(validInput());

  const updated = await accounts.update(created.id, { link: '' });

  assert.equal(updated.link, undefined);
  assert.equal((await accounts.get(created.id))?.link, undefined);
});

test('update неизвестного id отклоняется', async (t) => {
  const { accounts } = await setup(t);
  await assert.rejects(() => accounts.update('нет-такого-id', { title: 'X' }));
});

test('КП-013: delete удаляет счёт; повторный вызов не падает (идемпотентность)', async (t) => {
  const { accounts } = await setup(t);
  const created = await accounts.create(validInput());

  await accounts.delete(created.id);
  assert.equal(await accounts.get(created.id), undefined);

  await assert.doesNotReject(() => accounts.delete(created.id));
});

// --- Ограничения целостности ------------------------------------------------

test('CHECK: отрицательная сумма отклоняется на уровне схемы', async (t) => {
  const { accounts } = await setup(t);
  await assert.rejects(() => accounts.create(validInput({ amountMinor: -1 })));
});

test('CHECK: день вне диапазона 1..31 отклоняется', async (t) => {
  const { accounts } = await setup(t);
  await assert.rejects(() => accounts.create(validInput({ planDay: 0 })));
  await assert.rejects(() => accounts.create(validInput({ dueDay: 32 })));
});

// --- ConfirmationRepository -------------------------------------------------

test('КП-004: подтверждение исходящего счёта делает его подтверждённым', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput({ type: 'out' }));

  const confirmation = await confirmations.confirm(account.id, '2026-11');

  assert.equal(confirmation.accountId, account.id);
  assert.equal(confirmation.period, '2026-11');
  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  assert.deepEqual(await confirmations.listByPeriod('2026-11'), [confirmation]);
});

test('КП-005: подтверждение входящего счёта делает его подтверждённым', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput({ type: 'in' }));

  await confirmations.confirm(account.id, '2026-11');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
});

test('isConfirmed для неподтверждённой пары возвращает false', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());
  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), false);
});

test('confirm идемпотентен: дубль не создаётся, confirmedAt обновляется', async (t) => {
  const { db, accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());

  const first = await confirmations.confirm(account.id, '2026-11');
  // Состариваем запись, чтобы доказать факт обновления при повторном confirm.
  await db.run('UPDATE CONFIRMATION SET confirmed_at = ? WHERE id = ?', [1, first.id]);

  const second = await confirmations.confirm(account.id, '2026-11');

  assert.equal(second.id, first.id, 'id подтверждения стабилен');
  assert.ok(second.confirmedAt > 1, 'confirmedAt обновлён');
  assert.equal((await confirmations.listByPeriod('2026-11')).length, 1, 'дубля нет');
});

test('подтверждения разных периодов независимы', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());

  await confirmations.confirm(account.id, '2026-11');
  await confirmations.confirm(account.id, '2026-12');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  assert.equal(await confirmations.isConfirmed(account.id, '2026-12'), true);
  assert.equal((await confirmations.listByPeriod('2026-11')).length, 1);
  assert.equal((await confirmations.listByPeriod('2026-12')).length, 1);
});

test('UNIQUE(account_id, period): прямой дубль отклоняется', async (t) => {
  const { db, accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());
  await confirmations.confirm(account.id, '2026-11');

  await assert.rejects(() =>
    db.run(
      'INSERT INTO CONFIRMATION (id, account_id, period, confirmed_at) VALUES (?, ?, ?, ?)',
      ['dup', account.id, '2026-11', 0],
    ),
  );
});

test('FOREIGN KEY: подтверждение без счёта невозможно', async (t) => {
  const { confirmations } = await setup(t);
  await assert.rejects(() => confirmations.confirm('нет-такого-счёта', '2026-11'));
});

test('КП-013: delete счёта каскадно удаляет его подтверждения', async (t) => {
  const { db, accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());
  await confirmations.confirm(account.id, '2026-11');

  await accounts.delete(account.id);

  const remaining = await db.all<{ n: number }>(
    'SELECT COUNT(*) AS n FROM CONFIRMATION WHERE account_id = ?',
    [account.id],
  );
  assert.equal(remaining[0].n, 0);
});

test('clearForAccount удаляет подтверждения счёта и идемпотентен', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());
  await confirmations.confirm(account.id, '2026-11');
  await confirmations.confirm(account.id, '2026-12');

  await confirmations.clearForAccount(account.id);

  assert.deepEqual(await confirmations.listByPeriod('2026-11'), []);
  assert.deepEqual(await confirmations.listByPeriod('2026-12'), []);
  await assert.doesNotReject(() => confirmations.clearForAccount(account.id));
});

// --- Фактическая сумма закрытия периода (v2; КП-002, КП-003) ----------------

test('КП-002: confirm сохраняет переданную фактическую сумму закрытия периода', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput({ amountMinor: 100_000 }));

  const confirmation = await confirmations.confirm(account.id, '2026-11', 97_000);

  assert.equal(confirmation.actualAmountMinor, 97_000, 'сохранена фактическая сумма 970 ₽');
  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored[0].actualAmountMinor, 97_000);
});

test('КП-003: confirm с плановой суммой (без изменения) сохраняет её как фактическую', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput({ amountMinor: 100_000 }));

  const confirmation = await confirmations.confirm(account.id, '2026-11', account.amountMinor);

  assert.equal(confirmation.actualAmountMinor, 100_000, 'фактическая сумма = предзаполненная плановая');
});

test('повторный confirm обновляет фактическую сумму, не создавая дубль (идемпотентный upsert)', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());

  const first = await confirmations.confirm(account.id, '2026-11', 97_000);
  const second = await confirmations.confirm(account.id, '2026-11', 100_000);

  assert.equal(second.id, first.id, 'та же запись — дубля нет');
  assert.equal(second.actualAmountMinor, 100_000, 'фактическая сумма обновлена');
  assert.equal((await confirmations.listByPeriod('2026-11')).length, 1);
});

test('confirm без фактической суммы не затирает ранее сохранённую (совместимость v1)', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());

  await confirmations.confirm(account.id, '2026-11', 97_000);
  const again = await confirmations.confirm(account.id, '2026-11');

  assert.equal(again.actualAmountMinor, 97_000, 'прежняя фактическая сумма сохранена');
});

test('confirm без фактической суммы создаёт запись без неё (строка v1)', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());

  const confirmation = await confirmations.confirm(account.id, '2026-11');

  assert.equal(confirmation.actualAmountMinor, undefined, 'фактическая сумма не задана');
});

test('CHECK: отрицательная фактическая сумма отклоняется схемой (>= 0)', async (t) => {
  const { accounts, confirmations } = await setup(t);
  const account = await accounts.create(validInput());
  await assert.rejects(() => confirmations.confirm(account.id, '2026-11', -1));
});

// --- Поля схемы v2 у счёта: категория и способ оплаты -----------------------

test('create сохраняет categoryId, paymentMethod и paymentValue', async (t) => {
  const { accounts } = await setup(t);
  const method: PaymentMethod = 'bank';

  const created = await accounts.create(
    validInput({
      categoryId: 'cat-1',
      paymentMethod: method,
      paymentValue: '4111 1111 1111 1111',
    }),
  );

  assert.equal(created.categoryId, 'cat-1');
  assert.equal(created.paymentMethod, 'bank');
  assert.equal(created.paymentValue, '4111 1111 1111 1111');
  assert.deepEqual(await accounts.get(created.id), created);
});

test('create без полей v2 сохраняет счёт без categoryId/paymentMethod/paymentValue', async (t) => {
  const { accounts } = await setup(t);
  const created = await accounts.create(validInput());

  assert.equal(created.categoryId, undefined);
  assert.equal(created.paymentMethod, undefined);
  assert.equal(created.paymentValue, undefined);
});

test('update перезаписывает и очищает categoryId, paymentMethod, paymentValue', async (t) => {
  const { accounts } = await setup(t);
  const created = await accounts.create(
    validInput({ categoryId: 'cat-1', paymentMethod: 'link', paymentValue: 'https://a.example/x' }),
  );

  const assigned = await accounts.update(created.id, { categoryId: 'cat-2' });
  assert.equal(assigned.categoryId, 'cat-2');

  const cleared = await accounts.update(created.id, {
    categoryId: null,
    paymentMethod: null,
    paymentValue: null,
  });
  assert.equal(cleared.categoryId, undefined);
  assert.equal(cleared.paymentMethod, undefined);
  assert.equal(cleared.paymentValue, undefined);
  assert.deepEqual(await accounts.get(created.id), cleared);
});

test('CHECK: недопустимый paymentMethod отклоняется схемой', async (t) => {
  const { accounts } = await setup(t);
  await assert.rejects(() =>
    accounts.create(
      validInput({ paymentMethod: 'crypto' as unknown as PaymentMethod }),
    ),
  );
});

// --- CategoryRepository (v2; КП-005, КП-006) --------------------------------

test('КП-006: созданная категория появляется в списке', async (t) => {
  const { categories } = await setup(t);

  assert.deepEqual(await categories.list(), []);

  const created = await categories.create({ name: 'Дом' });

  assert.equal(typeof created.id, 'string');
  assert.ok(created.id.length > 0);
  assert.equal(created.name, 'Дом');
  assert.deepEqual(await categories.list(), [created]);
});

test('КП-006: категорию можно назначить счёту', async (t) => {
  const { accounts, categories } = await setup(t);
  const category = await categories.create({ name: 'Дом' });

  const account = await accounts.create(validInput({ categoryId: category.id }));

  assert.equal(account.categoryId, category.id);
});

test('КП-005: повторное назначение категории перезаписывает прежнюю — категория одна', async (t) => {
  const { accounts, categories } = await setup(t);
  const home = await categories.create({ name: 'Дом' });
  const work = await categories.create({ name: 'Работа' });
  const account = await accounts.create(validInput({ categoryId: home.id }));

  const reassigned = await accounts.update(account.id, { categoryId: work.id });

  assert.equal(reassigned.categoryId, work.id, 'осталась ровно одна категория — «Работа»');
  const stored = await accounts.get(account.id);
  assert.equal(stored?.categoryId, work.id, 'прежняя категория не сохранена');
});

test('list категорий возвращает все созданные категории', async (t) => {
  const { categories } = await setup(t);
  const first = await categories.create({ name: 'Первая' });
  const second = await categories.create({ name: 'Вторая' });

  const list = await categories.list();
  assert.equal(list.length, 2);
  assert.deepEqual(
    new Set(list.map((c) => c.id)),
    new Set([first.id, second.id]),
  );
});
