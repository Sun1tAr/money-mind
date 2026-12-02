/**
 * Сквозная проверка системной кнопки «назад» (S1–S4, D1) — ЗД-014; интеграции
 * композиции `CategoryService`, диалогов и роутера — ЗД-010 (ИН-004); интеграции
 * UI ИН-006 (`PaymentOpener`, `CategoryService`, нативный мост, маршрут S5) — ЗД-029.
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

/** Итоговое состояние главного экрана S1 (любой из блоков данных виден). */
const HOME_READY =
  '[data-block="list"]:not([hidden]), [data-block="empty"]:not([hidden]), '
  + '[data-block="all-done"]:not([hidden]), [data-block="error"]:not([hidden])';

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

test('ЗД-010: категория, созданная через S5, хранится CategoryService и доступна экранам S1/S5', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });

  // S5 «Категории»: управление категориями здесь (ДФ-005), а не в форме счёта.
  await page.evaluate(() => {
    (window as unknown as { mmApp: { navigate: (name: string) => void } }).mmApp.navigate('categories');
  });
  await page.waitForSelector('#view-categories');

  // D3 «Новая категория» → CategoryService приложения создаёт категорию.
  await page.locator('#view-categories [data-add]').first().click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog).toBeVisible();
  await dialog.locator('#mm-cat-name').fill('Дом');
  await dialog.locator('[data-category-ok]').click();

  // S5: категория появилась в списке через тот же сервис.
  await expect(
    page.locator('#view-categories .mm-cat-row__name', { hasText: 'Дом' }),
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

// --- ЗД-029 (ИН-006): интеграция композиции UI --------------------------------
//
// Проверяется, что `createApp` (app.js) собирает в контексте `PaymentOpener`
// (ЗД-022) поверх порта нативного моста `ExternalNavigation` (ЗД-021),
// `CategoryService` (ЗД-024) и открывает маршрут S5 (ЗД-026); лист PICK
// (ЗД-027) доступен через сервисы контекста, а режим «Банк» (ЗД-028) открывает
// собственный лист CHOOSE из встроенного справочника (`listBanks`, ADR-008).
// Порт моста подставляется точкой `window.__MM_NAVIGATION__` (как `__MM_REPOSITORIES__`):
// реальный `LocalPaymentOpener` композиции вызывает этот порт, вызовы фиксируются
// в `window.__MM_NAV_CALLS__`, системный список приложений — `__MM_NAV_APPS__`,
// справочник банков — `__MM_NAV_BANKS__`. Так проверяется интеграция без запуска ОС
// (внешние intent'ы — ручная проверка). Покрываются КП-016, КП-020, КП-024, КП-028.

interface NavCall {
  kind: 'openUrl' | 'launchApp' | 'openBank' | 'listBanks';
  value?: string;
  bankId?: string;
}

interface NavOptions {
  /** Системный список приложений (лист PICK) — ответ `listInstalledApps`. */
  apps?: Array<{ id: string; label: string }>;
  /** Справочник банков (лист CHOOSE) — ответ `listBanks`. */
  banks?: Array<{ id: string; name: string; installed: boolean }>;
}

/**
 * Открывает приложение с подставленным портом нативного моста (`window.__MM_NAVIGATION__`).
 * Реальный `PaymentOpener` композиции (`context.paymentOpener`) вызывает этот порт;
 * вызовы фиксируются в `window.__MM_NAV_CALLS__`.
 */
async function openAppWithNavigation(page: Page, seed: unknown, options: NavOptions = {}) {
  await page.addInitScript(
    ({ seed, now, apps, banks }) => {
      const w = window as unknown as {
        __MM_SEED__: unknown;
        __MM_NOW__: string;
        __MM_NAV_CALLS__: Array<{ kind: string; value?: string; bankId?: string }>;
        __MM_NAV_APPS__: unknown;
        __MM_NAV_BANKS__: unknown;
        __MM_NAVIGATION__: unknown;
      };
      w.__MM_SEED__ = seed;
      w.__MM_NOW__ = now;
      w.__MM_NAV_CALLS__ = [];
      w.__MM_NAV_APPS__ = apps || [];
      w.__MM_NAV_BANKS__ = banks || [];
      w.__MM_NAVIGATION__ = {
        async openUrl(url: string) {
          w.__MM_NAV_CALLS__.push({ kind: 'openUrl', value: url });
          return { ok: true };
        },
        async launchApp(appId: string) {
          w.__MM_NAV_CALLS__.push({ kind: 'launchApp', value: appId });
          return { ok: true };
        },
        async listBanks() {
          w.__MM_NAV_CALLS__.push({ kind: 'listBanks' });
          return w.__MM_NAV_BANKS__;
        },
        async openBank(bankId: string, value: string) {
          w.__MM_NAV_CALLS__.push({ kind: 'openBank', bankId, value });
          return { ok: true };
        },
        async listInstalledApps() {
          return w.__MM_NAV_APPS__;
        },
      };
    },
    { seed, now: NOW, apps: options.apps || [], banks: options.banks || [] },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(HOME_READY);
}

/** Зафиксированные вызовы порта нативного моста (через `PaymentOpener`). */
const navCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_NAV_CALLS__: NavCall[] }).__MM_NAV_CALLS__);

/** Переход к маршруту по имени (эмулирует нажатие кнопки, ведущей к экрану). */
async function gotoRoute(page: Page, name: string) {
  await page.evaluate((route) => {
    const app = (window as unknown as { mmApp: { navigate: (n: string) => unknown } }).mmApp;
    app.navigate(route);
  }, name);
}

/** Счета с настроенным способом оплаты трёх типов для КП-016. */
const PAY_SEED = {
  accounts: [
    { id: 'p-link', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, categoryId: null, paymentMethod: 'link', paymentValue: 'https://example.ru/pay/arenda' },
    { id: 'p-app', type: 'out', title: 'Подписка на сервис', amountMinor: 120000, planDay: 8, dueDay: 12, categoryId: null, paymentMethod: 'app', paymentValue: 'com.example.wallet' },
    { id: 'p-bank', type: 'out', title: 'Кредит', amountMinor: 2500000, planDay: 15, dueDay: 20, categoryId: null, paymentMethod: 'bank', paymentValue: '4111 1111 1111 1111' },
  ],
};

/** Системный список приложений (лист PICK, Q001). */
const SYSTEM_APPS = [
  { id: 'com.example.wallet', label: 'Кошелёк' },
  { id: 'com.example.pay', label: 'Платёжный сервис' },
  { id: 'com.example.bank', label: 'Мобильный банк' },
];

/** Справочник банков (лист CHOOSE, ADR-008): Сбер установлен, ВТБ — нет. */
const BANK_DIRECTORY = [
  { id: 'sberbank', name: 'Сбер', installed: true },
  { id: 'vtb', name: 'ВТБ', installed: false },
];

/** Категории и связанные счета для КП-024 (S5). */
const CAT_SEED = {
  categories: [
    { id: 'c-home', name: 'Дом', createdAt: 0, updatedAt: 0 },
    { id: 'c-work', name: 'Работа', createdAt: 1, updatedAt: 1 },
  ],
  accounts: [
    { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, categoryId: 'c-home' },
  ],
};

test('ЗД-029: композиция создаёт PaymentOpener, CategoryService и нативный мост в контексте', async ({ page }) => {
  await openAppWithNavigation(page, { accounts: [] });

  const info = await page.evaluate(() => {
    const app = (window as unknown as {
      mmApp: { services: Record<string, unknown>; context: Record<string, unknown> };
    }).mmApp;
    const opener = app.context.paymentOpener as { open?: unknown; listInstalledApps?: unknown };
    const category = app.context.category as Record<string, unknown>;
    const nav = app.context.navigation as Record<string, unknown>;
    return {
      openerOpen: typeof opener?.open === 'function',
      openerList: typeof opener?.listInstalledApps === 'function',
      serviceOpenerOpen: typeof (app.services.paymentOpener as { open?: unknown })?.open === 'function',
      categoryListWithCounts: typeof category?.listWithCounts === 'function',
      categoryRename: typeof category?.rename === 'function',
      categoryRemove: typeof category?.remove === 'function',
      navOpenUrl: typeof nav?.openUrl === 'function',
      navLaunchApp: typeof nav?.launchApp === 'function',
      navListBanks: typeof nav?.listBanks === 'function',
      navOpenBank: typeof nav?.openBank === 'function',
      navListApps: typeof nav?.listInstalledApps === 'function',
    };
  });

  expect(info.openerOpen).toBe(true);
  expect(info.openerList).toBe(true);
  expect(info.serviceOpenerOpen).toBe(true);
  expect(info.categoryListWithCounts).toBe(true);
  expect(info.categoryRename).toBe(true);
  expect(info.categoryRemove).toBe(true);
  expect(info.navOpenUrl).toBe(true);
  expect(info.navLaunchApp).toBe(true);
  expect(info.navListBanks).toBe(true);
  expect(info.navOpenBank).toBe(true);
  expect(info.navListApps).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('ЗД-029: index.html подключает стили ИН-006 (categories.css)', async ({ page }) => {
  await openAppWithNavigation(page, { accounts: [] });

  const loaded = await page.evaluate(() =>
    [...document.styleSheets].some((sheet) => (sheet.href || '').endsWith('/styles/categories.css')),
  );
  expect(loaded).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('КП-016/КП-019/КП-022: кнопка-стрелка открывает способ по типу через нативный мост', async ({ page }) => {
  await openAppWithNavigation(page, PAY_SEED, { apps: SYSTEM_APPS, banks: BANK_DIRECTORY });

  await card(page, 'p-link').locator('.mm-payjump').click();
  await card(page, 'p-app').locator('.mm-payjump').click();
  await card(page, 'p-bank').locator('.mm-payjump').click();

  // link → браузер, app → приложение (через порт); bank → CHOOSE из справочника (listBanks),
  // без внешнего перехода (DEF-01).
  expect(await navCalls(page)).toEqual([
    { kind: 'openUrl', value: 'https://example.ru/pay/arenda' },
    { kind: 'launchApp', value: 'com.example.wallet' },
    { kind: 'listBanks' },
  ]);
  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#mm-bank-title')).toHaveText('Выберите банк');

  await sheet.locator('[data-bank-pick="sberbank"]').click();

  // Выбор банка → явный переход по пакету (`openBank(bankId, value)`, ADR-008).
  expect(await navCalls(page)).toEqual([
    { kind: 'openUrl', value: 'https://example.ru/pay/arenda' },
    { kind: 'launchApp', value: 'com.example.wallet' },
    { kind: 'listBanks' },
    { kind: 'openBank', bankId: 'sberbank', value: '4111 1111 1111 1111' },
  ]);
  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

// --- ДФ-002/ДФ-003: стрелка «перейти к оплате» на карточке S1 — реальная композиция ---
//
// Регрессия: прокси, который возвращает `registerPlugin`, ведёт себя как «thenable» —
// любое свойство (включая `then`) отдаёт обёртку метода плагина. Возвращая такой прокси
// из async-функции, мы получаем вечный `pending`: промис ассимилирует прокси и вызывает
// `proxy.then(resolve, reject)`, но обёртка `then` колбэки не вызывает. Тогда
// `PaymentOpener.open` не завершается, и нажатие стрелки на карточке не даёт ни перехода,
// ни тоста (ДФ-002/003). Модуль `src/native/external-navigation.ts` (`importBridge` →
// `wrapBridge`) оборачивает прокси обычным объектом. Проверяем на реальной композиции
// (без подмены `__MM_NAVIGATION__`), что вызов порта *завершается*, а нажатие стрелки
// доходит до видимого результата.

/** Счета со способами «Ссылка» и «Банк» для проверки нажатия стрелки. */
const ARROW_SEED = {
  accounts: [
    { id: 'p-link', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, categoryId: null, paymentMethod: 'link', paymentValue: 'https://example.ru/pay/arenda' },
    { id: 'p-bank', type: 'out', title: 'Кредит', amountMinor: 2500000, planDay: 15, dueDay: 20, categoryId: null, paymentMethod: 'bank', paymentValue: '4111 1111 1111 1111' },
  ],
};

test('ДФ-002/ДФ-003: нажатие стрелки на карточке завершается рабочим механизмом (порт навигации не зависает)', async ({ page }) => {
  await openHome(page, ARROW_SEED);

  // Порт навигации реальной композиции (без подмены): вызов должен завершиться, а не зависнуть.
  const settled = await page.evaluate(async () => {
    const app = (window as unknown as {
      mmApp: { services: { navigation: { openUrl: (u: string) => Promise<unknown> } } };
    }).mmApp;
    let state = 'pending';
    app.services.navigation.openUrl('https://example.ru/pay/arenda').then(
      (value) => { state = `resolved:${JSON.stringify(value)}`; },
      (error) => { state = `rejected:${String((error as Error)?.message || error)}`; },
    );
    await new Promise((resolve) => setTimeout(resolve, 800));
    return state;
  });
  expect(settled).not.toBe('pending');
  expect(settled.startsWith('resolved:')).toBe(true);

  // «Ссылка»: обработчик доходит до результата. На web нативного плагина нет, поэтому
  // мост отдаёт `denied` → тост об ошибке перехода (главное — клик не «молчит»).
  await card(page, 'p-link').locator('.mm-payjump').click();
  await expect(page.locator('.b4-toast .b4-alert__title')).toHaveText('Не удалось открыть способ оплаты');

  // «Банк»: открывается собственный лист CHOOSE. На web справочник недоступен → пустое
  // состояние листа (лист виден, не зависает).
  await card(page, 'p-bank').locator('.mm-payjump').click();
  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#mm-bank-title')).toHaveText('Выберите банк');
  await expect(sheet.locator('[data-bank-empty] .mm-empty__title')).toHaveText('Список банков недоступен');
  expect(pageErrors).toEqual([]);
});

test('КП-020: режим «Приложение» открывает лист PICK из системного списка (композиция)', async ({ page }) => {
  await openAppWithNavigation(page, { accounts: [] }, { apps: SYSTEM_APPS });

  await openCreate(page);
  // У дохода блок «Способ оплаты» скрыт — переключаем тип на «Исходящий». [ТР-012, КП-013]
  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await page.locator('#view-create .mm-pay-seg label:has(input[value="app"])').click();
  await page.locator('#view-create [data-pick-app]').click();

  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet.locator('#mm-pick-title')).toHaveText('Выберите приложение');
  await expect(sheet.locator('[data-app-list] .mm-applist__item'))
    .toHaveText(['Кошелёк', 'Платёжный сервис', 'Мобильный банк']);

  await sheet.locator('[data-app-pick="com.example.wallet"]').click();

  // Выбор обновляет поле формы; идентификатор уйдёт в `paymentValue` при сохранении.
  await expect(page.locator('#view-create [data-app-display] [data-app-name]')).toHaveText('Кошелёк');
  await expect(page.locator('#view-create input[name="paymentValueApp"]')).toHaveValue('com.example.wallet');
  expect(pageErrors).toEqual([]);
});

test('КП-024: маршрут S5 открывается роутером; переименование обновляет имя категории и связанных счетов', async ({ page }) => {
  await openAppWithNavigation(page, CAT_SEED);

  await gotoRoute(page, 'categories');
  await page.waitForSelector('#view-categories [data-cat-list]:not([hidden])');

  await expect(page).toHaveURL(/#\/categories$/);
  await expect(page.locator('.mm-cat-row')).toHaveCount(2);
  await expect(page.locator('.mm-cat-row[data-cat="c-home"] [data-cat-count]')).toHaveText('1 счёт');

  await page.locator('.mm-cat-row[data-cat="c-home"] [data-cat-rename]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog.locator('#mm-rename-name')).toHaveValue('Дом');
  await dialog.locator('#mm-rename-name').fill('Жильё');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();

  await expect(page.locator('.mm-cat-row[data-cat="c-home"] .mm-cat-row__name')).toHaveText('Жильё');
  await expect(page.locator('.b4-toast--success .b4-alert__title')).toHaveText('Категория переименована');

  // Связанный счёт показывает новое имя категории на S1 (тот же CategoryService).
  await gotoRoute(page, 'home');
  await page.waitForSelector(HOME_READY);
  await expect(page.locator('.mm-card[data-id="a1"] .mm-card__tags .mm-chip')).toHaveText('Жильё');
  expect(pageErrors).toEqual([]);
});

test('КП-028: навигация S1–S5, заголовки дней и тосты защищены e2e', async ({ page }) => {
  await openAppWithNavigation(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'in', title: 'Оплата клиента', amountMinor: 8000000, planDay: 12, dueDay: 12 },
    ],
  });

  // Заголовки дней над группами карточек.
  await expect(page.locator('[data-block="list"] .mm-day-heading')).toHaveText(['5 ноября', '12 ноября']);

  // S1 → S2 → S4 → S1.
  await openCreate(page);
  await page.locator('#view-create input[name="title"]').fill('Интернет');
  await page.locator('#view-create input[name="amount"]').fill('1200');
  await page.locator('#view-create input[name="planDay"]').fill('8');
  await page.locator('#view-create input[name="dueDay"]').fill('12');
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await systemBack(page);
  await page.waitForSelector(HOME_READY);

  // S1 → S5 → S1 (кнопка «назад» экрана категорий).
  await gotoRoute(page, 'categories');
  await page.waitForSelector('#view-categories');
  await page.locator('#view-categories [data-back]').click();
  await expect(page.locator('#view-home')).toBeVisible();

  // Тост подтверждения счёта (ранее показанный тост сохранения ещё виден — выбираем по тексту).
  await card(page, 'a1').locator('.mm-confirm').click();
  await page.locator('dialog.mm-confirm-dialog[open] [data-confirm-ok]').click();
  await expect(page.locator('.b4-toast--success', { hasText: 'Оплачено' })).toBeVisible();
  expect(pageErrors).toEqual([]);
});
