/**
 * Сквозная проверка позиции тостов — ЗД-017, КП-011 (docs/tree.yaml).
 *
 * Покрывает три сценария КП-011:
 *   1) тост в приложении появляется СВЕРХУ экрана (реальный браузер);
 *   2) правило `.b4-toast-region` в рантайм-копии приложения задаёт позиционирование
 *      сверху (`top`), а не снизу (`bottom`);
 *   3) общий источник дизайн-системы `Brand/Design/start/components.css` не изменён
 *      в рамках ИН-003 (решение владельца, customer/decisions/ИН-003-zd017-ds-scope.md).
 *      Источник — контурный артефакт вне standalone-репозитория, поэтому в CI
 *      (checkout без контура) проверка 3 корректно пропускается (test.skip), а не падает.
 *
 * Проверка 1 выполняется в реальном браузере (Playwright/Chromium): приложение
 * `src/ui/` загружается по HTTP, реальный `ds.js` создаёт тост по реальному действию
 * (подтверждение счёта через диалог D2 — ИН-004), CSS берётся из рантайм-копии
 * `src/ui/ds/components.css`.
 * Проверки 2 и 3 — статическое чтение файлов (только чтение, файлы не изменяются).
 *
 * Запуск (из каталога projects/money-mind):
 *   npm run build && npx playwright test tests/ui/toast.e2e.spec.ts
 */
import { test, expect, type Page } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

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
const DS_RUNTIME = path.join(PROJECT_ROOT, 'src', 'ui', 'ds', 'components.css');
const DS_SOURCE = path.resolve(PROJECT_ROOT, '..', '..', 'Brand', 'Design', 'start', 'components.css');

/** Извлекает тело CSS-правила по селектору (первое совпадение). */
function cssRule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`CSS-правило не найдено: ${selector}`);
  return match[1];
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

/** Статический сервер: раздаёт файлы проекта. */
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
    const body = fs.readFileSync(filePath);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    res.end(body);
  });
}

let server: http.Server;
let baseURL: string;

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

const NOW = '2026-11-15T12:00:00'; // период 2026-11

/** Открывает главный экран S1 с заданными счетами и ждёт итогового состояния списка. */
async function openHome(page: Page, seed: unknown = {}) {
  await page.addInitScript(
    ({ seed, now }) => {
      (window as unknown as { __MM_SEED__: unknown }).__MM_SEED__ = seed;
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
    },
    { seed, now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-block="list"]:not([hidden])');
}

// --- Сценарий 1: тост в приложении появляется сверху -------------------------

test('КП-011: тост в приложении отображается сверху экрана', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });

  // Реальное действие пользователя: подтверждение счёта открывает D2, а тост
  // вызывается по нажатию «Подтвердить» (диалог с фактической суммой — ИН-004/ЗД-008).
  await page.locator('.mm-card[data-id="a1"] .mm-confirm').click();
  await page.locator('dialog.mm-confirm-dialog[open] [data-confirm-ok]').click();
  const toast = page.locator('.b4-toast');
  await expect(toast).toBeVisible();

  const region = page.locator('.b4-toast-region');
  const box = await region.boundingBox();
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  expect(box, 'область тостов должна быть отрисована').not.toBeNull();
  // Вся область тостов — в верхней половине экрана (снизу был бы противоположный результат).
  expect(box!.y).toBeLessThan(viewportHeight / 2);
  expect(box!.y + box!.height).toBeLessThan(viewportHeight / 2);

  const style = await region.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { position: cs.position, top: parseFloat(cs.top), right: parseFloat(cs.right) };
  });
  expect(style.position).toBe('fixed');
  expect(style.top).toBeCloseTo(24, 0); // -- 24px сверху (правило рантайм-копии)
  expect(style.right).toBeCloseTo(24, 0); // правое выравнивание сохранено
});

// --- Сценарий 2: правило рантайм-копии задаёт позиционирование сверху ---------

test('КП-011: правило .b4-toast-region в рантайм-копии задаёт позиционирование сверху', () => {
  const css = fs.readFileSync(DS_RUNTIME, 'utf8');
  const rule = cssRule(css, '.b4-toast-region');

  // Позиция сверху, снизу не задана.
  expect(rule).toMatch(/top:\s*24px/);
  expect(rule).not.toMatch(/bottom\s*:/);

  // Прочие свойства не изменены: правое выравнивание и фиксированное позиционирование.
  expect(rule).toMatch(/position:\s*fixed/);
  expect(rule).toMatch(/right:\s*24px/);

  // Анимация появления не изменена.
  expect(css).toMatch(/@keyframes b4-toast-in/);
});

// --- Сценарий 3: общий источник дизайн-системы не изменён --------------------

test('КП-011: общий источник дизайн-системы не изменён в рамках ИН-003', () => {
  // Общий источник ДС `Brand/Design/start/components.css` — контурный артефакт:
  // он лежит ВНЕ standalone-репозитория money-mind (два уровня выше корня проекта).
  // В CI-checkout его нет (в отличие от контура), поэтому проверка неприменима и
  // корректно пропускается с явным пояснением, а не падает. Там, где источник
  // доступен (контур), смысл проверки сохраняется полностью.
  test.skip(
    !fs.existsSync(DS_SOURCE),
    `общий источник дизайн-системы недоступен в этом окружении (контурная проверка): ${DS_SOURCE}`,
  );

  const css = fs.readFileSync(DS_SOURCE, 'utf8');
  const rule = cssRule(css, '.b4-toast-region');

  // В общем источнике сохранено исходное положение снизу; правка ИН-003 его не затронула.
  expect(rule).toMatch(/bottom:\s*24px/);
  expect(rule).not.toMatch(/top\s*:/);
  // Правое выравнивание в источнике тоже исходное.
  expect(rule).toMatch(/right:\s*24px/);
});
