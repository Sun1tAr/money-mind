/**
 * Тесты драйвера устройства — ЗД-008. Покрывают КП-001, КП-004, КП-011
 * в объёме устройства/повторяемости.
 *
 * Границей подмены для нативного плагина `@capacitor-community/sqlite` служит
 * `DeviceSqliteConnection` — тот же минимальный интерфейс `SQLiteDBConnection`.
 * За ним работает **реальный движок SQLite** (`node:sqlite`, in-memory), поэтому
 * проверяются не заглушки, а фактическое поведение драйвера: трансляция контракта
 * `Db`, привязка параметров, коды результата и транзакции (в т.ч. вложенные
 * savepoint). Нативный слой плагина и WebView в этой среде недоступны и здесь
 * не воспроизводятся (см. Handoff).
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/sqlite-driver.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { CapacitorSqliteModule, DeviceSqliteConnection } from '../../src/data/sqlite-device-driver.ts';
import { createDeviceDb, SqliteDeviceDriver } from '../../src/data/sqlite-device-driver.ts';
import { createDeviceStorage } from '../../src/data/device-storage.ts';
import type { Db, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteConfirmationRepository } from '../../src/data/confirmation-repository.ts';
import { LocalMonthViewService } from '../../src/services/month-view-service.ts';
import type { Account } from '../../src/domain/types.ts';

/**
 * Тестовое соединение: реализует интерфейс плагина (`DeviceSqliteConnection`)
 * поверх встроенного `node:sqlite` (реальный движок). Повторяет семантику плагина:
 * `run` → `{ changes: { changes, lastId } }`, `query` → `{ values }`.
 */
function createTestConnection(): DeviceSqliteConnection & { raw: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  return {
    raw: sqlite,
    async execute(statements: string): Promise<unknown> {
      sqlite.exec(statements);
      return {};
    },
    async run(statement: string, values: SqlValue[] = []): Promise<{ changes: { changes: number; lastId: number } }> {
      const result = sqlite.prepare(statement).run(...values);
      return {
        changes: {
          changes: Number(result.changes),
          lastId: Number(result.lastInsertRowid),
        },
      };
    },
    async query(statement: string, values: SqlValue[] = []): Promise<{ values: Record<string, SqlValue>[] }> {
      return { values: sqlite.prepare(statement).all(...values) as Record<string, SqlValue>[] };
    },
    async beginTransaction(): Promise<unknown> {
      sqlite.exec('BEGIN');
      return {};
    },
    async commitTransaction(): Promise<unknown> {
      sqlite.exec('COMMIT');
      return {};
    },
    async rollbackTransaction(): Promise<unknown> {
      sqlite.exec('ROLLBACK');
      return {};
    },
    async close(): Promise<unknown> {
      sqlite.close();
      return {};
    },
  };
}

interface DriverHarness {
  db: SqliteDeviceDriver;
  connection: DeviceSqliteConnection & { raw: DatabaseSync };
}

function setup(t: { after(fn: () => unknown): void }): DriverHarness {
  const connection = createTestConnection();
  const db = new SqliteDeviceDriver(connection);
  // Соединение может быть закрыто внутри самого теста — повторное закрытие не ошибка.
  t.after(async () => {
    try {
      await db.close();
    } catch {
      /* уже закрыто */
    }
  });
  return { db, connection };
}

/** `node:sqlite` отдаёт строки с null-прототипом; для строгого сравнения — плоские объекты. */
function plain<T>(rows: T[]): T[] {
  return rows.map((row) => ({ ...row }));
}

/** Готовит таблицу для низкоуровневых проверок драйвера. */
async function seedTable(db: Db): Promise<void> {
  await db.exec(
    `CREATE TABLE t (
       id     INTEGER PRIMARY KEY,
       name   TEXT    NOT NULL,
       amount INTEGER NOT NULL
     )`,
  );
}

// --- Трансляция контракта `Db` поверх плагина ------------------------------

test('exec создаёт схему; run возвращает changes и lastInsertRowid', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  const first = await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 100]);
  const second = await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['B', 200]);

  assert.equal(first.changes, 1);
  assert.equal(first.lastInsertRowid, 1);
  assert.equal(second.lastInsertRowid, 2);
});

test('all возвращает строки в виде объектов', async (t) => {
  const { db } = setup(t);
  await seedTable(db);
  await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 100]);
  await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['B', 200]);

  const rows = await db.all<{ id: number; name: string; amount: number }>(
    'SELECT id, name, amount FROM t ORDER BY id',
  );

  assert.deepEqual(plain(rows), [
    { id: 1, name: 'A', amount: 100 },
    { id: 2, name: 'B', amount: 200 },
  ]);
});

test('параметры привязываются, а не подставляются в SQL', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  const payload = "'; DROP TABLE t;--";
  await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', [payload, 1]);

  const rows = await db.all<{ name: string }>('SELECT name FROM t');
  assert.deepEqual(plain(rows), [{ name: payload }]);
  // Таблица не удалена — значение обработано как данные.
  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 1);
});

test('update возвращает число затронутых строк', async (t) => {
  const { db } = setup(t);
  await seedTable(db);
  await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 100]);

  const updated = await db.run('UPDATE t SET amount = ? WHERE name = ?', [999, 'A']);
  assert.equal(updated.changes, 1);

  const none = await db.run('UPDATE t SET amount = ? WHERE name = ?', [1, 'нет']);
  assert.equal(none.changes, 0);
});

// --- Транзакции -------------------------------------------------------------

test('transaction фиксирует изменения при успехе', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  await db.transaction(async () => {
    await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 1]);
    await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['B', 2]);
  });

  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 2);
});

test('transaction откатывает изменения и перебрасывает ошибку', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  await assert.rejects(
    () =>
      db.transaction(async () => {
        await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 1]);
        throw new Error('boom');
      }),
    /boom/,
  );

  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 0);
});

test('вложенная transaction использует savepoint: откат внутренней не трогает внешнюю', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  await db.transaction(async () => {
    await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['outer', 1]);

    await assert.rejects(() =>
      db.transaction(async () => {
        await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['inner', 2]);
        throw new Error('inner-fail');
      }),
    );

    // Внутренняя запись откачена, внешняя — видна в той же транзакции.
    const rows = await db.all<{ name: string }>('SELECT name FROM t ORDER BY id');
    assert.deepEqual(plain(rows), [{ name: 'outer' }]);
  });

  // Внешняя транзакция зафиксирована.
  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 1);
});

test('после успешной вложенной транзакции фиксируются обе записи', async (t) => {
  const { db } = setup(t);
  await seedTable(db);

  await db.transaction(async () => {
    await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['outer', 1]);
    await db.transaction(async () => {
      await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['inner', 2]);
    });
  });

  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 2);
});

test('close закрывает соединение', async (t) => {
  const { db } = setup(t);
  await seedTable(db);
  await db.close();

  await assert.rejects(() => db.all('SELECT * FROM t'));
});

// --- Интеграция: схема, репозитории и сервисы поверх драйвера устройства ---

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

async function setupApp(t: { after(fn: () => unknown): void }) {
  const { db } = setup(t);
  await migrate(db);
  return {
    db,
    accounts: new SqliteAccountRepository(db),
    confirmations: new SqliteConfirmationRepository(db),
  };
}

test('migrate идемпотентна на драйвере устройства', async (t) => {
  const { db } = await setupApp(t);
  await migrate(db);

  const rows = await db.all<{ version: number }>('SELECT version FROM schema_version');
  // Схема v4 (ИН-002): применяются миграции v1..v4; повторный запуск ничего не добавляет.
  assert.deepEqual(rows.map((r) => r.version), [1, 2, 3, 4]);
});

test('КП-001: вхождения месяца отсортированы от старой к новой по планируемой дате', async (t) => {
  const { accounts, confirmations } = await setupApp(t);
  await accounts.create(validInput({ title: 'Поздний', planDay: 20, dueDay: 25 }));
  await accounts.create(validInput({ title: 'Ранний', planDay: 3, dueDay: 8 }));
  await accounts.create(validInput({ title: 'Средний', type: 'in', planDay: 10, dueDay: 15 }));

  const monthView = new LocalMonthViewService({ accounts, confirmations });
  const occurrences = await monthView.build('2026-11', { hideDone: false });

  assert.deepEqual(
    occurrences.map((o) => o.account.planDay),
    [3, 10, 20],
  );
});

test('КП-004: подтверждение исходящего счёта переводит его в состояние «оплачено»', async (t) => {
  const { accounts, confirmations } = await setupApp(t);
  const account = await accounts.create(validInput({ type: 'out' }));

  await confirmations.confirm(account.id, '2026-11');

  assert.equal(await confirmations.isConfirmed(account.id, '2026-11'), true);
  const monthView = new LocalMonthViewService({ accounts, confirmations });
  const [occurrence] = await monthView.build('2026-11', { hideDone: false });
  assert.equal(occurrence.done, true);
  // При `hideDone` подтверждённый счёт исключается из выдачи (КП-008).
  assert.deepEqual(await monthView.build('2026-11', { hideDone: true }), []);
});

test('КП-011: счёт повторяется в следующем месяце и снова требует подтверждения', async (t) => {
  const { accounts, confirmations } = await setupApp(t);
  const account = await accounts.create(validInput({ title: 'Повторяемый', planDay: 12, dueDay: 20 }));

  await confirmations.confirm(account.id, '2026-11');

  const monthView = new LocalMonthViewService({ accounts, confirmations });

  const november = await monthView.build('2026-11', { hideDone: false });
  assert.equal(november.length, 1);
  assert.equal(november[0].period, '2026-11');
  assert.equal(november[0].done, true);

  // В новом месяце счёт снова отображается, но подтверждение за прошлый месяц не переносится.
  const december = await monthView.build('2026-12', { hideDone: false });
  assert.equal(december.length, 1);
  assert.equal(december[0].period, '2026-12');
  assert.equal(december[0].done, false);
  // Счёт не пересоздавался: та же запись (тот же id).
  assert.equal(december[0].account.id, account.id);
});

test('каскадное удаление подтверждений работает через драйвер устройства', async (t) => {
  const { db, accounts, confirmations } = await setupApp(t);
  const account = await accounts.create(validInput());
  await confirmations.confirm(account.id, '2026-11');

  await accounts.delete(account.id);

  const remaining = await db.all<{ n: number }>(
    'SELECT COUNT(*) AS n FROM CONFIRMATION WHERE account_id = ?',
    [account.id],
  );
  assert.equal(remaining[0].n, 0);
});

// --- Композиция хранилища устройства: фабрика и сборка стека -----------------

/** Тестовое соединение с реализацией `open()` плагина (для проверки фабрики). */
function createOpenableConnection(
  calls: unknown[][],
): DeviceSqliteConnection & { open(): Promise<void> } {
  return Object.assign(createTestConnection(), {
    async open(): Promise<void> {
      calls.push(['open']);
    },
  });
}

/** Подменяет модуль `@capacitor-community/sqlite`: реальный движок за фейковым плагином. */
function fakeSqliteModule(
  connection: DeviceSqliteConnection & { open(): Promise<void> },
  calls: unknown[][],
): CapacitorSqliteModule {
  return {
    CapacitorSQLite: { platform: 'test' },
    SQLiteConnection: class {
      constructor(sqlite: unknown) {
        calls.push(['SQLiteConnection', sqlite]);
      }

      async createConnection(
        database: string,
        encrypted: boolean,
        mode: string,
        version: number,
        readOnly: boolean,
      ): Promise<DeviceSqliteConnection & { open(): Promise<void> }> {
        calls.push(['createConnection', database, encrypted, mode, version, readOnly]);
        return connection;
      }
    },
  };
}

test('createDeviceDb: открывает соединение плагина и возвращает рабочий драйвер', async () => {
  const calls: unknown[][] = [];
  const connection = createOpenableConnection(calls);
  const loadModule = async (): Promise<CapacitorSqliteModule> =>
    fakeSqliteModule(connection, calls);

  const db = await createDeviceDb({ database: 'moneymind', version: 1 }, loadModule);

  // Фабрика вызывает плагин с ожидаемыми аргументами и открывает соединение.
  assert.deepEqual(calls, [
    ['SQLiteConnection', { platform: 'test' }],
    ['createConnection', 'moneymind', false, 'no-encryption', 1, false],
    ['open'],
  ]);

  // Возвращённый `Db` работает поверх реального движка (привязка параметров, результат).
  await seedTable(db);
  const inserted = await db.run('INSERT INTO t (name, amount) VALUES (?, ?)', ['A', 1]);
  assert.equal(inserted.changes, 1);
  assert.equal((await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM t'))[0].n, 1);

  await db.close();
});

test('createDeviceDb: без явной версии использует версию 1', async () => {
  const calls: unknown[][] = [];
  const connection = createOpenableConnection(calls);

  await createDeviceDb({ database: 'mm' }, async () =>
    fakeSqliteModule(connection, calls),
  );

  assert.deepEqual(calls[1], ['createConnection', 'mm', false, 'no-encryption', 1, false]);
  await connection.close();
});

test('createDeviceStorage: данные сохраняются между запусками (тот же файл БД)', async (t) => {
  const calls: unknown[][] = [];
  // Одно соединение моделирует один и тот же файл БД: переоткрытие видит данные.
  const connection = createOpenableConnection(calls);
  const loadModule = async (): Promise<CapacitorSqliteModule> =>
    fakeSqliteModule(connection, calls);
  t.after(async () => {
    try {
      await connection.close();
    } catch {
      /* уже закрыто */
    }
  });

  // Первый запуск: создаём счёт и подтверждаем период.
  const first = await createDeviceStorage({ database: 'moneymind' }, loadModule);
  const account = await first.accounts.create(validInput({ title: 'Аренда' }));
  await first.confirmations.confirm(account.id, '2026-11');

  // «Повторный запуск»: новая композиция поднимает миграции и видит сохранённое.
  const second = await createDeviceStorage({ database: 'moneymind' }, loadModule);
  const restored = await second.accounts.get(account.id);
  assert.equal(restored?.title, 'Аренда');
  assert.equal(await second.confirmations.isConfirmed(account.id, '2026-11'), true);

  // Миграции идемпотентны: повторное открытие не дублирует записи.
  const accountsAfterRestart = await second.accounts.list();
  assert.equal(accountsAfterRestart.length, 1);
});

test('createDeviceStorage: настройки уведомлений в единой фабрике над тем же соединением', async (t) => {
  const calls: unknown[][] = [];
  // Одно соединение моделирует один и тот же файл БД между запусками.
  const connection = createOpenableConnection(calls);
  const loadModule = async (): Promise<CapacitorSqliteModule> =>
    fakeSqliteModule(connection, calls);
  t.after(async () => {
    try {
      await connection.close();
    } catch {
      /* уже закрыто */
    }
  });

  // ЗД-011: фабрика возвращает репозиторий настроек над тем же соединением.
  const first = await createDeviceStorage({ database: 'moneymind' }, loadModule);
  assert.equal(typeof first.notificationSettings.get, 'function');
  assert.equal(typeof first.notificationSettings.upsert, 'function');

  // Строки ещё нет → значения по умолчанию (data-model §2), без записи.
  assert.deepEqual(await first.notificationSettings.get(), {
    remindTime: '12:00',
    outMode: 'two_dates',
    inMode: 'two_dates',
    showAmount: false,
  });

  await first.notificationSettings.upsert({
    remindTime: '08:30',
    outMode: 'daily',
    inMode: 'off',
    showAmount: true,
  });

  // «Повторный запуск»: новая композиция видит настройки в той же БД (одно соединение).
  const second = await createDeviceStorage({ database: 'moneymind' }, loadModule);
  assert.deepEqual(await second.notificationSettings.get(), {
    remindTime: '08:30',
    outMode: 'daily',
    inMode: 'off',
    showAmount: true,
  });
});
