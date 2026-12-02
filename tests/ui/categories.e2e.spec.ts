/**
 * Сквозная проверка экрана S5 «Категории» и диалогов D4/D5 — ЗД-026 (ИН-006).
 *
 * Покрывает КП-024 (переименование категории — новое имя у категории и связанных
 * счетов), КП-025 (удаление категории со счетами — счета остаются «Без категории»
 * и не удаляются) и КП-026 (удаление со счетами требует подтверждения; без
 * подтверждения категория не удаляется) из docs/tree.yaml. Эталон — UI-спецификация
 * ИН-006 §3 (S5/D4/D5) и §5 (тексты), прототип `docs/ui/ИН-006/prototype/`.
 *
 * Проверка выполняется в реальном браузере (Playwright/Chromium): экран
 * `src/ui/screens/categories.js` монтируется в точку приложения, разметка и
 * обработчики работают без подмены DOM. Сервис `LocalCategoryService` и валидация
 * (`validateCategoryName`) — реальные модули `src/services/*.ts` / `src/domain/*.ts`;
 * статический сервер отдаёт их, снимая типы через `node:module.stripTypeScriptTypes`.
 * In-memory репозиторий категорий и счетов моделирует хранилище (contracts §4) и
 * позволяет наблюдать последствия удаления: счета переводятся в «Без категории».
 *
 * Интеграция экрана в `app.js` (маршрут, кнопка «Категории», ссылка на CSS) —
 * ЗД-029, вне этой задачи; поэтому экран монтируется напрямую, а стили
 * подключаются тестом.
 *
 * Запуск (из каталога projects/money-mind):
 *   npx playwright test tests/ui/categories.e2e.spec.ts
 */
import { test, expect, type Page } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';

/** Корень проекта: ищем вверх каталог с `src/ui/index.html`. */
function findProjectRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(dir, 'src', 'ui', 'index.html'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`Не найден корень проекта (src/ui/index.html) от ${start}`);
}

const PROJECT_ROOT = findProjectRoot(process.cwd());

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.ts': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

/** Статический сервер: раздаёт файлы проекта; для `.ts` снимает типы (Node strip). */
function createServer(): http.Server {
  return http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const filePath = path.join(PROJECT_ROOT, urlPath);
    if (!filePath.startsWith(PROJECT_ROOT)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    let body: string | Buffer = fs.readFileSync(filePath);
    if (ext === '.ts') {
      body = stripTypeScriptTypes(body.toString('utf8'), { mode: 'strip' });
    }
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    res.end(body);
  });
}

let server: http.Server;
let baseURL: string;
let pageErrors: string[];

test.beforeAll(async () => {
  server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseURL = `http://127.0.0.1:${port}`;
});

test.afterAll(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.unref();
  });
});

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  // Приложение офлайн: внешние запросы (кроме статики проекта) прерываем.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL) || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    return route.abort();
  });
});

const NOW = '2026-11-15T12:00:00'; // период 2026-11
const READY =
  '[data-block="list"]:not([hidden]), [data-block="empty"]:not([hidden]), '
  + '[data-block="all-done"]:not([hidden]), [data-block="error"]:not([hidden])';
const CATS_READY =
  '#view-categories [data-cat-list]:not([hidden]), '
  + '#view-categories [data-cat-empty]:not([hidden]), '
  + '#view-categories [data-cat-error]:not([hidden])';

interface SeedAccount {
  id: string;
  title: string;
  categoryId: string | null;
}
interface SeedCategory {
  id: string;
  name: string;
}
interface Seed {
  categories: SeedCategory[];
  accounts: SeedAccount[];
}

/**
 * Монтирует экран S5 в точку приложения `#app`. Категории и счета сеются в
 * in-memory репозиторий; `LocalCategoryService` собирается в браузере и кладётся
 * в контекст (`window.mmApp.context.category`). Состояние репозитория доступно
 * тесту через `window.__MM_CAT_STATE__`.
 */
async function openCategories(page: Page, seed: Seed) {
  await page.addInitScript(
    ({ now }) => {
      (window as unknown as { __MM_SEED__: unknown }).__MM_SEED__ = { accounts: [], categories: [] };
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
    },
    { now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(READY);
  // Стили экрана подключаются тестом (в app.js — ЗД-029).
  await page.addStyleTag({ url: `${baseURL}/src/ui/styles/categories.css` });

  await page.evaluate(async (data: Seed) => {
    const servicePath = '/src/services/category-service.ts';
    const screenPath = '/src/ui/screens/categories.js';
    const { LocalCategoryService } = await import(servicePath);

    let seq = 0;
    const state = {
      categories: data.categories.map((category) => ({ ...category, createdAt: 0, updatedAt: 0 })),
      accounts: data.accounts.map((account) => ({ ...account })),
    };
    const repository = {
      async list() {
        return state.categories.map((category) => ({ ...category }));
      },
      async create({ name }: { name: string }) {
        seq += 1;
        const category = { id: `new-${seq}`, name, createdAt: 0, updatedAt: 0 };
        state.categories.push(category);
        return { ...category };
      },
      async rename(id: string, name: string) {
        const category = state.categories.find((item) => item.id === id);
        if (!category) throw new Error(`Категория не найдена: ${id}`);
        category.name = name;
        return { ...category };
      },
      async remove(id: string) {
        // Счета категории переводятся в «Без категории»; сами счета не удаляются.
        for (const account of state.accounts) {
          if (account.categoryId === id) account.categoryId = null;
        }
        state.categories = state.categories.filter((category) => category.id !== id);
      },
      async countAccountsByCategory(id: string) {
        return state.accounts.filter((account) => account.categoryId === id).length;
      },
    };

    const app = (window as unknown as {
      mmApp: { context: Record<string, unknown>; navigate: (name: string) => void };
    }).mmApp;
    app.context.category = new LocalCategoryService(repository);
    (window as unknown as { __MM_CAT_STATE__: unknown }).__MM_CAT_STATE__ = state;

    const screen = (await import(screenPath)) as {
      mountCategories: (root: HTMLElement, ctx: Record<string, unknown>) => void;
    };
    const root = document.getElementById('app') as HTMLElement;
    root.replaceChildren();
    screen.mountCategories(root, {
      ...app.context,
      navigate: (name: string) => app.navigate(name),
    });
  }, seed);

  await page.waitForSelector(CATS_READY);
}

/** Строка категории по точному имени. */
const catRow = (page: Page, name: string) =>
  page
    .locator('.mm-cat-row')
    .filter({ has: page.locator('.mm-cat-row__name', { hasText: new RegExp(`^${name}$`) }) });

/** Текущее состояние in-memory репозитория. */
const catState = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __MM_CAT_STATE__: { categories: Array<{ id: string; name: string }>; accounts: Array<{ id: string; categoryId: string | null }> } }).__MM_CAT_STATE__,
  );

const SEED: Seed = {
  categories: [
    { id: 'c-home', name: 'Дом' },
    { id: 'c-work', name: 'Работа' },
    { id: 'c-vacation', name: 'Отпуск' },
  ],
  accounts: [
    { id: 'a1', title: 'Аренда', categoryId: 'c-home' },
    { id: 'a2', title: 'Коммунальные', categoryId: 'c-home' },
    { id: 'a3', title: 'Интернет', categoryId: 'c-work' },
    { id: 'a4', title: 'Без категории', categoryId: null },
  ],
};

// --- S5: список и пустое состояние -------------------------------------------

test('S5: список категорий показывает имя, число счетов и действия', async ({ page }) => {
  await openCategories(page, SEED);

  await expect(page.locator('.mm-cat-row')).toHaveCount(3);
  await expect(catRow(page, 'Дом').locator('[data-cat-count]')).toHaveText('2 счёта');
  await expect(catRow(page, 'Работа').locator('[data-cat-count]')).toHaveText('1 счёт');
  await expect(catRow(page, 'Отпуск').locator('[data-cat-count]')).toHaveText('0 счетов');

  await expect(catRow(page, 'Дом').locator('[data-cat-rename]')).toHaveAttribute(
    'aria-label',
    'Переименовать категорию «Дом»',
  );
  await expect(catRow(page, 'Дом').locator('[data-cat-delete]')).toHaveAttribute(
    'aria-label',
    'Удалить категорию «Дом»',
  );
  expect(pageErrors).toEqual([]);
});

test('S5: пустое состояние при отсутствии категорий', async ({ page }) => {
  await openCategories(page, { categories: [], accounts: [] });

  const empty = page.locator('#view-categories [data-cat-empty]');
  await expect(empty).toBeVisible();
  await expect(empty.locator('.mm-empty__title')).toHaveText('Категорий пока нет');
  await expect(empty.getByRole('button', { name: 'Добавить категорию' })).toBeVisible();
  await expect(page.locator('.mm-cat-row')).toHaveCount(0);
});

// --- S5: создание категории (управление категориями — здесь; ДФ-005) -----------

test('S5: создание категории через «Добавить категорию» добавляет её в список', async ({ page }) => {
  await openCategories(page, { categories: [], accounts: [] });

  await page.locator('#view-categories [data-add]').first().click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog.locator('.b4-modal__title')).toHaveText('Новая категория');
  await dialog.locator('#mm-cat-name').fill('Дом');
  await dialog.locator('[data-category-ok]').click();

  await expect(dialog).toHaveCount(0);
  await expect(catRow(page, 'Дом')).toBeVisible();
  const state = await catState(page);
  expect(state.categories.map((category) => category.name)).toContain('Дом');
});

// --- КП-024: переименование категории ----------------------------------------

test('КП-024: D4 предзаполнен текущим именем и сохраняет новое', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-rename]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog.locator('.b4-modal__title')).toHaveText('Переименовать категорию');
  await expect(dialog.locator('#mm-rename-name')).toHaveValue('Дом');

  await dialog.locator('#mm-rename-name').fill('Жильё');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(catRow(page, 'Жильё')).toBeVisible();
  await expect(catRow(page, 'Дом')).toHaveCount(0);
  await expect(catRow(page, 'Жильё').locator('[data-cat-count]')).toHaveText('2 счёта');
  await expect(page.locator('.b4-toast--success .b4-alert__title')).toHaveText('Категория переименована');

  // Связанные счета остаются привязаны к категории, а её имя обновлено (КП-024).
  const state = await catState(page);
  expect(state.categories.find((category) => category.id === 'c-home')?.name).toBe('Жильё');
  expect(state.accounts.find((account) => account.id === 'a1')?.categoryId).toBe('c-home');
});

test('КП-024: пустое имя отклоняется с ошибкой поля', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-rename]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.locator('#mm-rename-name').fill('');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();

  await expect(dialog.locator('.b4-field.is-error')).toBeVisible();
  await expect(dialog.locator('#mm-rename-name')).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.locator('[data-error]')).toHaveText('Укажите название категории');
  // Диалог остаётся открытым, категория не изменилась.
  await expect(dialog).toBeVisible();
  const state = await catState(page);
  expect(state.categories.find((category) => category.id === 'c-home')?.name).toBe('Дом');
});

test('КП-024: дублирующее имя отклоняется', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-rename]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.locator('#mm-rename-name').fill('Работа');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();

  await expect(dialog.locator('.b4-field.is-error')).toBeVisible();
  await expect(dialog.locator('[data-error]')).toHaveText('Укажите название категории');
  await expect(dialog).toBeVisible();
});

test('КП-024: «Отмена» в D4 не меняет категорию', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-rename]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.locator('#mm-rename-name').fill('Жильё');
  await dialog.getByRole('button', { name: 'Отмена' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(catRow(page, 'Дом')).toBeVisible();
  const state = await catState(page);
  expect(state.categories.find((category) => category.id === 'c-home')?.name).toBe('Дом');
});

// --- КП-025: удаление категории со счетами -----------------------------------

test('КП-025: D5 со счетами предупреждает, что счета останутся «Без категории»', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog.locator('.b4-modal__title')).toHaveText('Удалить категорию?');
  await expect(dialog.locator('[data-delcat-text]')).toHaveText(
    'Категория «Дом» будет удалена. Связанные счета (2 счёта) останутся «Без категории»; счета не удаляются.',
  );
});

test('КП-025: подтверждение удаления убирает категорию, счета остаются «Без категории»', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.getByRole('button', { name: 'Удалить' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(catRow(page, 'Дом')).toHaveCount(0);
  await expect(page.locator('.mm-cat-row')).toHaveCount(2);
  await expect(page.locator('.b4-toast--warning .b4-alert__title')).toHaveText('Категория удалена');
  await expect(page.locator('.b4-toast--warning .b4-alert__text')).toHaveText(
    'Счета (2 счёта) переведены в «Без категории». Счета не удалены.',
  );

  // Счета не удалены, их категория — «Без категории» (КП-025).
  const state = await catState(page);
  expect(state.categories.some((category) => category.id === 'c-home')).toBe(false);
  expect(state.accounts.map((account) => account.id).sort()).toEqual(['a1', 'a2', 'a3', 'a4']);
  expect(state.accounts.find((account) => account.id === 'a1')?.categoryId).toBeNull();
  expect(state.accounts.find((account) => account.id === 'a2')?.categoryId).toBeNull();
  expect(state.accounts.find((account) => account.id === 'a3')?.categoryId).toBe('c-work');
});

test('КП-025: удаление категории без счетов не упоминает счета', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Отпуск').locator('[data-cat-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog.locator('[data-delcat-text]')).toHaveText(
    'Категория «Отпуск» будет удалена. Это действие нельзя отменить.',
  );

  await dialog.getByRole('button', { name: 'Удалить' }).click();
  await expect(catRow(page, 'Отпуск')).toHaveCount(0);
  await expect(page.locator('.b4-toast--warning .b4-alert__title')).toHaveText('Категория удалена');
});

// --- КП-026: удаление требует подтверждения ----------------------------------

test('КП-026: без подтверждения («Отмена») категория не удаляется', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.getByRole('button', { name: 'Отмена' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(catRow(page, 'Дом')).toBeVisible();
  await expect(page.locator('.mm-cat-row')).toHaveCount(3);

  // Категория и привязки счетов не изменились.
  const state = await catState(page);
  expect(state.categories.some((category) => category.id === 'c-home')).toBe(true);
  expect(state.accounts.find((account) => account.id === 'a1')?.categoryId).toBe('c-home');
});

test('КП-026: до подтверждения удаления категория остаётся в списке', async ({ page }) => {
  await openCategories(page, SEED);

  await catRow(page, 'Дом').locator('[data-cat-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  // Диалог открыт, но действие ещё не подтверждено — строка на месте.
  await expect(dialog).toBeVisible();
  await expect(catRow(page, 'Дом')).toBeVisible();

  await dialog.getByRole('button', { name: 'Удалить' }).click();
  await expect(catRow(page, 'Дом')).toHaveCount(0);
});

// --- Доступность: осмысленные подписи действий -------------------------------

test('S5: у действий категорий осмысленные aria-label (доступность)', async ({ page }) => {
  await openCategories(page, SEED);

  await expect(catRow(page, 'Работа').locator('[data-cat-rename]')).toHaveAttribute(
    'aria-label',
    'Переименовать категорию «Работа»',
  );
  await expect(catRow(page, 'Работа').locator('[data-cat-delete]')).toHaveAttribute(
    'aria-label',
    'Удалить категорию «Работа»',
  );
});
