/**
 * Тесты `CategoryService` — ЗД-004. Покрывают КП-006.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2, §3; docs/initiatives/ИН-004/ТЗ.md §4.2;
 * РШ-009 (категории — сущность `CATEGORY`, список ведёт пользователь).
 *
 * Драйвер — встроенный `node:sqlite` (реальный движок SQLite), база in-memory: проверяются
 * настоящее сохранение категории и её появление в списке, а также возможность назначить
 * созданную категорию счёту (FK `ACCOUNT.category_id`), без подмены движка.
 * Запуск (без сторонних зависимостей, Node >= 22.18 — нативное исполнение TS):
 *   node --test tests/services/category-service.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlValue } from '../../src/data/db.ts';
import { migrate } from '../../src/data/migrations.ts';
import { SqliteAccountRepository } from '../../src/data/account-repository.ts';
import { SqliteCategoryRepository } from '../../src/data/category-repository.ts';
import { LocalCategoryService } from '../../src/services/category-service.ts';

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
  categories: SqliteCategoryRepository;
  accounts: SqliteAccountRepository;
  service: LocalCategoryService;
}

async function setup(t: { after(fn: () => unknown): void }): Promise<Harness> {
  const db = createInMemoryDb();
  await migrate(db);
  t.after(() => db.close());
  const categories = new SqliteCategoryRepository(db);
  const accounts = new SqliteAccountRepository(db);
  return { db, categories, accounts, service: new LocalCategoryService(categories) };
}

// --- КП-006: пользователь создаёт категорию ---------------------------------

test('КП-006: до создания список категорий пуст', async (t) => {
  const { service } = await setup(t);

  assert.deepEqual(await service.list(), []);
});

test('КП-006: create сохраняет категорию и она появляется в списке', async (t) => {
  const { service } = await setup(t);

  const result = await service.create('Дом');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, 'Дом');
  assert.ok(result.value.id.length > 0, 'категория получает id');
  assert.equal(typeof result.value.createdAt, 'number');
  assert.equal(typeof result.value.updatedAt, 'number');

  const listed = await service.list();
  assert.equal(listed.length, 1);
  assert.deepEqual(listed[0], result.value);
});

test('КП-006: create возвращает ошибку на пустое имя и ничего не сохраняет', async (t) => {
  const { service } = await setup(t);

  const result = await service.create('   ');

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
  );
  assert.deepEqual(await service.list(), [], 'частичного сохранения нет');
});

test('КП-006: create отклоняет имя длиннее 40 символов и не сохраняет', async (t) => {
  const { service } = await setup(t);

  const result = await service.create('я'.repeat(41));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
  );
  assert.deepEqual(await service.list(), []);
});

test('КП-006: create обрезает пробелы вокруг имени', async (t) => {
  const { service } = await setup(t);

  const result = await service.create('  Работа  ');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, 'Работа');
  assert.equal((await service.list())[0].name, 'Работа');
});

test('КП-006: create нормализует числовое имя согласованно с валидацией', async (t) => {
  const { service } = await setup(t);

  const result = await service.create(123);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, '123', 'пустое имя не сохраняется');
  assert.equal((await service.list())[0].name, '123');
});

test('КП-006: созданную категорию можно назначить счёту', async (t) => {
  const { service, accounts } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const account = await accounts.create({
    type: 'out',
    title: 'Аренда',
    amountMinor: 1_000_000,
    planDay: 5,
    dueDay: 10,
    categoryId: created.value.id,
  });

  const stored = await accounts.get(account.id);
  assert.equal(stored?.categoryId, created.value.id, 'счёт ссылается на созданную категорию');
});
