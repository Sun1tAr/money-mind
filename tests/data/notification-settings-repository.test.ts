/**
 * Тесты репозитория настроек уведомлений — ЗД-002 ИН-002. Покрывают КП-006, КП-007, КП-015.
 *
 * Проверяют доступ к singleton-строке `NOTIFICATION_SETTINGS` (схема v4):
 * - КП-006/КП-007/КП-015: значения по умолчанию (12:00, «Две даты», сумма выключена) читаются
 *   из строки миграции; при отсутствии строки — из `DEFAULT_NOTIFICATION_SETTINGS` без записи;
 * - upsert обновляет единственную строку `id=1` (не создаёт вторую), обновляет `updated_at`;
 * - круговой обход всех режимов и флага суммы;
 * - невалидные значения отклоняются ограничениями схемы (защита в глубину; валидация — в ЗД-006).
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок SQLite), база in-memory.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteNotificationSettingsRepository } from '../../src/data/notification-settings-repository.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from '../../src/domain/notification-types.ts';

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
  db: Db;
  repo: SqliteNotificationSettingsRepository;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  return { db, repo: new SqliteNotificationSettingsRepository(db) };
}

async function countRows(db: Db): Promise<number> {
  const rows = await db.all<{ n: number }>('SELECT COUNT(*) AS n FROM NOTIFICATION_SETTINGS');
  return rows[0].n;
}

// --- Значения по умолчанию (КП-006, КП-007, КП-015) --------------------------

test('КП-006/КП-007/КП-015: get возвращает значения по умолчанию после миграции', async (t) => {
  const { repo } = await setup(t);

  const settings = await repo.get();

  assert.deepEqual(settings, {
    remindTime: '12:00',
    outMode: 'two_dates',
    inMode: 'two_dates',
    showAmount: false,
  });
  assert.deepEqual(settings, { ...DEFAULT_NOTIFICATION_SETTINGS });
});

test('get при отсутствии строки возвращает значения по умолчанию без записи', async (t) => {
  const { db, repo } = await setup(t);
  await db.run('DELETE FROM NOTIFICATION_SETTINGS');

  const settings = await repo.get();

  assert.deepEqual(settings, { ...DEFAULT_NOTIFICATION_SETTINGS });
  assert.equal(await countRows(db), 0, 'get не создаёт строку');
});

// --- upsert (КП-006, КП-007, КП-015) -----------------------------------------

test('upsert обновляет singleton-строку, get читает сохранённые значения', async (t) => {
  const { db, repo } = await setup(t);
  const saved: NotificationSettings = {
    remindTime: '09:30',
    outMode: 'daily',
    inMode: 'off',
    showAmount: true,
  };

  await repo.upsert(saved);

  assert.deepEqual(await repo.get(), saved);
  assert.equal(await countRows(db), 1, 'upsert не создаёт вторую строку');
});

test('upsert обновляет updated_at, не создавая дубль', async (t) => {
  const { db, repo } = await setup(t);
  // Состариваем строку, чтобы доказать факт обновления.
  await db.run('UPDATE NOTIFICATION_SETTINGS SET updated_at = 1 WHERE id = 1');

  await repo.upsert({ ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '08:15' });

  const rows = await db.all<{ updated_at: number }>(
    'SELECT updated_at FROM NOTIFICATION_SETTINGS',
  );
  assert.equal(rows.length, 1, 'строка ровно одна');
  assert.ok(rows[0].updated_at > 1, 'updated_at обновлён');
});

test('круговой обход всех режимов и флага суммы через upsert/get', async (t) => {
  const { repo } = await setup(t);
  const cases: NotificationSettings[] = [
    { remindTime: '00:00', outMode: 'off', inMode: 'off', showAmount: false },
    { remindTime: '12:00', outMode: 'two_dates', inMode: 'two_dates', showAmount: false },
    { remindTime: '23:59', outMode: 'daily', inMode: 'daily', showAmount: true },
    { remindTime: '07:05', outMode: 'off', inMode: 'daily', showAmount: true },
  ];

  for (const settings of cases) {
    await repo.upsert(settings);
    assert.deepEqual(await repo.get(), settings);
  }
});

// --- Защита в глубину: ограничения схемы ------------------------------------

test('upsert отклоняет невалидное время и режим — строка не повреждена', async (t) => {
  const { repo } = await setup(t);
  const valid = { ...DEFAULT_NOTIFICATION_SETTINGS, remindTime: '10:00' };
  await repo.upsert(valid);

  await assert.rejects(() =>
    repo.upsert({ ...valid, remindTime: '9:00' }),
  );
  await assert.rejects(() =>
    repo.upsert({ ...valid, inMode: 'sometimes' as NotificationSettings['inMode'] }),
  );

  assert.deepEqual(await repo.get(), valid, 'невалидная запись не изменила настройки');
});
