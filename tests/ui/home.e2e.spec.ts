/**
 * Сквозная проверка пути S1 «Главный» — ЗД-006.
 *
 * Покрывает КП-001…КП-009 (docs/tree.yaml). Проверка выполняется в реальном браузере
 * (Playwright/Chromium): приложение `src/ui/` загружается по HTTP, разметка и обработчики
 * работают без подмены DOM. Сервисы (`MonthViewService`, `ConfirmationService`) — реальные
 * модули `src/services/*.ts`; статический сервер отдаёт их, снимая типы через
 * `node:module.stripTypeScriptTypes`.
 *
 * Хранилище подставляется через контракт `AccountRepository`/`ConfirmationRepository`
 * (api/contracts.md §4): `window.__MM_SEED__` наполняет браузерное in-memory хранилище;
 * для состояния «Ошибка» подставляется отказывающий репозиторий через
 * `window.__MM_REPOSITORIES__`. Момент времени фиксируется `window.__MM_NOW__`
 * (период 2026-11), чтобы сценарии были детерминированными.
 *
 * Запуск (из каталога projects/money-mind):
 *   npx playwright test tests/ui/home.e2e.spec.ts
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
  // Приложение офлайн: любые внешние запросы (кроме статики проекта) прерываем,
  // чтобы проверка не зависела от сети и не зависала на внешних ресурсах.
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

const cardIds = (page: Page) =>
  page.locator('.mm-card').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));
const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);

// --- КП-001: счета текущего месяца, порядок от старой к новой -----------------

test('КП-001: карточки показаны по возрастанию планируемой даты', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-late', type: 'out', title: 'Поздний', amountMinor: 100000, planDay: 20, dueDay: 25 },
      { id: 'a-early', type: 'out', title: 'Ранний', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-mid', type: 'in', title: 'Средний', amountMinor: 100000, planDay: 12, dueDay: 12 },
    ],
  });

  expect(await cardIds(page)).toEqual(['a-early', 'a-mid', 'a-late']);
  // Плашка списка — текущий месяц периода [T-03]. Месяц в верхней панели заменён
  // заголовком «Money Mind» (КП-012), отдельной метки месяца там больше нет.
  await expect(page.locator('.mm-month__title')).toHaveText('Счета за ноябрь');
});

// --- КП-002: карточка показывает данные счёта и кнопку подтверждения ----------

test('КП-002: карточка показывает наименование, сумму со знаком, ссылку и круглую кнопку', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, link: 'https://example.ru/pay/arenda' },
    ],
  });

  const first = card(page, 'a1');
  await expect(first.locator('.mm-card__title')).toHaveText('Аренда офиса');
  await expect(first.locator('.mm-amount')).toHaveText('\u2212 45 000 ₽');
  await expect(first.locator('.mm-link')).toBeVisible();
  await expect(first.locator('.mm-link')).toHaveAttribute('href', 'https://example.ru/pay/arenda');
  await expect(first.locator('.mm-confirm')).toBeVisible();
});

// --- КП-003: карточка без гиперссылки ----------------------------------------

test('КП-003: счёт без ссылки — элемент ссылки не показан, остальные данные на месте', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Интернет и связь', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  const first = card(page, 'a1');
  await expect(first.locator('.mm-link')).toHaveCount(0);
  await expect(first.locator('.mm-card__title')).toHaveText('Интернет и связь');
  await expect(first.locator('.mm-amount')).toHaveText('\u2212 1 200 ₽');
  await expect(first.locator('.mm-confirm')).toBeVisible();
});

// --- КП-004: подтверждение оплаты исходящего счёта ---------------------------

test('КП-004: подтверждение исходящего счёта переводит его в состояние «оплачено»', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  const first = card(page, 'a1');
  await expect(first).toHaveAttribute('data-done', '0');
  await first.locator('.mm-confirm').click();

  await expect(first).toHaveAttribute('data-done', '1');
  await expect(first.locator('.mm-done-badge')).toHaveText('Оплачено');
});

// --- КП-005: подтверждение получения входящего счёта -------------------------

test('КП-005: подтверждение входящего счёта переводит его в состояние «получено»', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'in', title: 'Оплата от клиента', amountMinor: 8000000, planDay: 3, dueDay: 3 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  const first = card(page, 'a1');
  await first.locator('.mm-confirm').click();

  await expect(first).toHaveAttribute('data-done', '1');
  await expect(first.locator('.mm-done-badge')).toHaveText('Получено');
});

// --- КП-006: цвет карточки по типу и состоянию -------------------------------

test('КП-006: входящий — синий, исходящий — оранжевый, подтверждённый — серый', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-in', type: 'in', title: 'Входящий', amountMinor: 100000, planDay: 3, dueDay: 3 },
      { id: 'a-out', type: 'out', title: 'Исходящий', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-done', type: 'in', title: 'Подтверждённый', amountMinor: 100000, planDay: 15, dueDay: 20 },
    ],
    confirmations: [{ accountId: 'a-done', period: '2026-11' }],
  });

  await expect(card(page, 'a-in')).toHaveClass(/mm-card--in/);
  await expect(card(page, 'a-out')).toHaveClass(/mm-card--out/);
  await expect(card(page, 'a-done')).toHaveAttribute('data-done', '1');
});

// --- КП-007: знак суммы зависит от типа счёта --------------------------------

test('КП-007: сумма входящего — со знаком «+», исходящего — со знаком «−»', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-in', type: 'in', title: 'Входящий', amountMinor: 8000000, planDay: 3, dueDay: 3 },
      { id: 'a-out', type: 'out', title: 'Исходящий', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });

  await expect(card(page, 'a-in').locator('.mm-amount')).toHaveText('+ 80 000 ₽');
  await expect(card(page, 'a-out').locator('.mm-amount')).toHaveText('\u2212 45 000 ₽');
});

// --- КП-008: подтверждённые скрыты по умолчанию ------------------------------

test('КП-008: подтверждённый счёт скрыт по умолчанию, неподтверждённый показан', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-done', type: 'out', title: 'Оплачен', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-open', type: 'out', title: 'Не оплачен', amountMinor: 100000, planDay: 8, dueDay: 12 },
    ],
    confirmations: [{ accountId: 'a-done', period: '2026-11' }],
  });

  await expect(card(page, 'a-done')).toBeHidden();
  await expect(card(page, 'a-open')).toBeVisible();
});

// --- КП-009: кнопка «отобразить подтверждённые» ------------------------------

test('КП-009: кнопка показывает скрытые подтверждённые и повторно их скрывает', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-done', type: 'out', title: 'Оплачен', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-open', type: 'out', title: 'Не оплачен', amountMinor: 100000, planDay: 8, dueDay: 12 },
    ],
    confirmations: [{ accountId: 'a-done', period: '2026-11' }],
  });

  const toggle = page.locator('[data-block="list"] [data-toggle-done]');
  await expect(card(page, 'a-done')).toBeHidden();

  await toggle.click();
  await expect(card(page, 'a-done')).toBeVisible();
  await expect(page.locator('[data-done-count]')).toHaveText('Показано подтверждённых: 1');
  await expect(toggle.locator('[data-toggle-text]')).toHaveText('Скрыть подтверждённые');

  await toggle.click();
  await expect(card(page, 'a-done')).toBeHidden();
});

// --- КП-010: заголовок дня над группой карточек одного дня -------------------

test('КП-010: над каждой группой карточек одного дня — заголовок с датой дня месяцем целым словом', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'd3-out', type: 'out', title: 'Расход 3', amountMinor: 100000, planDay: 3, dueDay: 5 },
      { id: 'd3-in', type: 'in', title: 'Доход 3', amountMinor: 100000, planDay: 3, dueDay: 3 },
      { id: 'd5-out', type: 'out', title: 'Расход 5', amountMinor: 100000, planDay: 5, dueDay: 8 },
      { id: 'd28-out', type: 'out', title: 'Расход 28', amountMinor: 100000, planDay: 28, dueDay: 28 },
    ],
  });

  const headings = page.locator('[data-block="list"] .mm-day-heading');
  await expect(headings).toHaveCount(3);
  await expect(headings).toHaveText(['3 ноября', '5 ноября', '28 ноября']);

  // Заголовок стоит над карточками своей группы; день 3 содержит обе свои карточки.
  await expect(page.locator('.mm-day[data-day="2026-11-03"] .mm-card')).toHaveCount(2);
  const geometry = await page.evaluate(() => {
    const day = document.querySelector('.mm-day[data-day="2026-11-03"]');
    if (!day) throw new Error('группа дня 3 ноября не найдена');
    const heading = day.querySelector('.mm-day-heading')!.getBoundingClientRect();
    const firstCard = day.querySelector('.mm-card')!.getBoundingClientRect();
    return { headingBottom: heading.bottom, firstCardTop: firstCard.top };
  });
  expect(geometry.headingBottom).toBeLessThanOrEqual(geometry.firstCardTop);
});

test('КП-010: заголовок дня скрыт, когда все его карточки скрыты, и появляется при показе подтверждённых', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'd3-done', type: 'out', title: 'Оплачено 3', amountMinor: 100000, planDay: 3, dueDay: 5 },
      { id: 'd5-open', type: 'out', title: 'Не оплачено 5', amountMinor: 100000, planDay: 8, dueDay: 12 },
    ],
    confirmations: [{ accountId: 'd3-done', period: '2026-11' }],
  });

  // День 3 подтверждён целиком и скрыт по умолчанию — заголовка дня нет.
  await expect(page.locator('.mm-day[data-day="2026-11-03"]')).toBeHidden();
  await expect(page.locator('.mm-day[data-day="2026-11-08"] .mm-day-heading')).toBeVisible();

  await page.locator('[data-block="list"] [data-toggle-done]').click();
  await expect(page.locator('.mm-day[data-day="2026-11-03"]')).toBeVisible();
  await expect(page.locator('.mm-day[data-day="2026-11-03"] .mm-day-heading')).toHaveText('3 ноября');
});

// --- КП-003: доход выше расхода в одном дне (в связке с заголовком дня) -------

test('КП-003: в одном дне доход показан выше расхода, заголовок дня — один на группу', async ({ page }) => {
  await openHome(page, {
    accounts: [
      // Расход создан первым — при сортировке только по дате он оказался бы выше.
      { id: 'pay-out', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
      { id: 'pay-in', type: 'in', title: 'Оплата за консультацию', amountMinor: 8000000, planDay: 5, dueDay: 5 },
    ],
  });

  await expect(page.locator('[data-block="list"] .mm-day')).toHaveCount(1);
  await expect(page.locator('[data-block="list"] .mm-day-heading')).toHaveText('5 ноября');

  const ids = await page.locator('.mm-day .mm-card').evaluateAll(
    (els) => els.map((el) => (el as HTMLElement).dataset.id),
  );
  expect(ids).toEqual(['pay-in', 'pay-out']);
});

// --- КП-012: заголовок верхней панели S1 — «Money Mind» ----------------------

test('КП-012: верхняя панель главного экрана S1 подписана «Money Mind»', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });

  await expect(page.locator('#view-home .app-bar__title')).toHaveText('Money Mind');
});

test('КП-012: прежний заголовок «Счета <месяц>» не отображается ни в одном состоянии списка', async ({ page }) => {
  // Состояние «список»: заголовок панели — ровно «Money Mind», без названия месяца.
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });
  await expect(page.locator('#view-home .app-bar__title')).toHaveText('Money Mind');
  await expect(page.locator('#view-home .app-bar')).not.toContainText('Счета');
  await expect(page.locator('#view-home .app-bar__title small')).toHaveCount(0);

  // Состояние «пусто»: панель сохраняет тот же заголовок.
  await openHome(page, { accounts: [] });
  await expect(page.locator('#view-home .app-bar__title')).toHaveText('Money Mind');
  await expect(page.locator('#view-home .app-bar')).not.toContainText('Счета');
});

// --- Состояния экрана S1 (UI-спецификация §4): пусто / все подтверждены / ошибка

test('состояние «пусто»: счетов нет — показано пустое состояние [T-11, T-12]', async ({ page }) => {
  await openHome(page, { accounts: [] });

  await expect(page.locator('[data-block="empty"]')).toBeVisible();
  await expect(page.locator('[data-block="empty"] .mm-empty__title')).toHaveText('Счетов пока нет');
});

test('состояние «все подтверждены»: показан экран и кнопка показа [T-18, T-19]', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Единственный', amountMinor: 100000, planDay: 5, dueDay: 10 }],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });

  await expect(page.locator('[data-block="all-done"]')).toBeVisible();
  await expect(page.locator('[data-block="all-done"] .mm-empty__title')).toHaveText('Все счета подтверждены');

  await page.locator('[data-block="all-done"] [data-toggle-done]').click();
  await expect(card(page, 'a1')).toBeVisible();
});

test('состояние «ошибка»: сбой хранилища — алерт и кнопка «Повторить» [T-15..T-17]', async ({ page }) => {
  await page.addInitScript(
    ({ now }) => {
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
      (window as unknown as { __MM_REPOSITORIES__: unknown }).__MM_REPOSITORIES__ = {
        accounts: {
          list: async () => { throw new Error('storage unavailable'); },
          get: async () => undefined,
          create: async () => { throw new Error('storage unavailable'); },
          update: async () => { throw new Error('storage unavailable'); },
          delete: async () => { throw new Error('storage unavailable'); },
        },
        confirmations: {
          listByPeriod: async () => [],
          isConfirmed: async () => false,
          confirm: async () => { throw new Error('storage unavailable'); },
          clearForAccount: async () => {},
        },
      };
    },
    { now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-block="error"]:not([hidden])');

  await expect(page.locator('[data-block="error"] .b4-alert__title')).toHaveText('Не удалось загрузить счета');
  await expect(page.locator('[data-block="error"] [data-retry]')).toBeVisible();
});

// --- Разметка: карточка без ошибок в консоли браузера ------------------------

test('экран S1 загружается без ошибок в консоли браузера', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });

  await expect(page.locator('[data-block="list"]')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

// --- Регрессия вёрстки: вертикальные промежутки состояния «список» -----------
// ДФ-001/ДФ-002 (H6): плашка месяца, карточки и кнопка показа подтверждённых
// не должны слипаться — между ними шаг токена --space-3. [T-03..T-10]

test('вёрстка S1: плашка месяца, карточки и кнопка показа разнесены по вертикали [ДФ-001, ДФ-002]', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'in', title: 'Оплата от клиента', amountMinor: 8000000, planDay: 12, dueDay: 12 },
    ],
  });

  const gaps = await page.evaluate(() => {
    const rect = (selector: string) => {
      const node = document.querySelector(selector);
      if (!node) throw new Error(`элемент не найден: ${selector}`);
      return node.getBoundingClientRect();
    };
    const month = rect('[data-block="list"] .mm-month');
    const cards = rect('[data-block="list"] .mm-cards');
    const toggle = rect('[data-block="list"] [data-toggle-done]');
    return { monthToCards: cards.top - month.bottom, cardsToToggle: toggle.top - cards.bottom };
  });

  // --space-3 = 12px; порог 8px ловит регрессию «прилипло», не завися от точного значения токена.
  expect(gaps.monthToCards).toBeGreaterThanOrEqual(8);
  expect(gaps.cardsToToggle).toBeGreaterThanOrEqual(8);
});
