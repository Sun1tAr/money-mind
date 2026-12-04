/**
 * Сквозная проверка пути S1 «Главный» — ЗД-008 (ИН-004) с регрессией ИН-001/ИН-003
 * и проверкой ИН-006 ЗД-028 (открытие способа оплаты по типу, системный chooser банка,
 * кнопка «Категории»), ИН-002 ЗД-008 (подсветка карточек по датам и `--p`, палочка в цвет
 * обводки, серая карточка после подтверждения, подсветка целевой карточки при переходе из
 * уведомления, кнопка-шестерёнка, `cancelForAccount` после подтверждения через диалог D2).
 *
 * Покрывает КП-007 (фильтр счетов по категории) и КП-012 (переход к способу оплаты
 * вместо прежней гиперссылки) из docs/tree.yaml, чип категории на карточке, а также
 * регрессию выпущенного главного экрана: порядок и группировка по дням, состояния
 * (пусто/все подтверждены/ошибка), брендинг, скрытие подтверждённых и подтверждение
 * через диалог D2. ИН-002 ЗД-008: КП-003/КП-005 (прекращение напоминаний после
 * подтверждения через D2; открытие способа оплаты их не отменяет), КП-010 (переход из
 * уведомления — подсветка целевой карточки), КП-011…КП-013 (цвет по датам), КП-019
 * (соответствие дизайн-системе: кнопка-шестерёнка `#i-settings`).
 *
 * ИН-006 (ЗД-028): КП-016…КП-019 (кнопка-стрелка открывает способ по типу через
 * `PaymentOpener.open`), КП-022/КП-023 (режим «Банк» — собственный лист CHOOSE из встроенного
 * справочника: установленные банки активны; пустой справочник и «Моего банка нет в списке» →
 * копирование реквизита; нет обработчика → тост на S1), краевое «способ не настроен»
 * (тост и переход к форме) и кнопка «Категории» → S5.
 *
 * Проверка выполняется в реальном браузере (Playwright/Chromium): приложение
 * `src/ui/` загружается по HTTP, разметка и обработчики работают без подмены DOM.
 * Сервисы (`MonthViewService`, `ConfirmationService`) — реальные модули
 * `src/services/*.ts`; статический сервер отдаёт их, снимая типы через
 * `node:module.stripTypeScriptTypes`.
 *
 * Хранилище подставляется через контракт репозиториев (api/contracts.md §4):
 * `window.__MM_SEED__` наполняет браузерное in-memory хранилище; список категорий
 * (`CategoryService`) подставляется в контекст экрана (`window.mmApp.context.categories`)
 * — его создаёт композиция приложения на шаге ЗД-010. Момент времени фиксируется
 * `window.__MM_NOW__` (период 2026-11).
 *
 * `PaymentOpener` (ЗД-022) подставляется моком на границе порта (F-02) в
 * `window.mmApp.context.paymentOpener`: `open(method, value, options?)` фиксирует вызовы и
 * возвращает заданный результат (для режима «Банк» — `choose` со списком банков). Нативный мост
 * в браузере не работает, поэтому внешние переходы (браузер/приложение/банк) подтверждаются
 * вызовом порта, а не запуском ОС; фактический запуск ОС — инструктированная ручная проверка
 * на устройстве. Реквизит листа CHOOSE копируется в буфер через точку `window.__MM_CLIPBOARD__`.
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
const READY = '[data-block="list"]:not([hidden]), [data-block="empty"]:not([hidden]), '
  + '[data-block="all-done"]:not([hidden]), [data-block="error"]:not([hidden])';

interface OpenOptions {
  categories?: Array<{ id: string; name: string }>;
}

/** Открывает главный экран; при `categories` подставляет CategoryService и перемонтирует S1. */
async function openHome(page: Page, seed: unknown = {}, options: OpenOptions = {}) {
  await page.addInitScript(
    ({ seed, now }) => {
      (window as unknown as { __MM_SEED__: unknown }).__MM_SEED__ = seed;
      (window as unknown as { __MM_NOW__: string }).__MM_NOW__ = now;
    },
    { seed, now: NOW },
  );
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(READY);

  if (options.categories) {
    await page.evaluate((categories) => {
      const w = window as unknown as { mmApp: { context: Record<string, unknown>; show: (n: string) => void } };
      w.mmApp.context.categories = { list: async () => categories };
      w.mmApp.show('home');
    }, options.categories);
    await page.waitForSelector(READY);
  }
}

const cardIds = (page: Page) =>
  page.locator('.mm-card').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.id));
const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);
const CATEGORIES = [
  { id: 'c-home', name: 'Дом' },
  { id: 'c-work', name: 'Работа' },
  { id: 'c-vacation', name: 'Отпуск' },
];
const FILTER_SEED = {
  accounts: [
    { id: 'a-home', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, categoryId: 'c-home', paymentMethod: 'link' },
    { id: 'a-work', type: 'out', title: 'Подписка на сервис', amountMinor: 120000, planDay: 8, dueDay: 12, categoryId: 'c-work', paymentMethod: 'app' },
    { id: 'a-none', type: 'in', title: 'Возврат от поставщика', amountMinor: 100000, planDay: 3, dueDay: 3, categoryId: null, paymentMethod: null },
  ],
};

// --- ИН-006 (ЗД-028): способ оплаты по типу, системный chooser банка, кнопка «Категории» ---

/** Счета с настроенным способом оплаты трёх типов. [КП-016…КП-019] */
const PAY_SEED = {
  accounts: [
    { id: 'p-link', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, categoryId: null, paymentMethod: 'link', paymentValue: 'https://example.ru/pay/arenda' },
    { id: 'p-app', type: 'out', title: 'Подписка на сервис', amountMinor: 120000, planDay: 8, dueDay: 12, categoryId: null, paymentMethod: 'app', paymentValue: 'com.example.wallet' },
    { id: 'p-bank', type: 'out', title: 'Кредит', amountMinor: 2500000, planDay: 15, dueDay: 20, categoryId: null, paymentMethod: 'bank', paymentValue: '4111 1111 1111 1111' },
  ],
};

interface OpenerConfig {
  /** Ответ `PaymentOpener.open` по умолчанию (если нет `results`). */
  result?: unknown;
  /** Ответ `PaymentOpener.open` по методу; перекрывает `result`. */
  results?: Record<string, unknown>;
  /** Режим «Банк» без `bankId` (первый вызов) — обычно `choose` со списком банков. */
  bankChoose?: unknown;
  /** Режим «Банк» с `bankId` (после выбора банка) — результат внешнего перехода. */
  bankOpen?: unknown;
}

/** Вставленный в контекст мок `PaymentOpener` (с записью вызовов и буфера обмена). */
interface OpenerHarnessWindow {
  __MM_OPEN_CALLS__: Array<{ method: string; value: string; bankId?: string }>;
  __MM_CLIP__: string[];
  __MM_CLIPBOARD__: (text: string) => void;
  __MM_OPENER__: OpenerConfig;
  mmApp: { context: { paymentOpener?: unknown }; show: (n: string) => void };
}

/**
 * Вставляет мок `PaymentOpener` в контекст приложения и перемонтирует S1 (F-02):
 * `open(method, value, options?)` фиксирует вызовы в `window.__MM_OPEN_CALLS__` (включая
 * `bankId` выбранного банка) и возвращает заданный результат. Буфер обмена подменяется точкой
 * `window.__MM_CLIPBOARD__` (реквизит листа CHOOSE).
 */
async function openHomeWithOpener(page: Page, seed: unknown, config: OpenerConfig = {}) {
  await openHome(page, seed);
  await page.evaluate((cfg: OpenerConfig) => {
    const w = window as unknown as OpenerHarnessWindow;
    w.__MM_OPEN_CALLS__ = [];
    w.__MM_CLIP__ = [];
    w.__MM_CLIPBOARD__ = (text: string) => {
      w.__MM_CLIP__.push(text);
    };
    w.__MM_OPENER__ = cfg;
    w.mmApp.context.paymentOpener = {
      async open(method: string, value: string, options?: { bankId?: string }) {
        const record: { method: string; value: string; bankId?: string } = { method, value };
        if (options && options.bankId) record.bankId = options.bankId;
        w.__MM_OPEN_CALLS__.push(record);
        const cfg = w.__MM_OPENER__;
        // Режим «Банк»: без `bankId` — `choose` (список банков), с `bankId` — внешний переход.
        if (method === 'bank') {
          const bankResult = options && options.bankId ? cfg.bankOpen : cfg.bankChoose;
          if (bankResult !== undefined) return bankResult;
        }
        const results = cfg.results || {};
        return results[method] ?? cfg.result ?? { ok: true };
      },
    };
    w.mmApp.show('home');
  }, config);
  await page.waitForSelector(READY);
}

/** Зафиксированные вызовы `PaymentOpener.open`. */
const openCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as {
    __MM_OPEN_CALLS__: Array<{ method: string; value: string; bankId?: string }>;
  }).__MM_OPEN_CALLS__);

/** Зафиксированные копирования в буфер (лист CHOOSE). */
const clipCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_CLIP__: string[] }).__MM_CLIP__);

// --- КП-007: фильтр счетов по категории ---------------------------------------

test('КП-007: панель фильтра скрыта по умолчанию и открывается по действию', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  const panel = page.locator('[data-category-filter]');
  await expect(panel).toBeHidden();
  await expect(page.locator('[data-filter-toggle]')).toHaveAttribute('aria-expanded', 'false');

  await page.locator('[data-filter-toggle]').click();
  await expect(panel).toBeVisible();
  await expect(page.locator('[data-filter-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.locator('[data-filter-chips] .mm-chip')).toHaveText(['Все', 'Дом', 'Работа', 'Отпуск', 'Без категории']);
});

test('КП-007: выбор категории «Дом» показывает только её счета', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  await page.locator('[data-filter-toggle]').click();
  await page.locator('[data-filter-chips] .mm-chip', { hasText: 'Дом' }).click();

  expect(await cardIds(page)).toEqual(['a-home']);
  await expect(page.locator('[data-filter-toggle] [data-filter-toggle-text]')).toHaveText('Категория: Дом');
  await expect(page.locator('[data-filter-chips] .mm-chip', { hasText: 'Дом' })).toHaveAttribute('aria-pressed', 'true');
});

test('КП-007: фильтр без результата — пустое состояние и «Показать все счета»', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  await page.locator('[data-filter-toggle]').click();
  await page.locator('[data-filter-chips] .mm-chip', { hasText: 'Отпуск' }).click();

  await expect(page.locator('[data-filter-empty]')).toBeVisible();
  await expect(page.locator('[data-filter-empty] .mm-empty__title')).toHaveText('Нет счетов с этой категорией');
  await expect(page.locator('.mm-card')).toHaveCount(0);

  await page.locator('[data-filter-reset]').click();
  await expect(page.locator('[data-filter-empty]')).toBeHidden();
  expect(await cardIds(page)).toEqual(['a-none', 'a-home', 'a-work']);
});

test('КП-007: «Без категории» показывает счёт без назначенной категории', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  await page.locator('[data-filter-toggle]').click();
  await page.locator('[data-filter-chips] .mm-chip', { hasText: 'Без категории' }).click();

  expect(await cardIds(page)).toEqual(['a-none']);
});

// --- КП-012: переход к способу оплаты вместо прежней гиперссылки --------------

test('КП-012: прежней гиперссылки «где оплачивать» нет, кнопка-стрелка ведёт к способу оплаты', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  // Отдельной ссылки на карточках больше нет.
  await expect(page.locator('.mm-link')).toHaveCount(0);

  // Расход с режимом «ссылка» — кнопка-стрелка с aria-label.
  const home = card(page, 'a-home');
  await expect(home.locator('.mm-payjump')).toBeVisible();
  await expect(home.locator('.mm-payjump')).toHaveAttribute('aria-label', /ссылка/);

  // Расход с режимом «приложение» — кнопка-стрелка.
  await expect(card(page, 'a-work').locator('.mm-payjump')).toHaveAttribute('aria-label', /приложение/);

  // Доход — кнопки способа оплаты нет (ТР-012, НК-007).
  await expect(card(page, 'a-none').locator('.mm-payjump')).toHaveCount(0);
});

test('КП-012: у расхода без заданного способа оплаты кнопки-стрелки нет', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Без способа', amountMinor: 100000, planDay: 5, dueDay: 10, categoryId: null, paymentMethod: null },
    ],
  });

  await expect(card(page, 'a1').locator('.mm-payjump')).toHaveCount(0);
});

// --- ИН-006 ЗД-028: открытие способа оплаты по типу (КП-016…КП-019) -----------

test('КП-016: кнопка-стрелка вызывает PaymentOpener.open по типу счёта', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED);

  await card(page, 'p-link').locator('.mm-payjump').click();
  await card(page, 'p-app').locator('.mm-payjump').click();
  await card(page, 'p-bank').locator('.mm-payjump').click();

  // Действие однозначно определяется типом способа: link/app/bank и реквизит счёта.
  expect(await openCalls(page)).toEqual([
    { method: 'link', value: 'https://example.ru/pay/arenda' },
    { method: 'app', value: 'com.example.wallet' },
    { method: 'bank', value: '4111 1111 1111 1111' },
  ]);
});

test('КП-017: способ «Ссылка» открывается в браузере (openUrl по URL счёта)', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, { results: { link: { ok: true } } });

  await card(page, 'p-link').locator('.mm-payjump').click();

  expect(await openCalls(page)).toEqual([
    { method: 'link', value: 'https://example.ru/pay/arenda' },
  ]);
  // Успешный внешний переход не показывает тостов и не уводит с S1.
  await expect(page.locator('.b4-toast')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page).not.toHaveURL(/#\/edit\//);
});

test('КП-018: способ «Приложение» запускает приложение (launchApp по идентификатору)', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, { results: { app: { ok: true } } });

  await card(page, 'p-app').locator('.mm-payjump').click();

  expect(await openCalls(page)).toEqual([
    { method: 'app', value: 'com.example.wallet' },
  ]);
});

/** Справочник банков для листа CHOOSE: смешанные installed (сортировка «установленные первыми»). */
const BANK_OPTIONS = [
  { id: 'sberbank', name: 'Сбер', installed: true },
  { id: 'vtb', name: 'ВТБ', installed: false },
  { id: 'tbank', name: 'Т-Банк', installed: true },
];

test('КП-019/КП-023: способ «Банк» открывает собственный лист CHOOSE из справочника', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, {
    bankChoose: { ok: false, reason: 'choose', options: BANK_OPTIONS },
  });

  await card(page, 'p-bank').locator('.mm-payjump').click();

  // Внешнего перехода нет: `open('bank', value)` вернул список для CHOOSE (ADR-008, DEF-01).
  expect(await openCalls(page)).toEqual([{ method: 'bank', value: '4111 1111 1111 1111' }]);
  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#mm-bank-title')).toHaveText('Выберите банк');
  // Сортировка «установленные первыми»: неустановленный ВТБ уходит вниз.
  await expect(sheet.locator('[data-bank-list] .mm-applist__item')).toHaveText([
    'Сбер',
    'Т-Банк',
    'ВТБ Приложение не установлено',
  ]);
  // Установленные активны, неустановленный — неактивен с видимой подсказкой (КП-023).
  await expect(sheet.locator('[data-bank-pick="sberbank"]')).toBeEnabled();
  await expect(sheet.locator('[data-bank-pick="vtb"]')).toBeDisabled();
  await expect(sheet.locator('[data-bank-pick="vtb"] .mm-applist__hint'))
    .toHaveText('Приложение не установлено');
  expect(pageErrors).toEqual([]);
});

test('КП-022: выбор установленного банка выполняет внешний переход по пакету (bankId)', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, {
    bankChoose: { ok: false, reason: 'choose', options: BANK_OPTIONS },
  });

  await card(page, 'p-bank').locator('.mm-payjump').click();
  await page.locator('dialog.mm-sheet[open] [data-bank-pick="sberbank"]').click();

  // Второй вызов — явный переход по идентификатору банка; лист закрыт, тоста нет.
  expect(await openCalls(page)).toEqual([
    { method: 'bank', value: '4111 1111 1111 1111' },
    { method: 'bank', value: '4111 1111 1111 1111', bankId: 'sberbank' },
  ]);
  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(page.locator('.b4-toast')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('КП-023: пустой/нечитаемый справочник → пустое состояние и копирование реквизита', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, {
    results: { bank: { ok: false, reason: 'choose', options: [] } },
  });

  await card(page, 'p-bank').locator('.mm-payjump').click();

  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-bank-empty] .mm-empty__title')).toHaveText('Список банков недоступен');
  await expect(sheet.locator('[data-bank-list]')).toBeHidden();

  await sheet.locator('[data-bank-copy]').click();

  // Реквизит в буфере, внешнего перехода нет.
  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(page.locator('.b4-toast--success .b4-alert__title')).toHaveText('Реквизит скопирован');
  expect(await clipCalls(page)).toEqual(['4111 1111 1111 1111']);
  expect(await openCalls(page)).toEqual([{ method: 'bank', value: '4111 1111 1111 1111' }]);
  expect(pageErrors).toEqual([]);
});

test('КП-023: «Моего банка нет в списке» копирует реквизит без внешнего перехода', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, {
    bankChoose: { ok: false, reason: 'choose', options: BANK_OPTIONS },
  });

  await card(page, 'p-bank').locator('.mm-payjump').click();
  await page.locator('dialog.mm-sheet[open] [data-bank-missing]').click();

  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(page.locator('.b4-toast--success .b4-alert__title')).toHaveText('Реквизит скопирован');
  expect(await clipCalls(page)).toEqual(['4111 1111 1111 1111']);
  expect(await openCalls(page)).toEqual([{ method: 'bank', value: '4111 1111 1111 1111' }]);
  expect(pageErrors).toEqual([]);
});

test('КП-022/TM-N10: нет обработчика после выбора банка → тост на S1, приложение не падает', async ({ page }) => {
  await openHomeWithOpener(page, PAY_SEED, {
    bankChoose: { ok: false, reason: 'choose', options: BANK_OPTIONS },
    bankOpen: { ok: false, reason: 'no-handler' },
  });

  await card(page, 'p-bank').locator('.mm-payjump').click();
  await page.locator('dialog.mm-sheet[open] [data-bank-pick="sberbank"]').click();

  // Реквизит уже в буфере нативным слоем: тост предлагает вставить его в приложении банка.
  await expect(page.locator('.b4-toast--error .b4-alert__title'))
    .toHaveText('Нет приложения, обрабатывающего переход');
  await expect(page.locator('.b4-toast--error .b4-alert__text'))
    .toHaveText('Реквизит скопирован — вставьте его в приложении банка.');
  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(page.locator('#view-home')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('способ не настроен: тост «Способ оплаты не настроен» и переход к форме счёта', async ({ page }) => {
  await openHomeWithOpener(page, {
    accounts: [
      { id: 'p-empty', type: 'out', title: 'Интернет', amountMinor: 60000, planDay: 5, dueDay: 10, categoryId: null, paymentMethod: 'bank', paymentValue: '' },
    ],
  }, { results: { bank: { ok: false, reason: 'not-configured' } } });

  await card(page, 'p-empty').locator('.mm-payjump').click();

  await expect(page.locator('.b4-toast--warning .b4-alert__title')).toHaveText('Способ оплаты не настроен');
  await expect(page).toHaveURL(/#\/edit\/p-empty$/);
});

test('кнопка «Категории» на S1 ведёт к управлению категориями (S5)', async ({ page }) => {
  await openHome(page, PAY_SEED);

  const button = page.locator('#view-home [data-go="categories"]');
  await expect(button).toHaveAttribute('aria-label', 'Управление категориями');

  // Роут S5 регистрирует композиция (ЗД-029); здесь проверяем сам переход с S1.
  await page.evaluate(() => {
    const w = window as unknown as { __MM_NAV__: string[]; mmApp: { navigate: (n: string) => unknown } };
    w.__MM_NAV__ = [];
    w.mmApp.navigate = (name: string) => { w.__MM_NAV__.push(name); return w.mmApp; };
  });
  await button.click();

  expect(await page.evaluate(() => (window as unknown as { __MM_NAV__: string[] }).__MM_NAV__))
    .toEqual(['categories']);
});

// --- ИН-002 (ЗД-008): кнопка-шестерёнка открывает окно настроек S2 --------------

test('КП-019: кнопка-шестерёнка S1 — компонент ДС и открывает настройки S2', async ({ page }) => {
  await openHome(page, { accounts: [] });

  const gear = page.locator('#view-home [data-settings]');
  await expect(gear).toHaveAttribute('aria-label', 'Настройки');
  await expect(gear).toHaveAttribute('data-tooltip', 'Настройки');
  await expect(gear.locator('use')).toHaveAttribute('href', '#i-settings');
  // Прежняя кнопка «О приложении» на S1 убрана: «Информация о приложении» перенесена в S2.
  await expect(page.locator('#view-home [data-about]')).toHaveCount(0);

  // Шестерёнка открывает S2 (маршрут регистрирует ЗД-010; здесь проверяется сам переход).
  await page.evaluate(() => {
    const w = window as unknown as { __MM_NAV__: string[]; mmApp: { navigate: (n: string) => unknown } };
    w.__MM_NAV__ = [];
    w.mmApp.navigate = (name: string) => { w.__MM_NAV__.push(name); return w.mmApp; };
  });
  await gear.click();

  expect(await page.evaluate(() => (window as unknown as { __MM_NAV__: string[] }).__MM_NAV__))
    .toEqual(['settings']);
  expect(pageErrors).toEqual([]);
});

// --- ИН-002 (ЗД-008): цвет карточек по датам, --p и подтверждение ----------------
//
// NOW = 2026-11-15 (период 2026-11). Даты подобраны вокруг «сегодня»:
//   c-out-before/c-in-before — до планируемой; c-at-plan — p=0; c-window — p=0.5;
//   c-past — p=1 (после крайней).

const COLOR_SEED = {
  accounts: [
    { id: 'c-out-before', type: 'out', title: 'До плана расход', amountMinor: 100000, planDay: 20, dueDay: 25 },
    { id: 'c-in-before', type: 'in', title: 'До плана доход', amountMinor: 100000, planDay: 21, dueDay: 26 },
    { id: 'c-at-plan', type: 'out', title: 'Планируемая сегодня', amountMinor: 100000, planDay: 15, dueDay: 20 },
    { id: 'c-window', type: 'out', title: 'В окне', amountMinor: 100000, planDay: 10, dueDay: 20 },
    { id: 'c-past', type: 'out', title: 'После крайней', amountMinor: 100000, planDay: 1, dueDay: 5 },
  ],
};

/** Разрешает токен ДС (`var(--name)`) в фактический цвет через пробный элемент. */
const resolveToken = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);

/**
 * Каналы цвета `[r, g, b]` (0…255) из строки браузера. Приводит `rgb(…)` и `color(srgb …)`
 * к общему виду: `color-mix` сериализуется как `color(srgb …)`, обычные токены — как `rgb(…)`.
 */
function channels(value: string): number[] {
  const rgb = value.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) return rgb[1].split(',').slice(0, 3).map((part) => Math.round(Number(part)));
  const srgb = value.match(/^color\(srgb\s+([^)]+)\)$/);
  if (srgb) return srgb[1].trim().split(/\s+/).slice(0, 3).map((part) => Math.round(Number(part) * 255));
  throw new Error(`неизвестный формат цвета: ${value}`);
}

test('КП-011: до планируемой даты — прежняя заливка типа, палочка = цвету обводки', async ({ page }) => {
  await openHome(page, COLOR_SEED);

  const out = card(page, 'c-out-before');
  await expect(out).toHaveClass(/mm-card--out/);
  await expect(out).not.toHaveClass(/mm-card--due/);

  const income = card(page, 'c-in-before');
  await expect(income).toHaveClass(/mm-card--in/);
  await expect(income).not.toHaveClass(/mm-card--due/);

  // Палочка (`::before`) того же цвета, что обводка — у обеих карточек.
  for (const id of ['c-out-before', 'c-in-before']) {
    const styles = await card(page, id).evaluate((el) => ({
      border: getComputedStyle(el).borderTopColor,
      before: getComputedStyle(el, '::before').backgroundColor,
    }));
    expect(styles.border).toBe(styles.before);
  }
});

test('КП-012: между датами цвет линейно меняется по --p, палочка = обводке', async ({ page }) => {
  await openHome(page, COLOR_SEED);

  const read = (id: string) => card(page, id).evaluate((el) => ({
    p: el.style.getPropertyValue('--p'),
    due: el.classList.contains('mm-card--due'),
    border: getComputedStyle(el).borderTopColor,
    before: getComputedStyle(el, '::before').backgroundColor,
    bg: getComputedStyle(el).backgroundColor,
  }));

  const start = await read('c-at-plan'); // p = 0
  const mid = await read('c-window');    // p = 0.5
  const end = await read('c-past');      // p = 1

  expect(Number(start.p)).toBeCloseTo(0, 3);
  expect(Number(mid.p)).toBeCloseTo(0.5, 3);
  expect(Number(end.p)).toBeCloseTo(1, 3);

  // Палочка совпадает с обводкой на всём диапазоне.
  for (const s of [start, mid, end]) expect(s.border).toBe(s.before);

  // Линейный переход: заливки на p=0, 0.5, 1 различаются.
  expect(start.bg).not.toBe(mid.bg);
  expect(mid.bg).not.toBe(end.bg);
  expect(start.bg).not.toBe(end.bg);

  // Крайняя/после крайней (p=1): обводка и палочка — красная (--red-500).
  // Формат может отличаться (`rgb(...)` у токена и `color(srgb ...)` у color-mix) — сравниваем каналы.
  expect(channels(end.border)).toEqual(channels(await resolveToken(page, '--red-500')));
});

test('КП-013: после крайней даты цвет остаётся красным, подтверждение делает карточку серой', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'c-due', type: 'out', title: 'В окне', amountMinor: 100000, planDay: 10, dueDay: 20 },
      { id: 'c-done', type: 'out', title: 'Уже подтверждён', amountMinor: 100000, planDay: 10, dueDay: 20 },
    ],
    confirmations: [{ accountId: 'c-done', period: '2026-11' }],
  });

  // Показываем подтверждённые, чтобы сравнить серую заливку.
  await page.locator('[data-block="list"] [data-toggle-done]').click();
  const before = await card(page, 'c-due').evaluate((el) => getComputedStyle(el).backgroundColor);

  await card(page, 'c-due').locator('.mm-confirm').click();
  await page.locator('dialog.mm-confirm-dialog[open] [data-confirm-ok]').click();
  await expect(card(page, 'c-due')).toHaveAttribute('data-done', '1');

  const after = await card(page, 'c-due').evaluate((el) => getComputedStyle(el).backgroundColor);
  const reference = await card(page, 'c-done').evaluate((el) => getComputedStyle(el).backgroundColor);

  // Подтверждённая карточка серая (та же заливка, что у прежде подтверждённой), не красная.
  expect(after).not.toBe(before);
  expect(after).toBe(reference);
  expect(after).toBe(await resolveToken(page, '--surface-2'));
  expect(pageErrors).toEqual([]);
});

// --- ИН-002 (ЗД-008): подсветка целевой карточки при переходе из уведомления ----

test('КП-010: переход из уведомления подсвечивает целевую карточку нейтральным контуром', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 20, dueDay: 25 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 20, dueDay: 25 },
    ],
  });

  // Открытие уведомления ведёт на S1 с целевым счётом (без отдельного подтверждения).
  await page.evaluate(() => {
    const w = window as unknown as { mmApp: { show: (name: string, params: object) => void } };
    w.mmApp.show('home', { targetAccountId: 'a2' });
  });
  await page.waitForSelector(READY);

  await expect(card(page, 'a2')).toHaveClass(/mm-card--highlight/);
  await expect(card(page, 'a1')).not.toHaveClass(/mm-card--highlight/);

  // Контур нейтральный (--text), а не --interactive (цвет входящих): не читается как тип счёта.
  const outline = await card(page, 'a2').evaluate((el) => getComputedStyle(el).outlineColor);
  expect(outline).toBe(await resolveToken(page, '--text'));
  expect(outline).not.toBe(await resolveToken(page, '--interactive'));
  expect(pageErrors).toEqual([]);
});

test('КП-010/TM-E1: неизвестный targetAccountId не подсвечивает ни одну карточку', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 20, dueDay: 25 },
    ],
  });

  await page.evaluate(() => {
    const w = window as unknown as { mmApp: { show: (name: string, params: object) => void } };
    w.mmApp.show('home', { targetAccountId: 'ghost' });
  });
  await page.waitForSelector(READY);

  await expect(page.locator('.mm-card--highlight')).toHaveCount(0);
});

// --- ИН-002 (ЗД-008): подтверждение через D2 прекращает напоминания -------------

/** Счета с настроенным способом оплаты и без него. [КП-003/КП-005] */
const SCHED_SEED = {
  accounts: [
    { id: 's-pay', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12, categoryId: null, paymentMethod: 'link', paymentValue: 'https://example.ru/pay/internet' },
    { id: 's-plain', type: 'out', title: 'Аренда', amountMinor: 100000, planDay: 5, dueDay: 10, categoryId: null },
  ],
};

/** Вставляет мок `NotificationScheduler` в контекст и перемонтирует S1 (фиксирует отмены). */
async function openHomeWithScheduler(page: Page, seed: unknown) {
  await openHomeWithOpener(page, seed, { results: { link: { ok: true } } });
  await page.evaluate(() => {
    const w = window as unknown as {
      __MM_CANCEL__: Array<{ id: string; period: string }>;
      mmApp: { context: Record<string, unknown>; show: (n: string) => void };
    };
    w.__MM_CANCEL__ = [];
    w.mmApp.context.scheduler = {
      cancelForAccount: async (id: string, period: string) => {
        w.__MM_CANCEL__.push({ id, period });
      },
    };
    w.mmApp.show('home');
  });
  await page.waitForSelector(READY);
}

/** Зафиксированные вызовы `NotificationScheduler.cancelForAccount`. */
const cancelCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as {
    __MM_CANCEL__: Array<{ id: string; period: string }>;
  }).__MM_CANCEL__);

test('КП-003/КП-005: подтверждение через D2 вызывает cancelForAccount; способ оплаты — нет', async ({ page }) => {
  await openHomeWithScheduler(page, SCHED_SEED);

  // Открытие способа оплаты — не подтверждение: напоминания счёта не отменяются [КП-003].
  await card(page, 's-pay').locator('.mm-payjump').click();
  expect(await cancelCalls(page)).toEqual([]);

  // Подтверждение через существующий диалог D2 (с фактической суммой) прекращает напоминания.
  await card(page, 's-plain').locator('.mm-confirm').click();
  const dialog = page.locator('dialog.mm-confirm-dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-confirm-amount]')).toHaveValue('1000');
  await dialog.locator('[data-confirm-ok]').click();

  expect(await cancelCalls(page)).toEqual([{ id: 's-plain', period: '2026-11' }]);
  await expect(card(page, 's-plain')).toHaveAttribute('data-done', '1');
  expect(pageErrors).toEqual([]);
});

test('КП-005: подтверждение входящего счёта также вызывает cancelForAccount', async ({ page }) => {
  await openHomeWithScheduler(page, {
    accounts: [
      { id: 's-in', type: 'in', title: 'Зарплата', amountMinor: 9000000, planDay: 5, dueDay: 10 },
    ],
  });

  await card(page, 's-in').locator('.mm-confirm').click();
  await page.locator('dialog.mm-confirm-dialog[open] [data-confirm-ok]').click();

  expect(await cancelCalls(page)).toEqual([{ id: 's-in', period: '2026-11' }]);
  expect(pageErrors).toEqual([]);
});

// --- Чип категории на карточке (НК-003, РШ-002) -------------------------------

test('чип категории: у счёта с категорией показано её название, у счёта без категории — нет', async ({ page }) => {
  await openHome(page, FILTER_SEED, { categories: CATEGORIES });

  await expect(card(page, 'a-home').locator('.mm-card__tags .mm-chip')).toHaveText('Дом');
  await expect(card(page, 'a-work').locator('.mm-card__tags .mm-chip')).toHaveText('Работа');
  await expect(card(page, 'a-none').locator('.mm-card__tags')).toHaveCount(0);
});

// --- Регрессия ИН-001/ИН-003: порядок, группировка и состояния ----------------

test('регрессия: карточки показаны по возрастанию планируемой даты', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-late', type: 'out', title: 'Поздний', amountMinor: 100000, planDay: 20, dueDay: 25 },
      { id: 'a-early', type: 'out', title: 'Ранний', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-mid', type: 'in', title: 'Средний', amountMinor: 100000, planDay: 12, dueDay: 12 },
    ],
  });

  expect(await cardIds(page)).toEqual(['a-early', 'a-mid', 'a-late']);
  await expect(page.locator('.mm-month__title')).toHaveText('Счета за ноябрь');
});

test('регрессия: сумма со знаком и данные счёта на карточке', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10, paymentMethod: 'link' },
      { id: 'a2', type: 'in', title: 'Оплата от клиента', amountMinor: 8000000, planDay: 3, dueDay: 3 },
    ],
  });

  await expect(card(page, 'a1').locator('.mm-card__title')).toHaveText('Аренда офиса');
  await expect(card(page, 'a1').locator('.mm-amount')).toHaveText('\u2212 45 000 ₽');
  await expect(card(page, 'a2').locator('.mm-amount')).toHaveText('+ 80 000 ₽');
  await expect(card(page, 'a1').locator('.mm-confirm')).toBeVisible();
});

test('регрессия: над каждой группой карточек одного дня — заголовок с датой дня', async ({ page }) => {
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
  await expect(page.locator('.mm-day[data-day="2026-11-03"] .mm-card')).toHaveCount(2);
});

test('регрессия: в одном дне доход показан выше расхода', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'pay-out', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
      { id: 'pay-in', type: 'in', title: 'Оплата за консультацию', amountMinor: 8000000, planDay: 5, dueDay: 5 },
    ],
  });

  const ids = await page.locator('.mm-day .mm-card').evaluateAll(
    (els) => els.map((el) => (el as HTMLElement).dataset.id),
  );
  expect(ids).toEqual(['pay-in', 'pay-out']);
});

test('регрессия: подтверждённые скрыты по умолчанию, кнопка показывает и скрывает их', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a-done', type: 'out', title: 'Оплачен', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a-open', type: 'out', title: 'Не оплачен', amountMinor: 100000, planDay: 8, dueDay: 12 },
    ],
    confirmations: [{ accountId: 'a-done', period: '2026-11' }],
  });

  await expect(card(page, 'a-done')).toBeHidden();
  const toggle = page.locator('[data-block="list"] [data-toggle-done]');
  await toggle.click();
  await expect(card(page, 'a-done')).toBeVisible();
  await expect(page.locator('[data-done-count]')).toHaveText('Показано подтверждённых: 1');
  await toggle.click();
  await expect(card(page, 'a-done')).toBeHidden();
});

test('регрессия: подтверждение через диалог D2 переводит счёт в «оплачено»', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 100000, planDay: 5, dueDay: 10 },
      { id: 'a2', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });

  await card(page, 'a1').locator('.mm-confirm').click();
  const dialog = page.locator('dialog.mm-confirm-dialog[open]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-confirm-ok]').click();
  await expect(card(page, 'a1')).toHaveAttribute('data-done', '1');
});

test('регрессия: верхняя панель главного экрана S1 подписана «Money Mind»', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });

  await expect(page.locator('#view-home .app-bar__title')).toHaveText('Money Mind');
});

test('регрессия: состояние «пусто» — счетов нет', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await expect(page.locator('[data-block="empty"]')).toBeVisible();
  await expect(page.locator('[data-block="empty"] .mm-empty__title')).toHaveText('Счетов пока нет');
});

test('регрессия: состояние «все подтверждены» — экран и кнопка показа', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Единственный', amountMinor: 100000, planDay: 5, dueDay: 10 }],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });

  await expect(page.locator('[data-block="all-done"]')).toBeVisible();
  await expect(page.locator('[data-block="all-done"] .mm-empty__title')).toHaveText('Все счета подтверждены');
});

test('регрессия: состояние «ошибка» — алерт и кнопка «Повторить»', async ({ page }) => {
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

test('регрессия: экран S1 загружается без ошибок в консоли браузера', async ({ page }) => {
  await openHome(page, {
    accounts: [{ id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 }],
  });

  await expect(page.locator('[data-block="list"]')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('регрессия вёрстки: плашка месяца, карточки и кнопка показа разнесены по вертикали', async ({ page }) => {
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

  expect(gaps.monthToCards).toBeGreaterThanOrEqual(8);
  expect(gaps.cardsToToggle).toBeGreaterThanOrEqual(8);
});
