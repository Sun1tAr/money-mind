/**
 * Тест миграции v2 → v3 — ЗД-019 ИН-006. Покрывает КП-024 (ТР-023, РШ-009).
 *
 * Проверяет наблюдаемое поведение схемы v3 на реальном движке `node:sqlite` (in-memory):
 * - F-01: регистронезависимая уникальность имени категории через нормализованный ключ
 *   `CATEGORY.name_key` (trim + Unicode-lowercase) и уникальный индекс `ux_category_key` —
 *   работает для кириллицы («Дом»/«дом»/«ДОМ»), в отличие от `COLLATE NOCASE` (только ASCII);
 * - F-07: миграция на БД с дубликатами имён — дедупликация числовым суффиксом без потери
 *   строк и ссылок счетов; backfill `name_key`; `schema_version = 3`;
 * - атомарность (F-07/TM-N9): сбой оставляет `schema_version = 2` без частичных изменений;
 * - идемпотентность повторного запуска.
 *
 * Драйвер — встроенный `node:sqlite`; миграция выполняется на подготовленном состоянии v2.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { MIGRATIONS, migrate } from '../../src/data/migrations.ts';
import {
  CREATE_SCHEMA_VERSION_TABLE,
  SCHEMA_V1,
  SCHEMA_V2,
  SCHEMA_VERSION,
} from '../../src/data/schema.ts';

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

/** Приводит БД к состоянию схемы v2 (таблицы v1+v2, записи версий 1 и 2). */
async function seedV2(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec(CREATE_SCHEMA_VERSION_TABLE);
  for (const statement of SCHEMA_V1) {
    await db.exec(statement);
  }
  for (const statement of SCHEMA_V2) {
    await db.exec(statement);
  }
  await db.run('INSERT INTO schema_version (version, applied_at) VALUES (1, ?)', [1]);
  await db.run('INSERT INTO schema_version (version, applied_at) VALUES (2, ?)', [1]);
}

/** Вставляет категорию в схеме v2 (без `name_key`). */
async function insertCategory(
  db: Db,
  category: { id: string; name: string; createdAt: number },
): Promise<void> {
  await db.run(
    'INSERT INTO CATEGORY (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
    [category.id, category.name, category.createdAt, category.createdAt],
  );
}

/** Вставляет счёт в схеме v2 с назначенной категорией. */
async function insertAccountWithCategory(
  db: Db,
  account: { id: string; categoryId: string },
): Promise<void> {
  await db.run(
    `INSERT INTO ACCOUNT
       (id, type, title, amount_minor, link, description, plan_day, due_day,
        created_at, updated_at, category_id, payment_method, payment_value)
     VALUES (?, 'out', 'Счёт', 100000, NULL, NULL, 5, 10, 1, 1, ?, NULL, NULL)`,
    [account.id, account.categoryId],
  );
}

interface CategoryRow {
  id: string;
  name: string;
  name_key: string | null;
}

async function readCategories(db: Db): Promise<CategoryRow[]> {
  return db.all<CategoryRow>('SELECT id, name, name_key FROM CATEGORY ORDER BY id');
}

/** Читает id и name без `name_key` — для проверки состояния до/после отката миграции. */
async function readCategoryNames(db: Db): Promise<Array<{ id: string; name: string }>> {
  return db.all<{ id: string; name: string }>('SELECT id, name FROM CATEGORY ORDER BY id');
}

async function columnNames(db: Db, table: string): Promise<string[]> {
  const rows = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.map((r) => r.name);
}

async function uniqueIndexes(db: Db, table: string): Promise<string[]> {
  const rows = await db.all<{ name: string; unique: number }>(
    `PRAGMA index_list(${table})`,
  );
  return rows.filter((r) => r.unique === 1).map((r) => r.name);
}

async function appliedVersions(db: Db): Promise<number[]> {
  const rows = await db.all<{ version: number }>(
    'SELECT version FROM schema_version ORDER BY version',
  );
  return rows.map((r) => r.version);
}

// --- F-01: нормализованный ключ и уникальный индекс --------------------------

test('КП-024/F-01: миграция v2→v3 создаёт name_key и уникальный индекс ux_category_key', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV2(db);
  await insertCategory(db, { id: 'cat-home', name: 'Дом', createdAt: 1 });
  await insertCategory(db, { id: 'cat-home2', name: 'дом', createdAt: 2 });
  await insertCategory(db, { id: 'cat-work', name: 'Работа', createdAt: 3 });

  await migrate(db);

  assert.equal(SCHEMA_VERSION, 4, 'текущая константа SCHEMA_VERSION = 4 (ИН-002)');
  assert.deepEqual(
    MIGRATIONS.map((m) => m.version),
    [1, 2, 3, 4],
    'зарегистрированы миграции v1..v4',
  );
  assert.deepEqual(await appliedVersions(db), [1, 2, 3, 4], 'применены все версии схемы');

  assert.ok(
    (await columnNames(db, 'CATEGORY')).includes('name_key'),
    'у CATEGORY появился нормализованный ключ name_key',
  );
  assert.ok(
    (await uniqueIndexes(db, 'CATEGORY')).includes('ux_category_key'),
    'создан уникальный индекс ux_category_key',
  );

  const categories = await readCategories(db);
  assert.deepEqual(
    categories.map((c) => c.name_key),
    ['дом', 'дом (2)', 'работа'],
    'name_key заполнен (trim + Unicode-lowercase), дубликат дедуплицирован',
  );
});

test('КП-024: уникальность имени без учёта регистра держится индексом для кириллицы', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV2(db);
  await insertCategory(db, { id: 'cat-home', name: 'Дом', createdAt: 1 });
  await migrate(db);

  // «ДОМ» нормализуется в тот же ключ «дом» — попытка дубликата отклоняется индексом.
  await assert.rejects(() =>
    db.run(
      'INSERT INTO CATEGORY (id, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['dup-upper', 'ДОМ', 'дом', 2, 2],
    ),
  );
  // Отличающееся имя с другим ключом сохраняется.
  await assert.doesNotReject(() =>
    db.run(
      'INSERT INTO CATEGORY (id, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['cat-work', 'Работа', 'работа', 2, 2],
    ),
  );
  assert.equal((await readCategories(db)).length, 2, 'дубликат отклонён, новая категория добавлена');
});

// --- F-07: миграция на БД с дубликатами имён --------------------------------

test('F-07: дубли имён без учёта регистра дедуплицируются суффиксом, строки и ссылки счетов сохранены', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV2(db);
  await insertCategory(db, { id: 'cat-home', name: 'Дом', createdAt: 1 });
  await insertCategory(db, { id: 'cat-home2', name: 'дом', createdAt: 2 });
  await insertCategory(db, { id: 'cat-work', name: 'Работа', createdAt: 3 });
  await insertCategory(db, { id: 'cat-vac', name: ' Отпуск ', createdAt: 4 });
  await insertCategory(db, { id: 'cat-home3', name: 'ДОМ', createdAt: 5 });
  // Счёт ссылается на дубликат, который будет переименован.
  await insertAccountWithCategory(db, { id: 'acc-1', categoryId: 'cat-home2' });

  await migrate(db);

  const categories = await readCategories(db);
  const byId = new Map(categories.map((c) => [c.id, c]));
  assert.equal(categories.length, 5, 'ни одна строка категории не удалена (данные не теряются)');

  assert.equal(byId.get('cat-home')!.name, 'Дом', 'первая по времени категория сохраняет имя');
  assert.equal(byId.get('cat-home')!.name_key, 'дом');
  assert.equal(byId.get('cat-vac')!.name_key, 'отпуск', 'ключ нормализован с trim');

  // Переименованные дубликаты сохраняют исходное написание как основу и получают суффикс.
  assert.match(byId.get('cat-home2')!.name, /^дом \(\d+\)$/u, 'дубликат «дом» переименован суффиксом');
  assert.match(byId.get('cat-home3')!.name, /^ДОМ \(\d+\)$/u, 'дубликат «ДОМ» переименован суффиксом');

  const keys = categories.map((c) => c.name_key);
  assert.equal(new Set(keys).size, keys.length, 'все нормализованные ключи уникальны');
  assert.ok(keys.every((key) => key !== null && key !== ''), 'name_key заполнен у всех строк');

  // Ссылка счёта не потеряна: он по-прежнему указывает на свою категорию (переименованную).
  const accounts = await db.all<{ id: string; category_id: string | null }>(
    'SELECT id, category_id FROM ACCOUNT WHERE id = ?',
    ['acc-1'],
  );
  assert.equal(accounts[0].category_id, 'cat-home2', 'ссылка счёта на категорию сохранена');
  assert.equal(byId.get('cat-home2')!.name_key, 'дом (2)');
});

// --- Идемпотентность и миграция с нуля --------------------------------------

test('миграция v2→v3 идемпотентна: повторный запуск не меняет версии, имена и ключи', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV2(db);
  await insertCategory(db, { id: 'cat-home', name: 'Дом', createdAt: 1 });
  await insertCategory(db, { id: 'cat-home2', name: 'дом', createdAt: 2 });

  await migrate(db);
  const afterFirst = await readCategories(db);

  await migrate(db);
  const afterSecond = await readCategories(db);

  assert.deepEqual(await appliedVersions(db), [1, 2, 3, 4], 'повторный запуск не добавляет версий');
  assert.deepEqual(afterSecond, afterFirst, 'повторный запуск не меняет имена и ключи');
});

test('миграция с нуля приводит к v4: name_key и ux_category_key на месте', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());

  await migrate(db);

  assert.deepEqual(await appliedVersions(db), [1, 2, 3, 4], 'свежая БД получает v1..v4');
  assert.ok((await columnNames(db, 'CATEGORY')).includes('name_key'));
  assert.ok((await uniqueIndexes(db, 'CATEGORY')).includes('ux_category_key'));
});

// --- Атомарность (F-07, TM-N9) ----------------------------------------------

/**
 * Обёртка `Db`, падающая на выбранной инструкции `exec`. Имитирует сбой миграции v3
 * на шаге создания уникального индекса — после дедупликации и backfill.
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

test('F-07: сбой миграции v2→v3 откатывается — schema_version=2 без частичных изменений', async (t) => {
  const db = createInMemoryDb();
  t.after(() => db.close());
  await seedV2(db);
  await insertCategory(db, { id: 'cat-home', name: 'Дом', createdAt: 1 });
  await insertCategory(db, { id: 'cat-home2', name: 'дом', createdAt: 2 });

  const failing = failingOnExec(db, 'ux_category_key');
  await assert.rejects(() => migrate(failing), /имитация сбоя миграции/);

  assert.deepEqual(await appliedVersions(db), [1, 2], 'версия схемы осталась 2');

  assert.ok(
    !(await columnNames(db, 'CATEGORY')).includes('name_key'),
    'частично добавленная колонка name_key откачена',
  );
  assert.ok(
    !(await uniqueIndexes(db, 'CATEGORY')).includes('ux_category_key'),
    'частично созданный индекс откачен',
  );

  const categories = await readCategoryNames(db);
  const byId = new Map(categories.map((c) => [c.id, c]));
  assert.equal(byId.get('cat-home2')!.name, 'дом', 'дедупликация откачена — имя не изменено');
  assert.equal(byId.get('cat-home')!.name, 'Дом', 'данные v2 не изменены после отката');
});
