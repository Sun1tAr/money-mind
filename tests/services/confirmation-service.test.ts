/**
 * Тесты `ConfirmationService.confirm` — ЗД-005. Покрывают КП-002, КП-003, КП-004.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §3, §5; data-model.md §3.3, §5 (фактическая
 * сумма); РШ-007; ADR-001; РШ-013 (подтверждение — отдельная запись на период `(account_id,
 * YYYY-MM)`). Проверяются: сохранение фактической суммы (КП-002, КП-003), перевод счёта в
 * «оплачено»/«получено» и скрытие подтверждённых (КП-004), идемпотентный upsert, валидация
 * суммы и единственный путь записи `CONFIRMATION` (F4).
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

/** Извлекает имена полей с ошибками из результата `confirm`. */
function errorFields(result: { ok: boolean; errors?: { field: string }[] }): string[] {
  return (result.errors ?? []).map((error) => error.field);
}

// --- КП-002: сохранение фактической суммы при изменении ----------------------

test('КП-002: confirm сохраняет введённую фактическую сумму, а не плановую', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput({ amountMinor: 100_000 }));

  const result = await service.confirm(account.id, '2026-11', 97_000);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.confirmation.actualAmountMinor, 97_000, 'фактическая сумма 970 ₽');

  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored.length, 1);
  assert.equal(stored[0].actualAmountMinor, 97_000, 'плановая 1000 ₽ как факт не сохранена');
  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
});

test('КП-002: confirm переводит исходящий счёт в «оплачено»', async (t) => {
  const { accounts, service, view } = await setup(t);
  const account = await accounts.create(validInput({ type: 'out', planDay: 5 }));

  await service.confirm(account.id, '2026-11', 97_000);

  const [occurrence] = await view.build('2026-11', { hideDone: false });
  assert.equal(occurrence.done, true, 'исходящий счёт «оплачено»');
});

// --- КП-003: подтверждение без изменения предзаполненной суммы ----------------

test('КП-003: confirm с предзаполненной плановой суммой сохраняет её как фактическую', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput({ amountMinor: 100_000 }));

  const result = await service.confirm(account.id, '2026-11', account.amountMinor);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.confirmation.actualAmountMinor, 100_000);
  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored[0].actualAmountMinor, 100_000, 'фактическая = предзаполненная плановая');
});

// --- КП-004: подтверждение переводит в «оплачено/получено» и скрывает ---------

test('КП-004: подтверждённый счёт по умолчанию скрыт на главном экране', async (t) => {
  const { accounts, service, view } = await setup(t);
  const account = await accounts.create(validInput({ type: 'out', planDay: 5 }));

  await service.confirm(account.id, '2026-11', 100_000);

  const hidden = await view.build('2026-11', { hideDone: true });
  assert.equal(hidden.length, 0, 'подтверждённый счёт скрыт по умолчанию');

  const shown = await view.build('2026-11', { hideDone: false });
  assert.equal(shown.length, 1);
  assert.equal(shown[0].done, true);
});

test('КП-004: подтверждение входящего счёта помечает его «получено»', async (t) => {
  const { accounts, service, view } = await setup(t);
  const incoming = await accounts.create(validInput({ type: 'in', planDay: 6 }));

  await service.confirm(incoming.id, '2026-11', 100_000);

  const [occurrence] = await view.build('2026-11', { hideDone: false });
  assert.equal(occurrence.done, true, 'входящий счёт «получено»');
});

// --- Идемпотентность: повторное подтверждение --------------------------------

test('повторный confirm обновляет запись и фактическую сумму, дубль не создаётся', async (t) => {
  const { db, accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  const realNow = Date.now;
  t.after(() => {
    Date.now = realNow;
  });

  Date.now = () => 1_000;
  await service.confirm(account.id, '2026-11', 97_000);
  const first = (await confirmations.listByPeriod('2026-11'))[0];

  Date.now = () => 2_000;
  const result = await service.confirm(account.id, '2026-11', 95_000);
  assert.equal(result.ok, true);

  const second = (await confirmations.listByPeriod('2026-11'))[0];
  assert.equal(second.id, first.id, 'та же запись — дубля нет');
  assert.equal(first.confirmedAt, 1_000);
  assert.equal(second.confirmedAt, 2_000, 'confirmedAt обновлён');
  assert.equal(second.actualAmountMinor, 95_000, 'фактическая сумма обновлена');

  const rows = await db.all<{ n: number }>(
    'SELECT COUNT(*) AS n FROM CONFIRMATION WHERE account_id = ?',
    [account.id],
  );
  assert.equal(rows[0].n, 1);
});

// --- Валидация фактической суммы (input_contract) -----------------------------

test('confirm отклоняет пустую, отрицательную и нечисловую сумму без записи', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  for (const invalid of [undefined, null, '', '  ', -1, 'abc', 1.5]) {
    const result = await service.confirm(account.id, '2026-11', invalid);
    assert.equal(result.ok, false, `сумма ${JSON.stringify(invalid)} отклонена`);
    assert.deepEqual(errorFields(result), ['actualAmountMinor']);
  }

  assert.equal(
    await confirmations.isConfirmed(account.id, '2026-11'),
    false,
    'невалидный ввод не создаёт запись',
  );
  assert.equal((await confirmations.listByPeriod('2026-11')).length, 0);
});

test('confirm принимает сумму строкой из поля формы', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  const result = await service.confirm(account.id, '2026-11', '97000');

  assert.equal(result.ok, true);
  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored[0].actualAmountMinor, 97_000);
});

// --- Единственный путь записи CONFIRMATION (F4, H4b §4) -----------------------

test('F4: новая запись через сервис всегда содержит фактическую сумму', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  await service.confirm(account.id, '2026-11', 0);

  const stored = await confirmations.listByPeriod('2026-11');
  assert.equal(stored.length, 1);
  assert.equal(typeof stored[0].actualAmountMinor, 'number', 'факт обязателен для v2-записи');
  assert.equal(stored[0].actualAmountMinor, 0, 'нулевая сумма допустима и сохранена');
});

// --- Независимость периодов ---------------------------------------------------

test('подтверждение одного месяца не переносится на следующий', async (t) => {
  const { accounts, confirmations, service } = await setup(t);
  const account = await accounts.create(validInput());

  await service.confirm(account.id, '2026-11', 100_000);

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  assert.equal(await confirmations.isConfirmed(account.id, '2026-12'), false);
  assert.equal((await confirmations.listByPeriod('2026-12')).length, 0);
});

// --- Границы: валидация периода ----------------------------------------------

test('confirm отклоняет период не в формате YYYY-MM', async (t) => {
  const { accounts, service } = await setup(t);
  const account = await accounts.create(validInput());

  await assert.rejects(() => service.confirm(account.id, '2026/11', 100_000));
  await assert.rejects(() => service.confirm(account.id, '2026-13', 100_000));
  await assert.rejects(() => service.confirm(account.id, '', 100_000));
});
