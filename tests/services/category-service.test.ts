/**
 * Тесты `CategoryService` — ЗД-004 (КП-006) и ЗД-024 (КП-024, КП-025, КП-026).
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2, §3; docs/arch/ИН-006/contracts.md §1, §2,
 * §4, §6; docs/initiatives/ИН-004/ТЗ.md §4.2; РШ-009 (категории — сущность `CATEGORY`, список
 * ведёт пользователь); РШ-010, РШ-011 (удаление с подтверждением — правило сервиса).
 *
 * Покрытие ЗД-024: `rename` (КП-024), `remove` с правилом подтверждения (КП-025, КП-026),
 * `listWithCounts` (S5, ТР-023).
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

test('DEF-04/КП-006: create отклоняет дубликат без учёта регистра (кириллица) и не сохраняет', async (t) => {
  const { service } = await setup(t);
  const first = await service.create('Дом');
  assert.equal(first.ok, true);
  if (!first.ok) return;

  const result = await service.create('дом');

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
    'дубликат даёт ошибку поля, а не общую ошибку уникального индекса',
  );
  const names = (await service.list()).map((c) => c.name);
  assert.deepEqual(names, ['Дом'], 'вторая категория не создана');
});

test('DEF-04/КП-006: create разрешает имя, не совпадающее с существующим', async (t) => {
  const { service } = await setup(t);
  await service.create('Дом');

  const result = await service.create('Работа');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, 'Работа');
  assert.equal((await service.list()).length, 2);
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

// --- ЗД-024 / КП-024: переименование категории ------------------------------

test('КП-024: rename сохраняет новое имя и оно отображается в списке', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.rename(created.value.id, 'Жильё');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.id, created.value.id, 'id сохраняется');
  assert.equal(result.value.name, 'Жильё');
  assert.ok(result.value.updatedAt >= created.value.updatedAt, 'updatedAt обновлён');

  const listed = await service.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, 'Жильё');
});

test('КП-024: rename сохраняет связь счёта — счёт показывает новое имя категории', async (t) => {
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

  await service.rename(created.value.id, 'Жильё');

  const stored = await accounts.get(account.id);
  assert.equal(stored?.categoryId, created.value.id, 'связь счёта с категорией сохранена');
  const category = (await service.list()).find((c) => c.id === created.value.id);
  assert.equal(category?.name, 'Жильё', 'счёт отображает новое имя категории');
});

test('КП-024: rename обрезает пробелы вокруг нового имени', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.rename(created.value.id, '  Жильё  ');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, 'Жильё');
});

test('КП-024: rename отклоняет пустое имя и ничего не меняет', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.rename(created.value.id, '   ');

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
  );
  assert.equal((await service.list())[0].name, 'Дом', 'имя не изменилось');
});

test('КП-024: rename отклоняет имя длиннее 40 символов', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.rename(created.value.id, 'я'.repeat(41));

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
  );
  assert.equal((await service.list())[0].name, 'Дом');
});

test('КП-024: rename отклоняет дубликат без учёта регистра (кириллица)', async (t) => {
  const { service } = await setup(t);
  const home = await service.create('Дом');
  const work = await service.create('Работа');
  assert.equal(home.ok, true);
  assert.equal(work.ok, true);
  if (!home.ok || !work.ok) return;

  const result = await service.rename(work.value.id, 'дом');

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(
    result.errors.map((e) => e.field),
    ['name'],
  );
  const names = (await service.list())
    .map((c) => c.name)
    .sort();
  assert.deepEqual(names, ['Дом', 'Работа'], 'ни одна категория не переименована');
});

test('КП-024: rename разрешает то же имя самому себе в другом регистре', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.rename(created.value.id, 'ДОМ');

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.name, 'ДОМ');
});

// --- ЗД-024 / КП-025: удаление категории со счетами -------------------------

test('КП-025: remove(confirmed=true) удаляет категорию, счета остаются «Без категории»', async (t) => {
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

  const result = await service.remove(created.value.id, true);

  assert.equal(result.ok, true);
  assert.deepEqual(await service.list(), [], 'категория удалена');
  const stored = await accounts.get(account.id);
  assert.ok(stored, 'счёт не удалён');
  assert.equal(stored?.categoryId ?? null, null, 'счёт стал «Без категории»');
});

test('КП-025: remove не удаляет сами счета', async (t) => {
  const { service, accounts } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  await accounts.create({
    type: 'out',
    title: 'Аренда',
    amountMinor: 1,
    planDay: 1,
    dueDay: 1,
    categoryId: created.value.id,
  });

  await service.remove(created.value.id, true);

  assert.equal((await accounts.list()).length, 1, 'строка счёта сохранилась');
});

// --- ЗД-024 / КП-026: удаление со счетами требует подтверждения --------------

test('КП-026: remove(confirmed=false) со счетами не удаляет категорию', async (t) => {
  const { service, accounts } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const account = await accounts.create({
    type: 'out',
    title: 'Аренда',
    amountMinor: 1,
    planDay: 1,
    dueDay: 1,
    categoryId: created.value.id,
  });

  const result = await service.remove(created.value.id, false);

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.reason, 'confirmation-required');
  assert.equal((await service.list()).length, 1, 'категория не удалена');
  assert.equal(
    (await accounts.get(account.id))?.categoryId,
    created.value.id,
    'связь счёта с категорией сохранена',
  );
});

test('КП-026: после подтверждения категория удаляется', async (t) => {
  const { service, accounts } = await setup(t);
  const created = await service.create('Дом');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  await accounts.create({
    type: 'out',
    title: 'Аренда',
    amountMinor: 1,
    planDay: 1,
    dueDay: 1,
    categoryId: created.value.id,
  });

  const rejected = await service.remove(created.value.id, false);
  assert.equal(rejected.ok, false, 'без подтверждения не удаляется');

  const confirmed = await service.remove(created.value.id, true);
  assert.equal(confirmed.ok, true);
  assert.deepEqual(await service.list(), []);
});

test('КП-026: без связанных счетов подтверждение не требуется', async (t) => {
  const { service } = await setup(t);
  const created = await service.create('Отпуск');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const result = await service.remove(created.value.id, false);

  assert.equal(result.ok, true, 'пустая категория удаляется без риска для счетов');
  assert.deepEqual(await service.list(), []);
});

// --- ЗД-024: listWithCounts для S5 ------------------------------------------

test('listWithCounts возвращает категории с числом связанных счетов', async (t) => {
  const { service, accounts } = await setup(t);
  const home = await service.create('Дом');
  const work = await service.create('Работа');
  assert.equal(home.ok, true);
  assert.equal(work.ok, true);
  if (!home.ok || !work.ok) return;
  await accounts.create({
    type: 'out',
    title: 'Аренда',
    amountMinor: 1,
    planDay: 1,
    dueDay: 1,
    categoryId: home.value.id,
  });
  await accounts.create({
    type: 'out',
    title: 'Свет',
    amountMinor: 1,
    planDay: 1,
    dueDay: 1,
    categoryId: home.value.id,
  });

  const views = await service.listWithCounts();

  // Порядок списка задаёт репозиторий (created_at, id); порядок здесь не проверяем —
  // сверяем состав и счётчики по имени (две категории могут попасть в одну миллисекунду).
  assert.equal(views.length, 2);
  const byName = new Map(views.map((v) => [v.name, v]));
  assert.equal(byName.get('Дом')?.accountCount, 2);
  assert.equal(byName.get('Работа')?.accountCount, 0);
  assert.equal(byName.get('Дом')?.id, home.value.id);
});
