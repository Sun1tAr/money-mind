/**
 * Тесты прикладного сервиса настроек уведомлений `NotificationSettingsService` — ЗД-006 ИН-002.
 * Покрывают КП-006, КП-007, КП-015.
 *
 * Проверяется наблюдаемое поведение через реальное хранилище (in-memory SQLite + миграции,
 * `SqliteNotificationSettingsRepository`), а не подмена репозитория: так проверяются и
 * делегирование, и факт записи/её отсутствия.
 * - `get()` возвращает значения по умолчанию (12:00, «Две даты», сумма выключена) без записи;
 * - `save()` валидирует `remindTime` (`HH:MM`, 00:00–23:59): валидное — upsert singleton
 *   с обновлением `updated_at`, невалидное — полевая ошибка T-34 и отсутствие записи.
 *
 * Контракт: docs/arch/ИН-002/api/contracts.md §2; data-model.md §2, §4; UI-спецификация §8 (T-34).
 * Запуск (из каталога `projects/money-mind`):
 *   node --test --experimental-strip-types tests/services/notification-settings-service.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteNotificationSettingsRepository } from '../../src/data/notification-settings-repository.ts';
import {
  LocalNotificationSettingsService,
  TIME_FORMAT_ERROR,
  type NotificationSettingsService,
} from '../../src/services/notification-settings-service.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from '../../src/domain/notification-types.ts';

/** In-memory реализация контракта `Db` поверх встроенного `node:sqlite` (как в тесте репозитория). */
function createInMemoryDb(): Db {
  const sqlite = new DatabaseSync(':memory:');
  let depth = 0;

  return {
    async exec(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
    async run(sql: string, params: readonly SqlValue[] = []): Promise<RunResult> {
      const result = sqlite.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowid: result.lastInsertRowid };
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
  service: NotificationSettingsService;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const repo = new SqliteNotificationSettingsRepository(db);
  return { db, service: new LocalNotificationSettingsService(repo) };
}

async function countRows(db: Db): Promise<number> {
  const rows = await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM NOTIFICATION_SETTINGS');
  return rows[0].n;
}

async function storedUpdatedAt(db: Db): Promise<number> {
  const rows = await db.all<{ updated_at: number }>(
    'SELECT updated_at FROM NOTIFICATION_SETTINGS WHERE id = 1',
  );
  return rows[0].updated_at;
}

/** Полевые ошибки в стабильном виде для сравнения. */
function fieldErrors(result: { errors: { field: string; message: string }[] }) {
  return result.errors.map((e) => ({ field: e.field, message: e.message }));
}

// --- get(): значения по умолчанию без записи (КП-006, КП-007, КП-015) ---------

test('КП-006/КП-007/КП-015: get возвращает значения по умолчанию', async (t) => {
  const { service } = await setup(t);

  assert.deepEqual(await service.get(), {
    remindTime: '12:00',
    outMode: 'two_dates',
    inMode: 'two_dates',
    showAmount: false,
  });
  assert.deepEqual(await service.get(), { ...DEFAULT_NOTIFICATION_SETTINGS });
});

test('get не пишет: при отсутствии строки возвращает значения по умолчанию, строка не создаётся', async (t) => {
  const { db, service } = await setup(t);
  await db.run('DELETE FROM NOTIFICATION_SETTINGS');

  assert.deepEqual(await service.get(), { ...DEFAULT_NOTIFICATION_SETTINGS });
  assert.equal(await countRows(db), 0, 'get не создаёт строку');
});

// --- save(): валидный ввод — upsert singleton с обновлением updated_at --------

test('save валидных настроек возвращает их, сохраняет и не создаёт вторую строку', async (t) => {
  const { db, service } = await setup(t);
  const input: NotificationSettings = {
    remindTime: '09:30',
    outMode: 'daily',
    inMode: 'off',
    showAmount: true,
  };

  const result = await service.save(input);

  assert.deepEqual(result, { ok: true, settings: input });
  assert.deepEqual(await service.get(), input);
  assert.equal(await countRows(db), 1, 'singleton — ровно одна строка');
});

test('save обновляет updated_at singleton-строки', async (t) => {
  const { db, service } = await setup(t);
  await db.run('UPDATE NOTIFICATION_SETTINGS SET updated_at = 1 WHERE id = 1');

  await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '08:15' });

  assert.ok((await storedUpdatedAt(db)) > 1, 'updated_at обновлён');
  assert.equal(await countRows(db), 1, 'дубль не создан');
});

test('повторный save обновляет ту же строку (upsert по id=1)', async (t) => {
  const { db, service } = await setup(t);

  await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '07:00' });
  await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '21:45' });

  assert.equal(await countRows(db), 1);
  assert.equal((await service.get()).remindTime, '21:45');
});

test('границы формата принимаются: 00:00 и 23:59', async (t) => {
  const { service } = await setup(t);

  assert.equal((await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '00:00' })).ok, true);
  assert.equal((await service.get()).remindTime, '00:00');
  assert.equal((await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '23:59' })).ok, true);
  assert.equal((await service.get()).remindTime, '23:59');
});

// --- save(): невалидное время — ошибка T-34, запись не выполняется -----------

test('КП-006: невалидное время отклоняется с ошибкой поля T-34 и не пишется', async (t) => {
  const { db, service } = await setup(t);
  // Сохраняем заведомо валидное значение, чтобы доказать, что оно не изменилось.
  await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '10:00' });
  const before = await storedUpdatedAt(db);

  for (const bad of ['', '9:00', '24:00', '23:60', '12:5', '1200', '12:00:00', '12 : 00', 'abc', '25:00']) {
    const result = await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: bad });

    assert.deepEqual(
      fieldErrors(result as { errors: { field: string; message: string }[] }),
      [{ field: 'remindTime', message: TIME_FORMAT_ERROR }],
      `ввод ${JSON.stringify(bad)} должен давать T-34`,
    );
    assert.equal((result as { ok: boolean }).ok, false);
  }

  assert.equal((await service.get()).remindTime, '10:00', 'невалидный ввод не изменил настройки');
  assert.equal(await storedUpdatedAt(db), before, 'updated_at не тронут — записи не было');
  assert.equal(await countRows(db), 1);
});

test('T-34: текст ошибки — «Укажите время в формате ЧЧ:ММ»', () => {
  assert.equal(TIME_FORMAT_ERROR, 'Укажите время в формате ЧЧ:ММ');
});

test('невалидное время на пустой строке не создаёт строку настроек', async (t) => {
  const { db, service } = await setup(t);
  await db.run('DELETE FROM NOTIFICATION_SETTINGS');

  const result = await service.save({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '24:00' });

  assert.equal((result as { ok: boolean }).ok, false);
  assert.equal(await countRows(db), 0, 'отклонённый ввод не создаёт строку');
});
