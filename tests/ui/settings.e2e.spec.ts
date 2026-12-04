/**
 * Сквозная проверка окна настроек S2 — ЗД-009 (ИН-002).
 *
 * Покрывает КП-006 (время напоминаний по умолчанию 12:00), КП-007 (три режима на
 * направление, «Две даты» по умолчанию), КП-008 (самостоятельное модальное окно
 * «поверх» S1, не под шестерёнкой: блок «Информация о приложении» и раздел
 * «Уведомления»), КП-009 (пояснение значения каждого режима рядом с выбором; кнопки
 * «i» нет), КП-015 (чек-бокс суммы под временем и над «Исходящими», по умолчанию
 * выключен) и КП-019 (компоненты и токены дизайн-системы B⁴e Старт). Дополнительно —
 * ошибка валидации времени T-34, тост сохранения T-80, перенос версии сборки T-22 и
 * состояние «ошибка загрузки» §4 со повтором.
 *
 * Проверка выполняется в реальном браузере (Playwright/Chromium): приложение `src/ui/`
 * загружается по HTTP; модуль окна `src/ui/screens/settings.js` импортируется и монтируется
 * с реальным `NotificationSettingsService` (ЗД-006) поверх in-memory репозитория, как в
 * композиции ЗД-010. Разметка и обработчики работают без подмены DOM; статический сервер
 * отдаёт `.ts`-модули, снимая типы через `node:module.stripTypeScriptTypes`.
 *
 * Запуск (из каталога projects/money-mind):
 *   npm run build && npx playwright test tests/ui/settings.e2e.spec.ts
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

/** Настройки во «встроенном» хранилище (как строка NOTIFICATION_SETTINGS). */
interface SettingsSeed {
  remindTime?: string;
  outMode?: string;
  inMode?: string;
  showAmount?: boolean;
}

interface MountOptions {
  seed?: SettingsSeed;
  /** Инфо о сборке (`App.getInfo()`); `null` — web-предпросмотр. */
  about?: { name?: string; version?: string; build?: string } | null;
  /** Первое чтение настроек завершается ошибкой (состояние «ошибка загрузки»). */
  failGet?: boolean;
  /** Ждать появления формы (при `failGet` форма скрыта). */
  expectForm?: boolean;
}

/**
 * Открывает окно S2: монтирует `mountSettings` в отдельный host поверх реального S1
 * (модальное окно над главным экраном) с настоящим `NotificationSettingsService` поверх
 * in-memory репозитория. Моки фиксируют сохранённые значения и переходы.
 */
async function openSettings(page: Page, options: MountOptions = {}) {
  await page.goto(`${baseURL}/src/ui/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#view-home');

  await page.evaluate(async ({ seed, about, failGet }) => {
    const w = window as unknown as Record<string, unknown>;
    // Не литералы: статический анализ TS/сборщика не должен резолвить эти пути.
    const files = {
      settings: '/src/ui/screens/settings.js',
      service: '/src/services/notification-settings-service.ts',
      domain: '/src/domain/notification-types.ts',
    };
    const settingsMod = (await import(/* @vite-ignore */ files.settings)) as {
      mountSettings: (root: HTMLElement, ctx: unknown) => Promise<HTMLDialogElement>;
    };
    const serviceMod = (await import(/* @vite-ignore */ files.service)) as {
      LocalNotificationSettingsService: new (repo: unknown) => unknown;
    };
    const domainMod = (await import(/* @vite-ignore */ files.domain)) as {
      DEFAULT_NOTIFICATION_SETTINGS: Record<string, unknown>;
    };

    let stored: Record<string, unknown> | null = seed ? { ...seed } : null;
    const saved: unknown[] = [];
    w.__MM_SETTINGS_SAVED__ = saved;
    w.__MM_SETTINGS_FAIL__ = Boolean(failGet);

    const repo = {
      async get() {
        if (w.__MM_SETTINGS_FAIL__) throw new Error('storage unavailable');
        return stored ? { ...stored } : { ...domainMod.DEFAULT_NOTIFICATION_SETTINGS };
      },
      async upsert(next: Record<string, unknown>) {
        stored = { ...next };
        saved.push({ ...next });
      },
    };

    const service = new serviceMod.LocalNotificationSettingsService(repo);
    const navigations: string[] = [];
    w.__MM_NAV__ = navigations;

    // Host отдельно от #app: S1 остаётся смонтированным позади модального окна.
    const host = document.createElement('div');
    host.id = 'mm-settings-host';
    document.body.appendChild(host);

    const ctx = {
      settings: service,
      aboutBuild: async () => ({ info: about ?? null }),
      navigate: (name: string) => { navigations.push(name); },
    };
    const dialog = await settingsMod.mountSettings(host, ctx);
    w.__MM_SETTINGS_DIALOG__ = dialog;
  }, { seed: options.seed ?? null, about: options.about ?? null, failGet: options.failGet ?? false });

  if (options.expectForm !== false) {
    await page.waitForSelector('dialog.mm-settings[open] [data-settings-form]:not([hidden])');
  } else {
    await page.waitForSelector('dialog.mm-settings[open]');
  }
}

const settingsDialog = (page: Page) => page.locator('dialog.mm-settings[open]');
const savedSettings = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_SETTINGS_SAVED__: Array<Record<string, unknown>> })
    .__MM_SETTINGS_SAVED__);
const navigations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __MM_NAV__: string[] }).__MM_NAV__);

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

// --- КП-008: самостоятельное окно настроек -------------------------------------

test('КП-008: окно настроек — модальное поверх S1, не «под» шестерёнкой', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveClass(/b4-modal/);
  // S1 остаётся позади; окно — отдельный модальный слой, а не панель у шестерёнки.
  await expect(page.locator('#view-home')).toBeVisible();
  expect(await dialog.evaluate((el) => el.closest('.app-bar') === null)).toBe(true);
  expect(await dialog.evaluate((el) => el.tagName.toLowerCase())).toBe('dialog');
  await expect(dialog).toHaveAttribute('aria-labelledby', 'mm-settings-title');

  // В окне есть блок «Информация о приложении» и раздел «Уведомления».
  await expect(dialog.locator('.mm-settings__legend'))
    .toHaveText(['Информация о приложении', 'Уведомления']);
  // В разделе уведомлений — время, режимы для обоих направлений и чек-бокс суммы.
  await expect(dialog.locator('[data-settings-time]')).toHaveAttribute('type', 'time');
  await expect(dialog.locator('input[name="outMode"]')).toHaveCount(3);
  await expect(dialog.locator('input[name="inMode"]')).toHaveCount(3);
  await expect(dialog.locator('[data-settings-amount]')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

// --- КП-006: время напоминаний по умолчанию 12:00 + тост T-80 -------------------

test('КП-006/T-80: время по умолчанию 12:00; сохранение вызывает сервис и тост', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  await expect(dialog.locator('[data-settings-time]')).toHaveValue('12:00');

  await dialog.locator('[data-save]').click();

  // Окно закрыто, тост T-80, значения сохранены через сервис, переход на S1.
  await expect(settingsDialog(page)).toHaveCount(0);
  await expect(page.locator('.b4-toast--success .b4-alert__title')).toHaveText('Настройки сохранены');
  await expect(page.locator('.b4-toast--success .b4-alert__text')).toHaveText('Время напоминаний: 12:00.');
  expect(await savedSettings(page)).toEqual([
    { remindTime: '12:00', outMode: 'two_dates', inMode: 'two_dates', showAmount: false },
  ]);
  expect(await navigations(page)).toEqual(['home']);
  expect(pageErrors).toEqual([]);
});

test('КП-006: изменённое время сохраняется через сервис', async ({ page }) => {
  await openSettings(page, { seed: { remindTime: '09:30' } });

  const dialog = settingsDialog(page);
  await expect(dialog.locator('[data-settings-time]')).toHaveValue('09:30');
  await dialog.locator('[data-settings-time]').fill('18:45');
  await dialog.locator('[data-save]').click();

  expect((await savedSettings(page))[0]).toMatchObject({ remindTime: '18:45' });
});

// --- КП-007: режимы направлений -------------------------------------------------

test('КП-007: по умолчанию «Две даты» на оба направления; смена режимов сохраняется', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  await expect(dialog.locator('input[name="outMode"][value="two_dates"]')).toBeChecked();
  await expect(dialog.locator('input[name="inMode"][value="two_dates"]')).toBeChecked();

  await dialog.locator('input[name="outMode"][value="off"]').check();
  await dialog.locator('input[name="inMode"][value="daily"]').check();
  await dialog.locator('[data-save]').click();

  expect((await savedSettings(page))[0]).toEqual({
    remindTime: '12:00', outMode: 'off', inMode: 'daily', showAmount: false,
  });
});

test('КП-007: у каждого направления ровно три режима', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  const values = (name: string) =>
    dialog.locator(`input[name="${name}"]`).evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  expect(await values('outMode')).toEqual(['off', 'two_dates', 'daily']);
  expect(await values('inMode')).toEqual(['off', 'two_dates', 'daily']);
});

// --- КП-009: пояснение значения режимов рядом с выбором -------------------------

test('КП-009: значение каждого режима поясняется рядом; отдельной кнопки «i» нет', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  const hints = dialog.locator('.mm-radio-group .b4-choice small');
  await expect(hints).toHaveText([
    'Уведомлений нет',
    'В планируемую и крайнюю даты',
    'Ежедневно с планируемой по крайнюю включительно',
    'Уведомлений нет',
    'В планируемую и крайнюю даты',
    'Ежедневно с планируемой по крайнюю включительно',
  ]);

  // Пояснение — подпись внутри варианта выбора (рядом), форма показа не предрешена.
  expect(await dialog.locator('.mm-radio-group .b4-choice', { hasText: 'Отключено' }).count())
    .toBe(2);
  // Обязательной кнопки «i» и отдельного экрана пояснения нет.
  await expect(dialog.locator('[data-explain], .mm-i-btn, [data-settings-i]')).toHaveCount(0);
});

// --- КП-015: чек-бокс суммы -----------------------------------------------------

test('КП-015: чек-бокс суммы по умолчанию выключен и не раскрывает сумму', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  const amount = dialog.locator('[data-settings-amount]');
  await expect(amount).not.toBeChecked();
  await expect(dialog.locator('.mm-settings__amount')).toContainText('Показывать сумму в уведомлениях');
  await expect(dialog.locator('#mm-settings-amount-hint'))
    .toHaveText('По умолчанию выключено. На заблокированном экране сумма не показывается никогда.');

  await amount.check();
  await dialog.locator('[data-save]').click();

  expect((await savedSettings(page))[0]).toMatchObject({ showAmount: true });
});

test('КП-015: включённый ранее чек-бокс отражается и снимается', async ({ page }) => {
  await openSettings(page, { seed: { showAmount: true } });

  const dialog = settingsDialog(page);
  const amount = dialog.locator('[data-settings-amount]');
  await expect(amount).toBeChecked();

  await amount.uncheck();
  await dialog.locator('[data-save]').click();

  expect((await savedSettings(page))[0]).toMatchObject({ showAmount: false });
});

test('РШ-004/РШ-005: порядок «время → чек-бокс суммы → Исходящие → Входящие»', async ({ page }) => {
  await openSettings(page);

  const tops = await settingsDialog(page).evaluate((el) => {
    const top = (selector: string) => {
      const node = el.querySelector(selector);
      if (!node) throw new Error(`нет элемента: ${selector}`);
      return node.getBoundingClientRect().top;
    };
    return {
      time: top('[data-time-field]'),
      amount: top('.mm-settings__amount'),
      out: top('.mm-radio-group[aria-labelledby="mm-settings-out"]'),
      in: top('.mm-radio-group[aria-labelledby="mm-settings-in"]'),
    };
  });

  expect(tops.time).toBeLessThan(tops.amount);
  expect(tops.amount).toBeLessThan(tops.out);
  expect(tops.out).toBeLessThan(tops.in);
});

// --- T-34: ошибка валидации времени --------------------------------------------

test('T-34: пустое время — полевая ошибка, окно открыто, запись не выполняется', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);
  await dialog.locator('[data-settings-time]').fill('');
  await dialog.locator('[data-save]').click();

  await expect(dialog.locator('[data-time-field]')).toHaveClass(/is-error/);
  await expect(dialog.locator('[data-settings-time]')).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.locator('[data-time-hint]')).toHaveText('Укажите время в формате ЧЧ:ММ');
  await expect(dialog).toHaveCount(1);
  expect(await savedSettings(page)).toEqual([]);
  expect(await navigations(page)).toEqual([]);

  // Исправление снимает ошибку и сохраняет корректное значение.
  await dialog.locator('[data-settings-time]').fill('09:30');
  await expect(dialog.locator('[data-time-field]')).not.toHaveClass(/is-error/);
  await dialog.locator('[data-save]').click();
  expect((await savedSettings(page))[0]).toMatchObject({ remindTime: '09:30' });
  expect(pageErrors).toEqual([]);
});

// --- T-22: перенос блока «Информация о приложении» ------------------------------

test('T-22: блок «Информация о приложении» показывает название и версию сборки', async ({ page }) => {
  await openSettings(page, { about: { name: 'Money Mind', version: '1.4.2', build: '142' } });

  const dialog = settingsDialog(page);
  await expect(dialog.locator('.mm-about__name')).toHaveText('Money Mind');
  await expect(dialog.locator('[data-about-version]')).toHaveText('Версия 1.4.2 (сборка 142)');
});

test('T-22: без данных сборки версия показывается как «версия недоступна (web)»', async ({ page }) => {
  await openSettings(page, { about: null });

  await expect(settingsDialog(page).locator('[data-about-version]')).toHaveText('версия недоступна (web)');
});

// --- §4 S2: ошибка загрузки настроек и повтор ----------------------------------

test('ошибка загрузки: сообщение T-34 и повтор загрузки', async ({ page }) => {
  await openSettings(page, { failGet: true, expectForm: false });

  const dialog = settingsDialog(page);
  await expect(dialog.locator('[data-settings-load-error]')).toBeVisible();
  await expect(dialog.locator('[data-settings-load-error] .b4-alert__title'))
    .toHaveText('Не удалось загрузить настройки');
  await expect(dialog.locator('[data-settings-form]')).toBeHidden();
  await expect(dialog.locator('[data-save]')).toBeDisabled();

  // Повтор: чтение проходит — форма с значениями по умолчанию доступна.
  await page.evaluate(() => {
    (window as unknown as { __MM_SETTINGS_FAIL__: boolean }).__MM_SETTINGS_FAIL__ = false;
  });
  await dialog.locator('[data-settings-retry]').click();
  await expect(dialog.locator('[data-settings-form]')).toBeVisible();
  await expect(dialog.locator('[data-settings-time]')).toHaveValue('12:00');
  await expect(dialog.locator('[data-save]')).toBeEnabled();
  expect(pageErrors).toEqual([]);
});

// --- КП-019: дизайн-система B⁴e Старт ------------------------------------------

test('КП-019: окно собрано из компонентов и токенов ДС; стили окна подключены', async ({ page }) => {
  await openSettings(page);

  const dialog = settingsDialog(page);

  // Компоненты дизайн-системы.
  await expect(dialog.locator('[data-settings-time]')).toHaveClass(/b4-input/);
  await expect(dialog.locator('input[name="outMode"]').first()).toHaveClass(/b4-radio/);
  await expect(dialog.locator('[data-settings-amount]')).toHaveClass(/b4-check/);

  // Цвета — токены ДС, собственных HEX/инлайна нет.
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(await resolveToken(page, '--surface'));
  expect(await dialog.locator('label[for="mm-settings-time"]').evaluate((el) => getComputedStyle(el).color))
    .toBe(await resolveToken(page, '--text'));
  expect(await dialog.evaluate((el) => el.getAttribute('style'))).toBeNull();

  // Таблица стилей окна подключена (модуль гарантирует её наличие идемпотентно).
  const links = await page.evaluate(() =>
    [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute('href')));
  expect(links).toContain('./styles/settings.css');
  expect(pageErrors).toEqual([]);
});
