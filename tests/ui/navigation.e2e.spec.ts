/**
 * Сквозная проверка системной кнопки «назад» (S1–S4, D1) — ЗД-014; интеграции
 * композиции `CategoryService`, диалогов и роутера — ЗД-010 (ИН-004).
 *
 * Покрывает КП-004…КП-007 (кнопка «назад», ИН-003), а также КП-004 (подтверждение
 * переводит счёт в «оплачено» и скрывает его) и КП-015 (регресс S1–S4: создание,
 * отображение и подтверждение счёта) из docs/tree.yaml ИН-004. Проверяется, что
 * `createApp` создаёт `CategoryService` и передаёт его в контекст экранов
 * (`ctx.category`/`ctx.categories`), а `index.html` подключает сборку.
 * Проверка выполняется в реальном браузере (Playwright/Chromium): приложение
 * `src/ui/` загружается по HTTP, разметка и обработчики работают без подмены DOM.
 * Сервисы — реальные модули `src/services/*.ts`; статический сервер отдаёт их,
 * снимая типы через `node:module.stripTypeScriptTypes`.
 *
 * На устройстве системная кнопка «назад» приходит событием `backButton`
 * (плагин `@capacitor/app`) и направляется в единый маршрутизатор (UI-спецификация §3,
 * `docs/arch/ИН-003/adr/001-back-button-capacitor.md`). В браузере событие плагина
 * не возникает, поэтому сценарий вызывает тот же обработчик напрямую —
 * `window.mmApp.back()`.
 *
 * На S1 «назад» (кнопка в приложении и системная) завершает приложение вызовом
 * `App.exitApp()`, тост не показывается. В браузере вкладка не закрывается, поэтому
 * запрос выхода наблюдается через точку подстановки `window.__MM_EXIT__`
 * (см. `installExitSpy`); на S2/S3/S4/D1 выход не запрашивается. Инвариант «вне S1
 * приложение не закрывается» проверяется наблюдаемо: после нажатия страница остаётся
 * на `index.html`, точка монтирования `#app` не выгружена.
 *
 * Запуск (из каталога projects/money-mind):
 *   npm run build && npx playwright test tests/ui/navigation.e2e.spec.ts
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
  // Приложение офлайн: любые внешние запросы (кроме статики проекта) прерываем.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL) || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    return route.abort();
  });
});

const NOW = '2026-11-15T12:00:00'; // период 2026-11

/** Открывает главный экран с заданными счетами/подтверждениями и ждёт итогового состояния. */
async function openHome(page: Page, seed: unknown = {}) {
  await page.addInitScript(
    ({ seed, now }) => {
      (window as unknown as { __MM_SEED__: unknown }).__MM_SEED__ = seed;
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
    },
    { seed, now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(
    '[data-block="list"]:not([hidden]), [data-block="empty"]:not([hidden]), '
    + '[data-block="all-done"]:not([hidden]), [data-block="error"]:not([hidden])',
  );
}

const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);

/** Открывает форму создания (FAB «+») и ждёт экран S2. */
async function openCreate(page: Page) {
  await page.locator('[data-go="create"]:visible').first().click();
  await page.waitForSelector('#view-create');
}

/** Открывает форму правки тапом по карточке и ждёт экран S3. */
async function openEdit(page: Page, id: string) {
  const target = card(page, id);
  if ((await target.count()) > 0 && !(await target.first().isVisible())) {
    const toggle = page.locator('[data-toggle-done]:visible').first();
    if ((await toggle.count()) > 0) await toggle.click();
  }
  await target.locator('.mm-card__main').click();
  await page.waitForSelector('#view-edit');
}

/**
 * Имитирует нажатие системной кнопки «назад»: вызывает единый обработчик
 * приложения `window.mmApp.back()` — тот же, что подключён к событию `backButton`.
 */
async function systemBack(page: Page) {
  await page.evaluate(() => {
    const app = (window as unknown as { mmApp?: { back: () => void } }).mmApp;
    if (!app || typeof app.back !== 'function') {
      throw new Error('единый обработчик «назад» (window.mmApp.back) не найден');
    }
    app.back();
  });
}

/** Инвариант «приложение не закрыто»: страница остаётся на index.html, точка монтирования жива. */
async function expectStillInApp(page: Page) {
  expect(page.url()).toContain('/src/ui/index.html');
  await expect(page.locator('#app')).toBeVisible();
}

/**
 * Точка подстановки выхода из приложения: заменяет `App.exitApp()` счётчиком, чтобы
 * проверить запрос выхода, не закрывая вкладку браузера (на устройстве выход выполняет
 * плагин `@capacitor/app`). [ЗД-014, ДФ-002]
 */
async function installExitSpy(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __MM_EXIT_CALLS__: number; __MM_EXIT__: () => void };
    w.__MM_EXIT_CALLS__ = 0;
    w.__MM_EXIT__ = () => {
      w.__MM_EXIT_CALLS__ += 1;
    };
  });
}

/** Число запросов выхода из приложения, зафиксированных подстановкой `__MM_EXIT__`. */
async function exitCalls(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __MM_EXIT_CALLS__?: number }).__MM_EXIT_CALLS__ ?? 0,
  );
}

/** Имитирует кнопку «назад» в интерфейсе приложения (предпросмотр): `window.mmBack`. */
async function inAppBack(page: Page) {
  await page.evaluate(() => {
    const back = (window as unknown as { mmBack?: () => void }).mmBack;
    if (typeof back !== 'function') throw new Error('кнопка «назад» приложения (window.mmBack) не найдена');
    back();
  });
}

// --- КП-004: системная «назад» на S2/S3 возвращает на S1 ----------------------

test('КП-004: «назад» на экране создания счёта (S2) возвращает на S1 и не закрывает приложение', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await systemBack(page);

  await expect(page.locator('#view-home')).toBeVisible();
  await expectStillInApp(page);
  expect(await exitCalls(page)).toBe(0);
  expect(pageErrors).toEqual([]);
});

test('КП-004: «назад» на экране редактирования счёта (S3) возвращает на S1 и не закрывает приложение', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });
  await openEdit(page, 'a1');

  await systemBack(page);

  await expect(page.locator('#view-home')).toBeVisible();
  await expectStillInApp(page);
  expect(await exitCalls(page)).toBe(0);
  expect(pageErrors).toEqual([]);
});

// --- КП-005: системная «назад» на S4 -----------------------------------------

test('КП-005: «назад» на экране успеха (S4) выполняет переход внутри приложения', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, { accounts: [] });
  await openCreate(page);
  await page.locator('#view-create input[name="title"]').fill('Интернет');
  await page.locator('#view-create input[name="amount"]').fill('1200');
  await page.locator('#view-create input[name="planDay"]').fill('8');
  await page.locator('#view-create input[name="dueDay"]').fill('12');
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');

  await systemBack(page);

  await expect(page.locator('#view-home')).toBeVisible();
  await expectStillInApp(page);
  expect(await exitCalls(page)).toBe(0);
  expect(pageErrors).toEqual([]);
});

// --- КП-006: системная «назад» в модальном диалоге удаления (D1) ---------------

test('КП-006: «назад» при открытом диалоге удаления закрывает диалог и остаётся на S3', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });
  await openEdit(page, 'a1');
  await page.locator('#view-edit .mm-form__actions [data-delete]').click();
  await expect(page.locator('dialog.b4-modal[open]')).toBeVisible();

  await systemBack(page);

  await expect(page.locator('dialog.b4-modal[open]')).toHaveCount(0);
  await expect(page.locator('#view-edit')).toBeVisible();
  await expect(page.locator('.b4-toast--info .b4-alert__title')).toHaveText('Диалог закрыт');
  await expect(page.locator('.b4-toast--info .b4-alert__text')).toHaveText(
    'Приложение не закрыто — вы остаётесь на экране счёта.',
  );
  await expectStillInApp(page);
  expect(await exitCalls(page)).toBe(0);
  expect(pageErrors).toEqual([]);
});

// --- КП-007: «назад» на S1 завершает приложение, без тоста --------------------

test('КП-007: системная «назад» на главном экране (S1) запрашивает выход из приложения и не показывает тост', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });

  await systemBack(page);

  expect(await exitCalls(page)).toBe(1);
  await expect(page.locator('.b4-toast')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('КП-007: кнопка «назад» в интерфейсе приложения на S1 запрашивает выход и не показывает тост', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });

  await inAppBack(page);

  expect(await exitCalls(page)).toBe(1);
  await expect(page.locator('.b4-toast')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

// --- Инвариант: выход запрашивается только на S1 ------------------------------

test('инвариант: выход запрашивается только на S1; «назад» на S2/S4/S3 не выводит из приложения', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });

  await openCreate(page);
  await systemBack(page);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(await exitCalls(page)).toBe(0);

  await openCreate(page);
  await page.locator('#view-create input[name="title"]').fill('Связь');
  await page.locator('#view-create input[name="amount"]').fill('900');
  await page.locator('#view-create input[name="planDay"]').fill('3');
  await page.locator('#view-create input[name="dueDay"]').fill('3');
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await systemBack(page);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(await exitCalls(page)).toBe(0);

  await systemBack(page); // на S1 запрашивается выход из приложения
  expect(await exitCalls(page)).toBe(1);
  await expect(page.locator('#view-home')).toBeVisible();

  await openEdit(page, 'a1');
  await systemBack(page);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(await exitCalls(page)).toBe(1);

  await expectStillInApp(page);
  expect(pageErrors).toEqual([]);
});

// --- ЗД-010: композиция CategoryService, диалогов и роутера -------------------

/** Ссылка на приложение из страницы: сервисы, контекст и роутер. */
interface AppHandle {
  services: Record<string, { list?: unknown; create?: unknown } | undefined>;
  context: Record<string, { list?: unknown; create?: unknown } | undefined>;
  navigate: (name: string, params?: { id?: string }) => unknown;
}

test('ЗД-010: CategoryService создан композицией и передан в контекст экранов S1–S4', async ({ page }) => {
  await openHome(page, { accounts: [] });

  const info = await page.evaluate(() => {
    const app = (window as unknown as { mmApp: AppHandle }).mmApp;
    const service = app.services.category;
    return {
      serviceList: typeof service?.list === 'function',
      serviceCreate: typeof service?.create === 'function',
      contextCategory: typeof app.context.category?.list === 'function',
      contextCategories: typeof app.context.categories?.list === 'function',
    };
  });

  expect(info.serviceList).toBe(true);
  expect(info.serviceCreate).toBe(true);
  expect(info.contextCategory).toBe(true);
  expect(info.contextCategories).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('ЗД-010: категория, созданная через D3, хранится CategoryService и доступна экранам S1/S2', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });
  await openCreate(page);

  // D3 «Новая категория» → CategoryService приложения создаёт категорию.
  await page.locator('#view-create [data-new-category]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog).toBeVisible();
  await dialog.locator('#mm-cat-name').fill('Дом');
  await dialog.locator('[data-category-ok]').click();

  // S2: категория появилась в селекте через тот же сервис.
  await expect(
    page.locator('#view-create select[name="categoryId"] option', { hasText: 'Дом' }),
  ).toHaveCount(1);

  // S1: категория доступна фильтру (общий CategoryService).
  await page.evaluate(() => {
    (window as unknown as { mmApp: { navigate: (name: string) => void } }).mmApp.navigate('home');
  });
  await page.waitForSelector('[data-block="list"]:not([hidden])');
  await page.locator('[data-filter-toggle]').click();
  await expect(
    page.locator('[data-filter-chips] .mm-chip', { hasText: 'Дом' }),
  ).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});

// --- КП-004 (ИН-004): подтверждение переводит счёт в «оплачено» и скрывает -----

test('КП-004: подтверждение через D2 переводит счёт в «оплачено» и скрывает его по умолчанию', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  const dialog = page.locator('dialog.mm-confirm-dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-confirm-amount]')).toHaveValue('1000');
  await dialog.locator('[data-confirm-ok]').click();

  // Подтверждённый счёт скрыт по умолчанию, остальные остаются видимыми.
  await expect(card(page, 'a1')).toBeHidden();
  await expect(card(page, 'a2')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

// --- КП-015 (ИН-004): регресс S1–S4 — создание, отображение и подтверждение ----

test('КП-015: создание счёта, отображение на S1 и подтверждение работают как прежде', async ({ page }) => {
  await installExitSpy(page);
  await openHome(page, { accounts: [] });

  // S2: создание счёта.
  await openCreate(page);
  await page.locator('#view-create input[name="title"]').fill('Интернет');
  await page.locator('#view-create input[name="amount"]').fill('1200');
  await page.locator('#view-create input[name="planDay"]').fill('8');
  await page.locator('#view-create input[name="dueDay"]').fill('12');
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');

  // S4 → S1: счёт показан на главном экране.
  await systemBack(page);
  await page.waitForSelector('[data-block="list"]:not([hidden])');
  const created = page.locator('.mm-card[data-id]');
  await expect(created).toHaveCount(1);
  await expect(created.locator('.mm-card__title')).toHaveText('Интернет');

  // Подтверждение переводит счёт в «оплачено»/«получено» и скрывает его.
  await created.locator('.mm-confirm').click();
  await page.locator('dialog.mm-confirm-dialog[open] [data-confirm-ok]').click();
  await page.waitForSelector('[data-block="all-done"]:not([hidden])');
  expect(await exitCalls(page)).toBe(0);
  expect(pageErrors).toEqual([]);
});
