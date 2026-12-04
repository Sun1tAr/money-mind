/**
 * Сквозная проверка потока уведомлений в композиции приложения — ЗД-010 (ИН-002).
 *
 * Покрывает:
 * - КП-010: открытие уведомления ведёт на S1 и подсвечивает целевой счёт; переход не требует
 *   отдельного подтверждения; неизвестный `targetAccountId` не подсвечивает карточку (TM-E1);
 *   холодный старт приложения тапом (`consumeLaunchAction`) открывает S1 с подсветкой;
 * - КП-016: расписание собирается офлайн (`reschedule` на старте/возврате), сеть не используется;
 * - КП-018: срабатывания ставятся точным будильником (`allowWhileIdle`).
 *
 * Проверяется реальная композиция `src/ui/app.js`: приложение собирается `createApp`, подписка
 * `onAction` и холодный старт открывают S1 с подсветкой, шестерёнка ведёт на маршрут `settings`
 * (окно S2 поверх S1), сохранение настроек вызывает пересборку расписания. Адаптер платформы
 * (ЗД-005) подставляется точкой `window.__MM_NOTIFICATION_GATEWAY__`: фабрика поднимает
 * **реальный** `createNotificationGateway` над записывающим мостом (без нативного слоя), поэтому
 * проверяются и композиция, и поведение адаптера (`allowWhileIdle`, `extra.targetAccountId`).
 *
 * Запуск (из каталога projects/money-mind):
 *   npm run build && npx playwright test tests/ui/notifications-flow.e2e.spec.ts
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

/** Окно страницы с точками подстановки композиции (seed, адаптер уведомлений). */
interface FlowWindow extends Window {
  __MM_SEED__?: unknown;
  __MM_NOW__?: string;
  __MM_LAUNCH__?: string | null;
  __MM_BRIDGE__?: unknown;
  __MM_NOTIFICATION_GATEWAY__?: unknown;
  __MM_NOTIF__: { calls: unknown[][]; scheduled: unknown[]; actionListener: unknown };
}

/** Счета для подсветки: a1/a2 в будущем, n1 — для расписания (план 20, крайняя 25). */
const FLOW_SEED = {
  accounts: [
    { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 20, dueDay: 25 },
    { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 20, dueDay: 25 },
    { id: 'n1', type: 'out', title: 'Связь', amountMinor: 60000, planDay: 20, dueDay: 25 },
  ],
};

/**
 * Устанавливает seed/момент и подставляет фабрику адаптера уведомлений: реальный
 * `createNotificationGateway` (ЗД-005) над записывающим мостом. Вызовы моста фиксируются в
 * `window.__MM_NOTIF__` (calls/scheduled/actionListener), отложенное действие запуска — `__MM_LAUNCH__`.
 */
async function installRecordingGateway(page: Page, options: { launch?: string | null } = {}) {
  await page.addInitScript(
    ({ seed, now, launch }) => {
      const w = window as unknown as FlowWindow;
      w.__MM_SEED__ = seed;
      w.__MM_NOW__ = now;
      w.__MM_LAUNCH__ = launch ?? null;
      w.__MM_NOTIF__ = { calls: [], scheduled: [], actionListener: null };

      const bridge = {
        async checkPermissions() { return { display: 'granted' }; },
        async requestPermissions() { return { display: 'granted' }; },
        async createChannel(channel: { id: string }) {
          w.__MM_NOTIF__.calls.push(['createChannel', channel.id]);
        },
        async getPending() {
          w.__MM_NOTIF__.calls.push(['getPending']);
          return { notifications: [] };
        },
        async schedule({ notifications }: { notifications: unknown[] }) {
          w.__MM_NOTIF__.calls.push(['schedule', notifications.length]);
          w.__MM_NOTIF__.scheduled.push(...notifications);
        },
        async cancel({ notifications }: { notifications: unknown[] }) {
          w.__MM_NOTIF__.calls.push(['cancel', notifications.length]);
        },
        async addListener(event: string, listener: unknown) {
          if (event === 'localNotificationActionPerformed') {
            w.__MM_NOTIF__.actionListener = listener;
          }
          return { remove() {} };
        },
      };
      w.__MM_BRIDGE__ = bridge;

      // Точка подмены композиции: фабрика поднимает реальный адаптер над записывающим мостом.
      // Путь — переменной, чтобы статический анализ TS не резолвил его как модуль проекта.
      const gatewayModulePath = '/src/native/notification-gateway.ts';
      w.__MM_NOTIFICATION_GATEWAY__ = async () => {
        const mod = (await import(/* @vite-ignore */ gatewayModulePath)) as {
          createNotificationGateway: (load: () => Promise<unknown>) => Promise<unknown>;
        };
        return mod.createNotificationGateway(async () => w.__MM_BRIDGE__);
      };
    },
    { seed: FLOW_SEED, now: NOW, launch: options.launch ?? null },
  );
}

/** Простой фейковый адаптер: нужен только отложенный запуск `consumeLaunchAction`. */
async function installLaunchGateway(page: Page, launch: string) {
  await page.addInitScript(
    ({ seed, now, launch }) => {
      const w = window as unknown as FlowWindow;
      w.__MM_SEED__ = seed;
      w.__MM_NOW__ = now;
      w.__MM_NOTIFICATION_GATEWAY__ = {
        checkPermission: async () => 'granted',
        requestPermission: async () => 'granted',
        ensureChannel: async () => {},
        listPending: async () => [],
        schedule: async () => {},
        cancel: async () => {},
        onAction: () => () => {},
        consumeLaunchAction: async () => launch,
      };
    },
    { seed: FLOW_SEED, now: NOW, launch },
  );
}

async function openApp(page: Page) {
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(READY);
}

const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);

const notifCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_NOTIF__: { calls: unknown[][] } }).__MM_NOTIF__.calls);
const scheduledNotifications = (page: Page) =>
  page.evaluate(() => (window as unknown as {
    __MM_NOTIF__: { scheduled: Array<{ schedule: { allowWhileIdle?: boolean }; extra: Record<string, unknown>; body: string }> };
  }).__MM_NOTIF__.scheduled);
const pendingCount = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_NOTIF__: { calls: unknown[][] } })
    .__MM_NOTIF__.calls.filter((call) => call[0] === 'getPending').length);

/** Ждёт, пока композиция подпишется на действия адаптера (адаптер готов). */
async function waitForActionListener(page: Page) {
  await page.waitForFunction(
    () => Boolean((window as unknown as { __MM_NOTIF__?: { actionListener?: unknown } }).__MM_NOTIF__?.actionListener),
  );
}

// --- КП-010: открытие уведомления → S1 с подсветкой целевого счёта ---------------

test('КП-010: действие по уведомлению открывает S1 и подсвечивает целевой счёт', async ({ page }) => {
  await installRecordingGateway(page);
  await openApp(page);
  await waitForActionListener(page);

  // Тап по уведомлению об исходящем счёте «Интернет» (a2).
  await page.evaluate(() => {
    const w = window as unknown as { __MM_NOTIF__: { actionListener: (p: unknown) => void } };
    w.__MM_NOTIF__.actionListener({ notification: { extra: { targetAccountId: 'a2' } } });
  });

  await expect(card(page, 'a2')).toHaveClass(/mm-card--highlight/);
  await expect(card(page, 'a1')).not.toHaveClass(/mm-card--highlight/);
  // Открытие уведомления показывает список неоплаченных (S1), отдельного подтверждения нет.
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page.locator('[data-block="list"]')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('КП-010/TM-E1: неизвестный targetAccountId не подсвечивает ни одну карточку', async ({ page }) => {
  await installRecordingGateway(page);
  await openApp(page);
  await waitForActionListener(page);

  await page.evaluate(() => {
    const w = window as unknown as { __MM_NOTIF__: { actionListener: (p: unknown) => void } };
    w.__MM_NOTIF__.actionListener({ notification: { extra: { targetAccountId: 'ghost' } } });
  });

  await expect(card(page, 'a1')).not.toHaveClass(/mm-card--highlight/);
  await expect(page.locator('.mm-card--highlight')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('КП-010: холодный старт (consumeLaunchAction) открывает S1 с подсветкой целевого счёта', async ({ page }) => {
  await installLaunchGateway(page, 'a1');
  await openApp(page);

  await expect(card(page, 'a1')).toHaveClass(/mm-card--highlight/);
  await expect(card(page, 'a2')).not.toHaveClass(/mm-card--highlight/);
  expect(pageErrors).toEqual([]);
});

// --- Маршрут settings и композиция сервисов -------------------------------------

test('композиция: шестерёнка открывает маршрут settings (S2 поверх S1), закрытие возвращает на S1', async ({ page }) => {
  await installLaunchGateway(page, '');
  await openApp(page);

  // Сервисы уведомлений собраны композицией и доступны экранам.
  const wired = await page.evaluate(() => {
    const app = (window as unknown as {
      mmApp: { services: Record<string, { get?: unknown; save?: unknown; reschedule?: unknown } | undefined> };
    }).mmApp;
    return {
      settingsGet: typeof app.services.settings?.get === 'function',
      settingsSave: typeof app.services.settings?.save === 'function',
      schedulerReschedule: typeof app.services.scheduler?.reschedule === 'function',
    };
  });
  expect(wired).toEqual({ settingsGet: true, settingsSave: true, schedulerReschedule: true });

  await page.locator('#view-home [data-settings]').click();

  const dialog = page.locator('dialog.mm-settings[open]');
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#\/settings$/);
  // S1 остаётся позади модального окна (окно не «под» шестерёнкой).
  await expect(page.locator('#view-home')).toBeVisible();

  await dialog.locator('[data-close]').first().click();
  await expect(page.locator('dialog.mm-settings[open]')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
  expect(pageErrors).toEqual([]);
});

// --- КП-016/КП-018: офлайн-расписание, точный будильник, пересборка на старте/возврате ---

test('КП-016/КП-018: reschedule на старте ставит точные срабатывания офлайн; возврат пересобирает', async ({ page }) => {
  await installRecordingGateway(page);
  await openApp(page);

  // Старт: адаптер пересобирает расписание из локальных данных (сеть не используется).
  await expect.poll(() => pendingCount(page)).toBeGreaterThan(0);
  const calls = await notifCalls(page);
  expect(calls.some((call) => call[0] === 'createChannel')).toBe(true);
  expect(calls.some((call) => call[0] === 'schedule')).toBe(true);

  // Точность (КП-018): срабатывания ставятся точным будильником; целевой счёт — в extra.
  const scheduled = await scheduledNotifications(page);
  expect(scheduled.length).toBeGreaterThan(0);
  expect(scheduled.every((n) => n.schedule.allowWhileIdle === true)).toBe(true);
  expect(typeof scheduled[0].extra.targetAccountId).toBe('string');
  // Приватность по умолчанию (showAmount=false): сумма не попадает в шторочное представление.
  expect(scheduled[0].body).not.toContain('Сумма');

  // Возврат в приложение (WebView снова виден) — пересборка расписания.
  const before = await pendingCount(page);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => pendingCount(page)).toBeGreaterThan(before);
  expect(pageErrors).toEqual([]);
});

test('onSettingsChanged: сохранение настроек пересобирает расписание', async ({ page }) => {
  await installRecordingGateway(page);
  await openApp(page);
  await expect.poll(() => pendingCount(page)).toBeGreaterThan(0);

  await page.locator('#view-home [data-settings]').click();
  const dialog = page.locator('dialog.mm-settings[open]');
  await expect(dialog.locator('[data-settings-form]:not([hidden])')).toBeVisible();

  const before = await pendingCount(page);
  await dialog.locator('[data-settings-time]').fill('09:30');
  await dialog.locator('[data-save]').click();

  // Сохранение настроек инициирует пересборку расписания с новыми значениями (contracts §5).
  await expect.poll(() => pendingCount(page)).toBeGreaterThan(before);
  const settings = await page.evaluate(() =>
    (window as unknown as { mmApp: { services: { settings: { get: () => Promise<{ remindTime: string }> } } } })
      .mmApp.services.settings.get());
  expect(settings.remindTime).toBe('09:30');
  expect(pageErrors).toEqual([]);
});
