/**
 * Каркас web-UI ИН-001 — ЗД-006.
 *
 * Роутер экранов S1..S4 и точки монтирования; композиция приложения.
 * Экран S1 («Главный») реализован в `./screens/home.js`; экраны S2/S3/S4 —
 * ЗД-007 (регистрируются через `createApp(...).register(...)`).
 *
 * Источник:
 * - docs/ui/ИН-001/UI-спецификация.md §2 (карта переходов), §4 (состояния), §5 (тексты);
 * - docs/arch/ИН-001/api/contracts.md §4, §5 (репозитории, MonthViewService, ConfirmationService);
 * - docs/arch/ИН-001/architecture.md §4..§6 (слои, потоки, отказоустойчивость).
 *
 * Реализация — на JS в браузере; цвета и шрифты — только токены дизайн-системы
 * B⁴e Старт (`./ds/`). Сетевых операций нет: данные локальны (БЦ-003).
 *
 * Хранилище: контракты `AccountRepository` / `ConfirmationRepository` (contracts §4).
 * Драйвер устройства (SQLite/Capacitor) подключается на ЗД-008; здесь — браузерное
 * in-memory хранилище, реализующее те же контракты через фабрику `createMemoryRepositories`.
 */
import { LocalMonthViewService } from '../services/month-view-service.ts';
import { LocalConfirmationService } from '../services/confirmation-service.ts';
import { AccountServiceImpl } from '../services/account-service.ts';
import { mountHome } from './screens/home.js';
import { mountAccountForm } from './screens/account-form.js';
import { mountSuccess } from './screens/success.js';

/* =========================================================================
   Утилиты периода
   ========================================================================= */

/** Период `YYYY-MM` (локальный месяц) для момента `now`. [contracts §2] */
export function periodOf(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}`;
}

/** UUID: `crypto.randomUUID`, иначе — запасной генератор (небезопасный контекст). */
function uuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/* =========================================================================
   Браузерное in-memory хранилище (реализует контракты репозиториев contracts §4).
   До ЗД-008 (Capacitor SQLite) данные живут в памяти вкладки. Форма данных и
   постусловия совпадают с ЗД-002: идемпотентный upsert подтверждения, каскад
   удаления подтверждений вместе со счётом.
   ========================================================================= */
export function createMemoryRepositories(seed = {}) {
  /** @type {Map<string, object>} */
  const accounts = new Map();
  for (const account of seed.accounts || []) accounts.set(account.id, { ...account });

  /** @type {Map<string, object>} */
  const confirmations = new Map();
  const key = (accountId, period) => `${accountId}\u0000${period}`;
  for (const confirmation of seed.confirmations || []) {
    confirmations.set(key(confirmation.accountId, confirmation.period), { ...confirmation });
  }

  /** Счета: чтение/запись шаблонов. [contracts §4] */
  const accountRepository = {
    async list() {
      return [...accounts.values()].map((account) => ({ ...account }));
    },
    async get(id) {
      const account = accounts.get(id);
      return account ? { ...account } : undefined;
    },
    async create(input) {
      const now = Date.now();
      const account = { id: uuid(), createdAt: now, updatedAt: now, ...input };
      accounts.set(account.id, account);
      return { ...account };
    },
    async update(id, patch) {
      const existing = accounts.get(id);
      if (!existing) throw new Error(`Счёт не найден: ${id}`);
      const next = { ...existing, ...patch, id, updatedAt: Date.now() };
      accounts.set(id, next);
      return { ...next };
    },
    async delete(id) {
      // Каскадное удаление подтверждений (как FK ON DELETE CASCADE в ЗД-002).
      accounts.delete(id);
      for (const confirmationKey of [...confirmations.keys()]) {
        if (confirmationKey.startsWith(`${id}\u0000`)) confirmations.delete(confirmationKey);
      }
    },
  };

  /** Подтверждения: помесячная идемпотентная отметка. [contracts §4] */
  const confirmationRepository = {
    async listByPeriod(period) {
      return [...confirmations.values()]
        .filter((confirmation) => confirmation.period === period)
        .map((confirmation) => ({ ...confirmation }));
    },
    async isConfirmed(accountId, period) {
      return confirmations.has(key(accountId, period));
    },
    async confirm(accountId, period) {
      const confirmationKey = key(accountId, period);
      const existing = confirmations.get(confirmationKey);
      const record = {
        id: existing ? existing.id : uuid(),
        accountId,
        period,
        confirmedAt: Date.now(),
      };
      confirmations.set(confirmationKey, record);
      return { ...record };
    },
    async clearForAccount(accountId) {
      for (const confirmationKey of [...confirmations.keys()]) {
        if (confirmationKey.startsWith(`${accountId}\u0000`)) confirmations.delete(confirmationKey);
      }
    },
  };

  return { accounts: accountRepository, confirmations: confirmationRepository };
}

/* =========================================================================
   Роутер экранов S1..S4 (UI-спецификация §2)
   ========================================================================= */

/** Хэш-маршруты экранов. Экраны S2..S4 регистрирует ЗД-007. */
const ROUTES = {
  home: '#/',
  create: '#/new',
  edit: '#/edit',
  success: '#/done',
};

/** Разбирает текущий хэш в имя экрана и параметры. */
export function parseRoute(hash = (typeof location !== 'undefined' ? location.hash : '')) {
  const value = hash || '#/';
  if (value.startsWith('#/new')) return { name: 'create', params: {} };
  if (value.startsWith('#/edit')) {
    const [, , id] = value.split('/');
    return { name: 'edit', params: { id } };
  }
  if (value.startsWith('#/done')) return { name: 'success', params: {} };
  return { name: 'home', params: {} };
}

/**
 * Создаёт приложение: композиция сервисов и роутер экранов.
 *
 * @param {object} options
 * @param {HTMLElement} options.root — точка монтирования (`#app`).
 * @param {{accounts: object, confirmations: object}} options.repositories — контракты §4.
 * @param {Date|string|number} [options.now] — момент для определения периода.
 * @returns {{register: Function, navigate: Function, show: Function, services: object, mount: Function}}
 */
export function createApp({ root, repositories, now = new Date() }) {
  const monthView = new LocalMonthViewService({
    accounts: repositories.accounts,
    confirmations: repositories.confirmations,
  });
  const confirmation = new LocalConfirmationService(repositories.confirmations);
  const account = new AccountServiceImpl(repositories.accounts);

  const context = {
    period: periodOf(now),
    now: now instanceof Date ? now : new Date(now),
    monthView,
    confirmation,
    account,
    navigate,
  };

  /** @type {Map<string, (el: HTMLElement, ctx: object) => unknown>} */
  const screens = new Map();

  /** Регистрирует экран по имени маршрута. ЗД-007 добавляет create/edit/success. */
  function register(name, mount) {
    screens.set(name, mount);
    return api;
  }

  /** Показывает экран: очищает точку монтирования и вызывает его mount. */
  function show(name, params = {}) {
    const mount = screens.get(name) || screens.get('home');
    if (!mount) return api;
    root.replaceChildren();
    mount(root, { ...context, params });
    return api;
  }

  /** Переход к маршруту по имени (меняет хэш; `show` вызовется через `hashchange`). */
  function navigate(name, params = {}) {
    if (name === 'edit' && params.id) {
      location.hash = `#/edit/${encodeURIComponent(params.id)}`;
      return api;
    }
    location.hash = ROUTES[name] || ROUTES.home;
    return api;
  }

  /** Текущий маршрут из хэша. */
  function mount() {
    const route = parseRoute();
    return show(route.name, route.params);
  }

  // Экраны: S1 — ЗД-006; S2 (создание), S3 (правка), S4 (успех) — ЗД-007.
  const api = {
    register,
    navigate,
    show,
    mount,
    services: { monthView, confirmation, account },
    context,
  };
  register('home', (el, ctx) => mountHome(el, ctx));
  register('create', (el, ctx) => mountAccountForm(el, { ...ctx, mode: 'create' }));
  register('edit', (el, ctx) => mountAccountForm(el, { ...ctx, mode: 'edit' }));
  register('success', (el, ctx) => mountSuccess(el, ctx));
  return api;
}

/* =========================================================================
   Загрузка иконок ДС (спрайт инлайнится, чтобы <use href="#i-*"> работал во всех браузерах)
   ========================================================================= */
async function inlineIcons() {
  try {
    const response = await fetch('./ds/assets/icons.svg');
    if (!response.ok) return;
    const sprite = await response.text();
    const host = document.createElement('div');
    host.style.display = 'none';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = sprite;
    document.body.insertBefore(host, document.body.firstChild);
  } catch {
    /* иконки необязательны для работы приложения */
  }
}

/* =========================================================================
   Bootstrap в браузере
   -------------------------------------------------------------------------
   Хранилище: `window.__MM_REPOSITORIES__` (если задано) — иначе in-memory,
   наполняемое `window.__MM_SEED__`. Момент: `window.__MM_NOW__` — иначе «сейчас».
   Точки подстановки используются предпросмотром и сквозной проверкой в браузере.
   ========================================================================= */
function bootstrap() {
  inlineIcons();

  const repositories =
    (typeof window !== 'undefined' && window.__MM_REPOSITORIES__) ||
    createMemoryRepositories((typeof window !== 'undefined' && window.__MM_SEED__) || {});
  const now = (typeof window !== 'undefined' && window.__MM_NOW__) || new Date();
  const root = document.getElementById('app');

  const app = createApp({ root, repositories, now });
  app.mount();

  window.addEventListener('hashchange', () => app.mount());
  window.mmApp = app;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}
