/**
 * Сквозная проверка диалога D2 «Подтвердить счёт?» с фактической суммой — ЗД-008 (ИН-004).
 *
 * Покрывает КП-001 (диалог с предзаполненной суммой), КП-002 (сохранение изменённой
 * фактической суммы), КП-003 (подтверждение без изменения суммы) и КП-004 (перевод
 * счёта в «оплачено» и скрытие подтверждённого). Проверка выполняется в реальном
 * браузере (Playwright/Chromium): приложение `src/ui/` загружается по HTTP, разметка
 * и обработчики работают без подмены DOM. Сервисы (`MonthViewService`,
 * `ConfirmationService`) — реальные модули `src/services/*.ts`; статический сервер
 * отдаёт их, снимая типы через `node:module.stripTypeScriptTypes`.
 *
 * Хранилище подставляется через контракт репозиториев (api/contracts.md §4):
 * `window.__MM_SEED__` наполняет браузерное in-memory хранилище. Фактическую сумму,
 * переданную экраном в `ConfirmationService.confirm`, перехватывает обёртка над
 * сервисом (`window.__MM_CONFIRMED__`), чтобы проверить КП-002/КП-003. Момент времени
 * фиксируется `window.__MM_NOW__` (период 2026-11).
 *
 * Запуск (из каталога projects/money-mind):
 *   npx playwright test tests/ui/confirm-amount.e2e.spec.ts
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
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(baseURL) || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue();
    }
    return route.abort();
  });
});

const NOW = '2026-11-15T12:00:00'; // период 2026-11
const READY = '[data-block="list"]:not([hidden]), [data-block="empty"]:not([hidden]), '
  + '[data-block="all-done"]:not([hidden]), [data-block="error"]:not([hidden])';

/** Открывает главный экран, перехватывая фактическую сумму, переданную в confirm. */
async function openHome(page: Page, seed: unknown = {}) {
  await page.addInitScript(
    ({ seed, now }) => {
      (window as unknown as { __MM_SEED__: unknown }).__MM_SEED__ = seed;
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
    },
    { seed, now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(READY);
  // Обёртка над ConfirmationService: фиксирует фактическую сумму (копейки).
  await page.evaluate(() => {
    const w = window as unknown as {
      mmApp: {
        context: { confirmation: { confirm: (...args: unknown[]) => unknown } };
        show: (name: string) => void;
      };
      __MM_CONFIRMED__: Array<{ id: string; period: string; amount: number }>;
    };
    w.__MM_CONFIRMED__ = [];
    const real = w.mmApp.context.confirmation;
    w.mmApp.context.confirmation = {
      confirm: async (id: unknown, period: unknown, amount: unknown) => {
        w.__MM_CONFIRMED__.push({ id: String(id), period: String(period), amount: Number(amount) });
        return real.confirm(id, period, amount);
      },
    };
    w.mmApp.show('home');
  });
  await page.waitForSelector(READY);
}

const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);
const dialog = (page: Page) => page.locator('dialog.mm-confirm-dialog[open]');
const amountInput = (page: Page) => dialog(page).locator('[data-confirm-amount]');

// --- КП-001: диалог подтверждения с предзаполненной суммой --------------------

test('КП-001: кнопка подтверждения открывает диалог с полем суммы, предзаполненным плановой', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();

  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator('.b4-modal__title')).toHaveText('Подтвердить счёт?');
  await expect(dialog(page).locator('[data-confirm-card]')).toHaveText('Счёт «Аренда офиса»');
  await expect(amountInput(page)).toHaveValue('1000');
  await expect(dialog(page).locator('[data-confirm-ok]')).toHaveText('Подтвердить');
  expect(pageErrors).toEqual([]);
});

// --- КП-002: сохранение изменённой фактической суммы --------------------------

test('КП-002: введённая сумма 970 ₽ сохраняется как фактическая, счёт становится «оплачено»', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await amountInput(page).fill('970');
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(card(page, 'a1')).toHaveAttribute('data-done', '1');

  const confirmed = await page.evaluate(() => (window as unknown as {
    __MM_CONFIRMED__: Array<{ id: string; period: string; amount: number }>;
  }).__MM_CONFIRMED__);
  expect(confirmed).toEqual([{ id: 'a1', period: '2026-11', amount: 97000 }]);
});

// --- КП-003: подтверждение без изменения предзаполненной суммы ----------------

test('КП-003: подтверждение без изменения суммы сохраняет плановую сумму как фактическую', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(card(page, 'a1')).toHaveAttribute('data-done', '1');
  const confirmed = await page.evaluate(() => (window as unknown as {
    __MM_CONFIRMED__: Array<{ amount: number }>;
  }).__MM_CONFIRMED__);
  expect(confirmed[0].amount).toBe(100000);
});

// --- КП-004: подтверждение переводит счёт в «оплачено» и скрывает его ---------

test('КП-004: подтверждённый исходящий счёт помечен «Оплачено» и скрыт по умолчанию', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(card(page, 'a1')).toHaveAttribute('data-done', '1');
  await expect(card(page, 'a1').locator('.mm-done-badge')).toHaveText('Оплачено');
  // Подтверждённые скрыты по умолчанию [ТР-003, КП-004].
  await expect(card(page, 'a1')).toBeHidden();
});

// --- Входящий счёт: «Получено» ------------------------------------------------

test('подтверждение входящего счёта переводит его в «получено» через диалог', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'in', title: 'Оплата от клиента', amountMinor: 8000000, planDay: 3, dueDay: 3 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(card(page, 'a1')).toHaveAttribute('data-done', '1');
  await expect(card(page, 'a1').locator('.mm-done-badge')).toHaveText('Получено');
});

// --- Валидация поля суммы: пусто/отрицательно — ошибка, диалог не закрывается --

test('пустая сумма: поле подсвечено ошибкой, диалог остаётся открыт', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await amountInput(page).fill('');
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(dialog(page)).toBeVisible();
  await expect(amountInput(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog(page).locator('[data-confirm-field]')).toHaveClass(/is-error/);
  await expect(dialog(page).locator('[data-confirm-hint]')).toHaveText('Укажите сумму в рублях');
  await expect(card(page, 'a1')).toHaveAttribute('data-done', '0');
});

test('отрицательная сумма: поле подсвечено ошибкой, подтверждение не выполняется', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await amountInput(page).fill('-5');
  await dialog(page).locator('[data-confirm-ok]').click();

  await expect(dialog(page)).toBeVisible();
  await expect(amountInput(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(card(page, 'a1')).toHaveAttribute('data-done', '0');
  const confirmed = await page.evaluate(() => (window as unknown as {
    __MM_CONFIRMED__: unknown[];
  }).__MM_CONFIRMED__);
  expect(confirmed).toEqual([]);
});

// --- Отмена: диалог закрывается, счёт не меняется -----------------------------

test('отмена: диалог закрывается, счёт не подтверждается', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).locator('.b4-modal__foot [data-close]').click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(card(page, 'a1')).toHaveAttribute('data-done', '0');
  const confirmed = await page.evaluate(() => (window as unknown as {
    __MM_CONFIRMED__: unknown[];
  }).__MM_CONFIRMED__);
  expect(confirmed).toEqual([]);
});
