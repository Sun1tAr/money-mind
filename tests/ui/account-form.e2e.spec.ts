/**
 * Сквозная проверка пути S2/S3/S4/D1/D3 «Создание, правка, удаление счёта,
 * новая категория» — ЗД-007, ЗД-009.
 *
 * Покрывает КП-010 (создание счёта), КП-012 (редактирование), КП-013 ИН-001
 * (удаление) и КП-005, КП-006, КП-008, КП-009, КП-010, КП-011, КП-013, КП-014
 * ИН-004 (категория и D3, переключатель способа оплаты, скрытие у доходов).
 *
 * Проверка выполняется в реальном браузере (Playwright/Chromium): приложение
 * `src/ui/` загружается по HTTP, разметка, форма и обработчики работают без
 * подмены DOM. Сервисы (`AccountService`, `MonthViewService`, `CategoryService`) —
 * реальные модули `src/services/*.ts`; статический сервер отдаёт их, снимая типы
 * через `node:module.stripTypeScriptTypes`.
 *
 * Хранилище подставляется через контракт репозиториев: `window.__MM_SEED__`
 * наполняет браузерное in-memory хранилище. `CategoryService` собирается в
 * браузере из реального `LocalCategoryService` и in-memory репозитория категорий
 * и помещается в контекст приложения (`window.mmApp.context.category`) — до
 * композиции сервиса в `app.js` (ЗД-010). Момент времени фиксируется
 * `window.__MM_NOW__` (период 2026-11), чтобы сценарии были детерминированными.
 *
 * Запуск (из каталога projects/money-mind):
 *   npx playwright test tests/ui/account-form.e2e.spec.ts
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

/**
 * Открывает приложение с заданными счетами/подтверждениями и категориями.
 * Категории `cat1`, `cat2`, … создаются реальным `LocalCategoryService`.
 */
async function openHome(page: Page, seed: unknown = {}, categories: string[] = []) {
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

  // CategoryService — реальный модуль поверх in-memory репозитория категорий.
  await page.evaluate(async (names: string[]) => {
    const modulePath = '/src/services/category-service.ts';
    const { LocalCategoryService } = await import(modulePath);
    const list = names.map((name, index) => ({
      id: `cat${index + 1}`,
      name,
      createdAt: 0,
      updatedAt: 0,
    }));
    const repository = {
      async list() {
        return list.map((category) => ({ ...category }));
      },
      async create({ name }: { name: string }) {
        const category = {
          id: `cat${list.length + 1}`,
          name,
          createdAt: 0,
          updatedAt: 0,
        };
        list.push(category);
        return { ...category };
      },
    };
    const context = (window as unknown as { mmApp: { context: { category?: unknown } } }).mmApp.context;
    context.category = new LocalCategoryService(repository);
  }, categories);
}

/**
 * Вставляет мок `PaymentOpener` в контекст приложения (ЗД-027): `listInstalledApps`
 * возвращает заданный список приложений, пока `window.__MM_APP_EMPTY__` не выставлен
 * в `true` (пустое состояние PICK, Q001). Нативный мост в браузере не работает, поэтому
 * список подменяется на границе порта `PaymentOpener` (F-02), как и категории выше.
 */
async function injectPaymentOpener(page: Page, apps: { id: string; label: string }[]) {
  await page.evaluate((list: { id: string; label: string }[]) => {
    const w = window as unknown as {
      __MM_APP_LIST__: unknown;
      __MM_APP_EMPTY__: boolean;
      mmApp: { context: { paymentOpener?: unknown } };
    };
    w.__MM_APP_LIST__ = list;
    w.__MM_APP_EMPTY__ = false;
    w.mmApp.context.paymentOpener = {
      async listInstalledApps() {
        return w.__MM_APP_EMPTY__ ? [] : w.__MM_APP_LIST__;
      },
      async open() {
        return { ok: true };
      },
    };
  }, apps);
}

/** Переключает пустой ответ `listInstalledApps` (пустое состояние PICK, Q001). */
async function setAppListEmpty(page: Page, empty: boolean) {
  await page.evaluate((value: boolean) => {
    (window as unknown as { __MM_APP_EMPTY__: boolean }).__MM_APP_EMPTY__ = value;
  }, empty);
}

/** Приложения, «доступные системе», для мока `listInstalledApps`. */
const SYSTEM_APPS = [
  { id: 'com.example.wallet', label: 'Кошелёк' },
  { id: 'com.example.pay', label: 'Платёжный сервис' },
  { id: 'com.example.bank', label: 'Мобильный банк' },
];

const card = (page: Page, id: string) => page.locator(`.mm-card[data-id="${id}"]`);

/** Открывает форму создания (FAB «+») и ждёт экран S2. */
async function openCreate(page: Page) {
  await page.locator('[data-go="create"]:visible').first().click();
  await page.waitForSelector('#view-create');
}

/** Открывает форму правки тапом по карточке и ждёт экран S3. */
async function openEdit(page: Page, id: string) {
  await revealCard(page, id);
  await card(page, id).locator('.mm-card__main').click();
  await page.waitForSelector('#view-edit');
}

/** Показывает карточку, если она скрыта как подтверждённая (или список свёрнут в «все подтверждены»). */
async function revealCard(page: Page, id: string) {
  const target = card(page, id);
  if ((await target.count()) > 0 && (await target.first().isVisible())) return;
  const toggle = page.locator('[data-toggle-done]:visible').first();
  if ((await toggle.count()) > 0) await toggle.click();
}

/** Заполняет форму счёта в S2/S3. */
async function fillForm(
  page: Page,
  values: {
    title?: string;
    amount?: string;
    description?: string;
    planDay?: string;
    dueDay?: string;
    type?: 'in' | 'out';
    categoryId?: string;
    pay?: 'link' | 'app' | 'bank';
    payValue?: string;
  },
) {
  const view = page.locator('#view-create, #view-edit').first();
  if (values.type) {
    const labelText = values.type === 'in' ? 'Входящий' : 'Исходящий';
    await view.locator('.mm-segmented label', { hasText: labelText }).click();
  }
  if (values.title !== undefined) await view.locator('input[name="title"]').fill(values.title);
  if (values.amount !== undefined) await view.locator('input[name="amount"]').fill(values.amount);
  if (values.description !== undefined) await view.locator('textarea[name="description"]').fill(values.description);
  if (values.planDay !== undefined) await view.locator('input[name="planDay"]').fill(values.planDay);
  if (values.dueDay !== undefined) await view.locator('input[name="dueDay"]').fill(values.dueDay);
  if (values.categoryId !== undefined) await view.locator('select[name="categoryId"]').selectOption(values.categoryId);
  if (values.pay !== undefined) {
    await view.locator(`.mm-pay-seg label:has(input[value="${values.pay}"])`).click();
  }
  if (values.payValue !== undefined) {
    const method = values.pay ?? 'link';
    if (method === 'link') await view.locator('input[name="paymentValueLink"]').fill(values.payValue);
    if (method === 'bank') await view.locator('input[name="paymentValueBank"]').fill(values.payValue);
  }
}

/** id карточки, найденной по заголовку. */
async function cardIdByTitle(page: Page, title: string): Promise<string> {
  const created = page.locator('.mm-card', { hasText: title }).first();
  await expect(created).toBeVisible();
  const id = await created.getAttribute('data-id');
  if (!id) throw new Error(`У карточки «${title}» нет data-id`);
  return id;
}

// --- КП-009: доступны три режима способа оплаты ------------------------------

test('КП-009: переключатель способа оплаты содержит три режима', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  const segments = page.locator('#view-create .mm-pay-seg label');
  await expect(segments).toHaveCount(3);
  await expect(page.locator('#view-create .mm-pay-seg label:has(input[value="link"])')).toContainText('Ссылка');
  await expect(page.locator('#view-create .mm-pay-seg label:has(input[value="app"])')).toContainText('Приложение');
  await expect(page.locator('#view-create .mm-pay-seg label:has(input[value="bank"])')).toContainText('Банк');
});

// --- КП-010: у счёта один способ оплаты --------------------------------------

test('КП-010: активен ровно один режим — выбор «Банк» снимает «Ссылка»', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);
  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();

  await page.locator('#view-create .mm-pay-seg label:has(input[value="link"])').click();
  await expect(page.locator('#view-create [data-pay-input="link"]')).toBeVisible();

  await page.locator('#view-create .mm-pay-seg label:has(input[value="bank"])').click();
  await expect(page.locator('#view-create input[name="paymentMethod"][value="bank"]')).toBeChecked();
  await expect(page.locator('#view-create input[name="paymentMethod"][value="link"]')).not.toBeChecked();
  await expect(page.locator('#view-create [data-pay-input="bank"]')).toBeVisible();
  await expect(page.locator('#view-create [data-pay-input="link"]')).toBeHidden();
});

// --- КП-011: прежнее поле-гиперссылка убрано --------------------------------

test('КП-011: поля «Где оплачивать» (гиперссылки) в форме нет', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await expect(page.locator('#view-create input[name="link"]')).toHaveCount(0);
  await expect(page.locator('#view-create')).not.toContainText('Где оплачивать');
});

// --- КП-013 / КП-014: скрытие способа оплаты у доходов -----------------------

test('КП-013: у дохода блок способа оплаты не отображается, у расхода — виден', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  // Тип по умолчанию — доход: блок скрыт.
  await expect(page.locator('#view-create [data-pay-field]')).toBeHidden();

  // Расход: блок появляется.
  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await expect(page.locator('#view-create [data-pay-field]')).toBeVisible();

  // Возврат к доходу: снова скрыт.
  await page.locator('#view-create .mm-segmented label:has(input[value="in"])').click();
  await expect(page.locator('#view-create [data-pay-field]')).toBeHidden();
});

test('КП-014: в S3 у входящего счёта блок способа оплаты скрыт', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'in', title: 'Зарплата', amountMinor: 8000000, planDay: 5, dueDay: 5 },
    ],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });
  await openEdit(page, 'a1');

  await expect(page.locator('#view-edit input[name="type"][value="in"]')).toBeChecked();
  await expect(page.locator('#view-edit [data-pay-field]')).toBeHidden();

  // Смена типа на расход показывает блок.
  await page.locator('#view-edit .mm-segmented label:has(input[value="out"])').click();
  await expect(page.locator('#view-edit [data-pay-field]')).toBeVisible();
});

// --- КП-008: выбранный режим способа оплаты сохраняется ----------------------

test('КП-008: режим «Приложение» сохраняется и восстанавливается при переоткрытии', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await fillForm(page, {
    type: 'out',
    title: 'Подписка',
    amount: '990',
    planDay: '5',
    dueDay: '10',
    pay: 'app',
  });
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');

  const id = await cardIdByTitle(page, 'Подписка');
  await openEdit(page, id);
  await expect(page.locator('#view-edit input[name="paymentMethod"][value="app"]')).toBeChecked();
  await expect(page.locator('#view-edit [data-pay-input="app"]')).toBeVisible();
});

// --- КП-005: у счёта одна категория ------------------------------------------

test('КП-005: назначение категории перезаписывает прежнюю — у счёта одна категория', async ({ page }) => {
  await openHome(page, { accounts: [] }, ['Дом', 'Работа']);
  await openCreate(page);

  await expect(page.locator('#view-create select[name="categoryId"]')).toHaveCount(1);
  await expect(page.locator('#view-create select[name="categoryId"]')).not.toHaveAttribute('multiple', '');

  await fillForm(page, {
    type: 'out',
    title: 'Аренда офиса',
    amount: '45000',
    planDay: '5',
    dueDay: '10',
    categoryId: 'cat1',
  });
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');

  const id = await cardIdByTitle(page, 'Аренда офиса');
  await openEdit(page, id);
  await expect(page.locator('#view-edit select[name="categoryId"]')).toHaveValue('cat1');

  // Перезапись: «Работа» вместо «Дом» — счёт не принадлежит двум категориям.
  await page.locator('#view-edit select[name="categoryId"]').selectOption('cat2');
  await page.locator('#view-edit [type="submit"]').click();
  await page.waitForSelector('#view-home');
  await openEdit(page, id);
  await expect(page.locator('#view-edit select[name="categoryId"]')).toHaveValue('cat2');
});

// --- КП-006: создание категории через D3 -------------------------------------

test('КП-006: D3 создаёт категорию, она появляется в селекте и назначается счёту', async ({ page }) => {
  await openHome(page, { accounts: [] }, ['Дом']);
  await openCreate(page);

  await page.locator('#view-create [data-new-category]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.b4-modal__title')).toHaveText('Новая категория');

  await dialog.locator('#mm-cat-name').fill('Работа');
  await dialog.locator('[data-category-ok]').click();

  await expect(page.locator('dialog.b4-modal[open]')).toHaveCount(0);
  const select = page.locator('#view-create select[name="categoryId"]');
  await expect(select.locator('option', { hasText: 'Работа' })).toHaveCount(1);
  // Созданная категория сразу выбрана (id cat2 — вторая в списке).
  await expect(select).toHaveValue('cat2');

  // Назначение новой категории сохраняется.
  await fillForm(page, { type: 'out', title: 'Связь', amount: '1200', planDay: '8', dueDay: '12' });
  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');
  const id = await cardIdByTitle(page, 'Связь');
  await openEdit(page, id);
  await expect(page.locator('#view-edit select[name="categoryId"]')).toHaveValue('cat2');
});

test('КП-006: пустое название категории не создаёт её и показывает ошибку', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await page.locator('#view-create [data-new-category]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await dialog.locator('[data-category-ok]').click();

  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.b4-field.is-error')).toBeVisible();
  await expect(dialog.locator('[data-error]')).toHaveText('Укажите название категории');

  // Отмена закрывает диалог без изменений.
  await dialog.locator('[data-close]', { hasText: 'Отмена' }).click();
  await expect(page.locator('dialog.b4-modal[open]')).toHaveCount(0);
  await expect(page.locator('#view-create select[name="categoryId"] option')).toHaveCount(1);
});

// --- КП-010 (ИН-001): создание счёта -----------------------------------------

test('КП-010: создание счёта — форма S2, успех S4, карточка на главном', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await expect(page.locator('#view-create .app-bar__title')).toHaveText('Новый счёт');
  await fillForm(page, {
    type: 'out',
    title: 'Аренда офиса',
    amount: '45000',
    description: 'Ежемесячная аренда',
    planDay: '5',
    dueDay: '10',
  });
  await page.locator('#view-create [type="submit"]').click();

  // S4 «Счёт сохранён» [T-43..T-45]
  await page.waitForSelector('#view-success');
  await expect(page.locator('#view-success .mm-empty__title')).toHaveText('Счёт сохранён');

  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');

  const created = page.locator('.mm-card', { hasText: 'Аренда офиса' });
  await expect(created).toBeVisible();
  await expect(created.locator('.mm-amount')).toHaveText('\u2212 45 000 ₽');
  await expect(created).toHaveClass(/mm-card--out/);
});

test('КП-010: необязательное описание не блокирует сохранение', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await fillForm(page, { type: 'in', title: 'Оплата от клиента', amount: '80000', planDay: '3', dueDay: '3' });
  await page.locator('#view-create [type="submit"]').click();

  await page.waitForSelector('#view-success');
  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');

  const created = page.locator('.mm-card', { hasText: 'Оплата от клиента' });
  await expect(created).toBeVisible();
  await expect(created.locator('.mm-amount')).toHaveText('+ 80 000 ₽');
});

// --- S2: валидация и сохранение введённого -----------------------------------

test('S2: пустое обязательное поле даёт ошибку, введённое не теряется [T-53..T-58]', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await fillForm(page, { title: 'Интернет и связь', amount: '', planDay: '8', dueDay: '12' });
  await page.locator('#view-create [type="submit"]').click();

  // Остаёмся на форме, показана ошибка обязательного поля и общая ошибка формы [T-56, T-53, T-54]
  await expect(page.locator('#view-create')).toBeVisible();
  await expect(page.locator('#view-create [data-field="amount"].is-error')).toBeVisible();
  await expect(page.locator('#view-create [data-field="amount"] [data-error]')).toHaveText('Укажите сумму в рублях');
  await expect(page.locator('#view-create [data-form-result] .b4-alert--error')).toBeVisible();

  // Введённое значение не потеряно [UI §8]
  await expect(page.locator('#view-create input[name="title"]')).toHaveValue('Интернет и связь');
  await expect(page.locator('#view-create input[name="planDay"]')).toHaveValue('8');
});

test('S2: неверное значение способа оплаты даёт ошибку, счёт не сохраняется', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  // Режим «Ссылка», но реквизит не URL → ошибка поля способа оплаты.
  await fillForm(page, {
    type: 'out',
    title: 'Сервис',
    amount: '500',
    planDay: '5',
    dueDay: '10',
    pay: 'link',
    payValue: 'не ссылка',
  });
  await page.locator('#view-create [type="submit"]').click();

  await expect(page.locator('#view-create')).toBeVisible();
  await expect(page.locator('#view-create [data-field="paymentValue"].is-error')).toBeVisible();
  await expect(page.locator('#view-create [data-field="paymentValue"] [data-error]')).toHaveText('Укажите корректное значение способа оплаты');
});

test('S2: число месяца строго 1..31 — значение больше 31 обрезается [T-57, UI §11 r2]', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  await page.locator('#view-create input[name="planDay"]').fill('40');
  await expect(page.locator('#view-create input[name="planDay"]')).toHaveValue('31');

  await page.locator('#view-create input[name="dueDay"]').fill('7');
  await expect(page.locator('#view-create input[name="dueDay"]')).toHaveValue('7');
});

// --- КП-008: подписи дат зависят от типа счёта ------------------------------

test('КП-008: в S2 подписи дат «…поступления» по умолчанию, смена типа даёт «…оплаты»', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await openCreate(page);

  const planLabel = page.locator('#view-create [data-date-label="plan"]');
  const dueLabel = page.locator('#view-create [data-date-label="due"]');

  // Тип по умолчанию — доход: подписи «…поступления» [UI §4 S2, U-05/U-06]
  await expect(planLabel).toHaveText('Планируемая дата поступления (число месяца)');
  await expect(dueLabel).toHaveText('Крайняя дата поступления (число месяца)');

  // Расход: подписи «…оплаты» [U-07/U-08]
  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await expect(planLabel).toHaveText('Планируемая дата оплаты (число месяца)');
  await expect(dueLabel).toHaveText('Крайняя дата оплаты (число месяца)');

  // Возврат к доходу: подписи снова «…поступления»
  await page.locator('#view-create .mm-segmented label:has(input[value="in"])').click();
  await expect(planLabel).toHaveText('Планируемая дата поступления (число месяца)');
  await expect(dueLabel).toHaveText('Крайняя дата поступления (число месяца)');
});

test('КП-008: в S3 подписи от типа счёта; id/for полей даты сохранены', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });
  await openEdit(page, 'a1');

  // Расход: подписи «…оплаты» [U-07/U-08]
  await expect(page.locator('#view-edit [data-date-label="plan"]')).toHaveText('Планируемая дата оплаты (число месяца)');
  await expect(page.locator('#view-edit [data-date-label="due"]')).toHaveText('Крайняя дата оплаты (число месяца)');

  // Смена типа на доход меняет подписи на «…поступления» [UI §4 S3]
  await page.locator('#view-edit .mm-segmented label:has(input[value="in"])').click();
  await expect(page.locator('#view-edit [data-date-label="plan"]')).toHaveText('Планируемая дата поступления (число месяца)');
  await expect(page.locator('#view-edit [data-date-label="due"]')).toHaveText('Крайняя дата поступления (число месяца)');

  // Поля не переименованы, id/for сохранены — доступность не потеряна [ТР-008]
  await expect(page.locator('#view-edit input[name="planDay"]')).toHaveAttribute('id', 'f-planDay');
  await expect(page.locator('#view-edit input[name="dueDay"]')).toHaveAttribute('id', 'f-dueDay');
  await expect(page.locator('#view-edit label[for="f-planDay"]')).toHaveCount(1);
  await expect(page.locator('#view-edit label[for="f-dueDay"]')).toHaveCount(1);
});

// --- КП-012: редактирование счёта --------------------------------------------

test('КП-012: правка счёта — предзаполнение S3, сохранение, обновлённая карточка', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });
  await openEdit(page, 'a1');

  // Предзаполнение текущими значениями [РШ-009]
  await expect(page.locator('#view-edit input[name="title"]')).toHaveValue('Аренда офиса');
  await expect(page.locator('#view-edit input[name="amount"]')).toHaveValue('45000');
  await expect(page.locator('#view-edit input[name="planDay"]')).toHaveValue('5');
  await expect(page.locator('#view-edit input[name="dueDay"]')).toHaveValue('10');
  await expect(page.locator('#view-edit input[name="type"][value="out"]')).toBeChecked();

  await fillForm(page, { title: 'Аренда склада', amount: '50000' });
  await page.locator('#view-edit [type="submit"]').click();

  // Возврат на S1 с обновлённой карточкой [КП-012]
  await page.waitForSelector('#view-home');
  await revealCard(page, 'a1');
  const updated = page.locator('.mm-card[data-id="a1"]');
  await expect(updated.locator('.mm-card__title')).toHaveText('Аренда склада');
  await expect(updated.locator('.mm-amount')).toHaveText('\u2212 50 000 ₽');
  // Подтверждение текущего периода не сбрасывается правкой [РШ-019]
  await expect(updated).toHaveAttribute('data-done', '1');
});

// --- КП-013 (ИН-001): удаление счёта и диалог D1 -----------------------------

test('КП-013: диалог D1 — отмена сохраняет счёт, подтверждение удаляет', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
    confirmations: [{ accountId: 'a1', period: '2026-11' }],
  });
  await openEdit(page, 'a1');

  // Открытие D1 из кнопки «Удалить счёт» [T-42, T-46, T-47]
  await page.locator('#view-edit .mm-form__actions [data-delete]').click();
  const dialog = page.locator('dialog.b4-modal[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.b4-modal__title')).toHaveText('Удалить счёт?');
  await expect(dialog.locator('.b4-modal__body')).toContainText('Аренда офиса');

  // «Отмена» — возврат в S3 без удаления [T-48]
  await dialog.locator('[data-close]', { hasText: 'Отмена' }).click();
  await expect(page.locator('dialog.b4-modal[open]')).toHaveCount(0);
  await expect(page.locator('#view-edit')).toBeVisible();

  // Повторно открыть и подтвердить удаление [T-49]
  await page.locator('#view-edit .mm-form__actions [data-delete]').click();
  await page.locator('dialog.b4-modal[open] [data-confirm-delete]').click();

  // Возврат на S1, счёт убран с устройства [КП-013]
  await page.waitForSelector('#view-home');
  await expect(card(page, 'a1')).toHaveCount(0);
  await expect(page.locator('[data-block="empty"]')).toBeVisible();

  // Каскад: счёт отсутствует в read-модели периода [РШ-020]
  const remaining = await page.evaluate(
    () => (window as unknown as { mmApp: { services: { monthView: { build: (p: string, o: { hideDone: boolean }) => Promise<unknown[]> } } } })
      .mmApp.services.monthView.build('2026-11', { hideDone: false }).then((occurrences) => occurrences.length),
  );
  expect(remaining).toBe(0);
});

test('КП-013: Escape закрывает D1 без удаления счёта', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Интернет', amountMinor: 120000, planDay: 8, dueDay: 12 },
    ],
  });
  await openEdit(page, 'a1');

  await page.locator('#view-edit .mm-form__actions [data-delete]').click();
  await expect(page.locator('dialog.b4-modal[open]')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.b4-modal[open]')).toHaveCount(0);
  await expect(page.locator('#view-edit')).toBeVisible();

  // Счёт на месте
  await page.locator('#view-edit [data-back]').click();
  await page.waitForSelector('#view-home');
  await expect(card(page, 'a1')).toBeVisible();
});

// --- КП-020: лист PICK — приложения, доступные системе (НК-011) ---------------

test('КП-020: лист PICK показывает приложения системы, выбор обновляет поле', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await injectPaymentOpener(page, SYSTEM_APPS);
  await openCreate(page);

  // Режим «Приложение»: поле «Приложение» и кнопка «Выбрать» [UI §3 S2; ТР-019]
  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await page.locator('#view-create .mm-pay-seg label:has(input[value="app"])').click();
  const appField = page.locator('#view-create [data-field="paymentApp"]');
  await expect(appField).toBeVisible();
  await expect(appField.locator('[data-app-name]')).toHaveText('Не выбрано');

  // «Выбрать» открывает лист PICK; заголовок и пояснение — по UI-спецификации §5
  await appField.locator('[data-pick-app]').click();
  const sheet = page.locator('dialog.mm-sheet[open]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.b4-modal__title')).toHaveText('Выберите приложение');

  // Список приложений (иконка + имя) из listInstalledApps [ТР-019; КП-020]
  const items = sheet.locator('[data-app-list] [data-app-pick]');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('Кошелёк');
  await expect(items.nth(2)).toContainText('Мобильный банк');

  // Выбор: лист закрывается, значение поля обновлено [КП-020, КП-021]
  await items.nth(0).click();
  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(appField.locator('[data-app-name]')).toHaveText('Кошелёк');
  await expect(appField.locator('input[name="paymentValueApp"]')).toHaveValue('com.example.wallet');
});

test('КП-020: пустой список приложений — пустое состояние и «Повторить» (Q001)', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await injectPaymentOpener(page, SYSTEM_APPS);
  await setAppListEmpty(page, true);
  await openCreate(page);

  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await page.locator('#view-create .mm-pay-seg label:has(input[value="app"])').click();
  await page.locator('#view-create [data-pick-app]').click();

  const sheet = page.locator('dialog.mm-sheet[open]');
  const empty = sheet.locator('[data-app-empty]');
  await expect(empty).toBeVisible();
  await expect(empty.locator('.mm-empty__title')).toHaveText('Система не вернула список приложений');

  // «Повторить» повторяет запрос — список появляется [UI §3 PICK, Q001]
  await setAppListEmpty(page, false);
  await empty.locator('[data-app-retry]').click();
  await expect(sheet.locator('[data-app-list] [data-app-pick]')).toHaveCount(3);
  await expect(empty).toBeHidden();
});

test('КП-020: «Отмена» закрывает лист PICK без изменения выбора', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await injectPaymentOpener(page, SYSTEM_APPS);
  await openCreate(page);

  await page.locator('#view-create .mm-segmented label:has(input[value="out"])').click();
  await page.locator('#view-create .mm-pay-seg label:has(input[value="app"])').click();
  await page.locator('#view-create [data-pick-app]').click();
  await page.locator('dialog.mm-sheet[open] [data-close]', { hasText: 'Отмена' }).click();

  await expect(page.locator('dialog.mm-sheet[open]')).toHaveCount(0);
  await expect(page.locator('#view-create [data-app-name]')).toHaveText('Не выбрано');
  await expect(page.locator('#view-create input[name="paymentValueApp"]')).toHaveValue('');
});

// --- КП-021: выбранное приложение сохраняется у счёта (НК-011) ----------------

test('КП-021: выбранное приложение сохраняется и предзаполнено при переоткрытии S3', async ({ page }) => {
  await openHome(page, { accounts: [] });
  await injectPaymentOpener(page, SYSTEM_APPS);
  await openCreate(page);

  await fillForm(page, {
    type: 'out',
    title: 'Подписка',
    amount: '990',
    planDay: '5',
    dueDay: '10',
    pay: 'app',
  });
  await page.locator('#view-create [data-pick-app]').click();
  await page.locator('dialog.mm-sheet[open] [data-app-pick="com.example.pay"]').click();
  await expect(page.locator('#view-create [data-app-name]')).toHaveText('Платёжный сервис');

  await page.locator('#view-create [type="submit"]').click();
  await page.waitForSelector('#view-success');
  await page.locator('#view-success [data-go-home]').click();
  await page.waitForSelector('#view-home');

  const id = await cardIdByTitle(page, 'Подписка');
  await openEdit(page, id);

  // Приложение сохранено у счёта и предзаполнено [КП-021; UI §3 S3]
  await expect(page.locator('#view-edit input[name="paymentMethod"][value="app"]')).toBeChecked();
  await expect(page.locator('#view-edit input[name="paymentValueApp"]')).toHaveValue('com.example.pay');
  await expect(page.locator('#view-edit [data-app-name]')).toHaveText('Платёжный сервис');
});

// --- Разметка: путь S2/S3/S4/D1/D3 без ошибок в консоли браузера -------------

test('путь S2/S3/S4/D1/D3 загружается без ошибок в консоли браузера', async ({ page }) => {
  await openHome(page, {
    accounts: [
      { id: 'a1', type: 'out', title: 'Аренда офиса', amountMinor: 4500000, planDay: 5, dueDay: 10 },
    ],
  });
  await openCreate(page);
  await expect(page.locator('#view-create')).toBeVisible();
  pageErrors = [];
  await page.locator('#view-create [data-back]').click();
  await page.waitForSelector('#view-home');
  expect(pageErrors).toEqual([]);
});
