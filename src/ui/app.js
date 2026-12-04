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
 * В нативной оболочке Capacitor (`bootstrap`) подключается локальное хранилище
 * устройства — `openDeviceStorage()` (драйвер SQLite + миграции + репозитории, включая
 * `NOTIFICATION_SETTINGS` ИН-002; единое соединение). В браузере и тестах используется
 * `window.__MM_REPOSITORIES__` или in-memory хранилище `createMemoryRepositories`,
 * реализующее те же контракты.
 *
 * ИН-006 (ЗД-029): композиция дополнена `PaymentOpener` (ЗД-022) поверх нативного моста
 * `ExternalNavigation` (ЗД-021), `CategoryService` с переименованием/удалением (ЗД-024)
 * и маршрутом S5 «Категории» (ЗД-026). Листы PICK/CHOOSE (ЗД-027/ЗД-028) открываются
 * экранами S2/S3 и S1 через сервисы контекста. Точка подмены моста в тестах —
 * `window.__MM_NAVIGATION__` (как `__MM_REPOSITORIES__`), точка подмены хранилища —
 * `window.__MM_SEED__`/`__MM_REPOSITORIES__`.
 *
 * ИН-002 (ЗД-010): композиционный корень уведомлений. Собраны `NotificationSettingsService`
 * (ЗД-006), `NotificationScheduler` (ЗД-007) и адаптер платформы `NotificationGateway`
 * (ЗД-005, `createNotificationGateway`); расписание пересобирается на старте/возврате
 * (`reschedule`), действие по тапу уведомления (`onAction`) и холодный старт
 * (`consumeLaunchAction`) открывают S1 с подсветкой целевого счёта (валидация `targetAccountId`),
 * шестерёнка открывает маршрут `settings` → окно S2 (ЗД-009), сохранение настроек вызывает
 * `onSettingsChanged`. Точка подмены адаптера в тестах — `window.__MM_NOTIFICATION_GATEWAY__`
 * (объект порта или фабрика). Контракты — `docs/arch/ИН-002/api/contracts.md` §2, §4–5.
 */
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../domain/notification-types.ts';
import { LocalMonthViewService } from '../services/month-view-service.ts';
import { LocalConfirmationService } from '../services/confirmation-service.ts';
import { AccountServiceImpl } from '../services/account-service.ts';
import { LocalCategoryService } from '../services/category-service.ts';
import { LocalPaymentOpener } from '../services/payment-opener.ts';
import { LocalNotificationSettingsService } from '../services/notification-settings-service.ts';
import { LocalNotificationScheduler } from '../services/notification-scheduler.ts';
import { createExternalNavigation } from '../native/external-navigation.ts';
import { createNotificationGateway } from '../native/notification-gateway.ts';
import { mountHome } from './screens/home.js';
import { mountAccountForm } from './screens/account-form.js';
import { mountSuccess } from './screens/success.js';
import { mountCategories } from './screens/categories.js';
import { mountSettings } from './screens/settings.js';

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

/** Всплывающее уведомление через дизайн-систему, если она подключена (`ds.js` → `window.b4Toast`). */
function toast(type, title, text) {
  if (typeof window !== 'undefined' && typeof window.b4Toast === 'function') {
    window.b4Toast(type, title, text);
  }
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

  /** @type {Map<string, object>} */
  const categories = new Map();
  for (const category of seed.categories || []) categories.set(category.id, { ...category });

  /**
   * Singleton-настройки уведомлений (как строка `NOTIFICATION_SETTINGS` id=1, ЗД-002/ЗД-010).
   * `null` — строки нет: `get()` отдаёт значения по умолчанию без записи. [contracts §2]
   */
  let notificationSettings = seed.notificationSettings
    ? { ...DEFAULT_NOTIFICATION_SETTINGS, ...seed.notificationSettings }
    : null;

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
    /**
     * Снимает категорию у счетов (перевод в «Без категории»). Транзакцию владеет
     * `CategoryRepository.remove` (F-06), здесь — только сам перевод. [ЗД-023, КП-025]
     */
    async clearCategoryByCategory(categoryId) {
      let changed = 0;
      for (const account of accounts.values()) {
        if (account.categoryId === categoryId) {
          account.categoryId = null;
          account.updatedAt = Date.now();
          changed += 1;
        }
      }
      return changed;
    },
    /** Число счетов категории (основание подтверждения удаления, S5). [ЗД-023, КП-026] */
    async countByCategory(categoryId) {
      let count = 0;
      for (const account of accounts.values()) {
        if (account.categoryId === categoryId) count += 1;
      }
      return count;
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

  /** Категории: список, создание, переименование и удаление. [contracts §1; ЗД-004, ЗД-023] */
  const categoryRepository = {
    async list() {
      return [...categories.values()]
        .sort((a, b) => (a.createdAt - b.createdAt) || String(a.id).localeCompare(String(b.id)))
        .map((category) => ({ ...category }));
    },
    async create(input) {
      const now = Date.now();
      const category = { id: uuid(), name: input.name, createdAt: now, updatedAt: now };
      categories.set(category.id, category);
      return { ...category };
    },
    /** Переименование: новое имя и `updatedAt`; неизвестный `id` — ошибка. [ЗД-023, КП-024] */
    async rename(id, name) {
      const existing = categories.get(id);
      if (!existing) throw new Error(`Категория не найдена: ${id}`);
      const next = { ...existing, name, updatedAt: Date.now() };
      categories.set(id, next);
      return { ...next };
    },
    /** Удаление: счета → «Без категории», затем `DELETE` категории (счета не удаляются). [ЗД-023, КП-025] */
    async remove(id) {
      await accountRepository.clearCategoryByCategory(id);
      categories.delete(id);
    },
    /** Число счетов категории для S5. [ЗД-023, ТР-023] */
    async countAccountsByCategory(id) {
      return accountRepository.countByCategory(id);
    },
  };

  /** Настройки уведомлений: singleton, при отсутствии строки — значения по умолчанию. [contracts §2; ЗД-002] */
  const notificationSettingsRepository = {
    async get() {
      return notificationSettings
        ? { ...notificationSettings }
        : { ...DEFAULT_NOTIFICATION_SETTINGS };
    },
    async upsert(next) {
      notificationSettings = { ...next };
    },
  };

  return {
    accounts: accountRepository,
    confirmations: confirmationRepository,
    categories: categoryRepository,
    notificationSettings: notificationSettingsRepository,
  };
}

/* =========================================================================
   Локальное хранилище устройства (Capacitor + SQLite) — ЗД-008.
   -------------------------------------------------------------------------
   На устройстве данные должны сохраняться между запусками (ТР-008/КП-011, ТЗ §5),
   поэтому композиция подключает реальный драйвер `createDeviceDb()` и репозитории
   `Sqlite*Repository` (contracts §4). Инициализация асинхронна: приложение монтируется
   сразу, а БД открывается при первом обращении к данным. Сбой открытия/миграции не
   скрывается — экран S1 показывает состояние «Ошибка» с кнопкой «Повторить»
   (T-15..T-17), а повторный запрос повторяет попытку инициализации (contracts §6).
   ========================================================================= */

/** Имя файла локальной БД в app-private storage. [runtime §6] */
const DEVICE_DATABASE = 'moneymind';

/** Запущено ли приложение в нативной оболочке (Android/iOS), а не в браузере. */
function isNativePlatform() {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform()
    );
  } catch {
    return false;
  }
}

/**
 * Поднимает хранилище устройства: открывает БД, применяет миграции и собирает репозитории
 * счётов, подтверждений, категорий и настроек уведомлений над **одним** соединением.
 * [contracts §4; data-model ИН-002 §2; ЗД-002/ЗД-010]
 *
 * `createDeviceStorage()` (ЗД-008) отдаёт базовые репозитории, но не раскрывает соединение и
 * не знает о `NOTIFICATION_SETTINGS`; `device-storage.ts` не входит в область ЗД-010, поэтому
 * композиция корня приложения собирает тот же стек сама — с единым соединением, чтобы настройки
 * уведомлений жили в той же локальной БД и переживали перезапуск [ТР-006, ТР-007].
 */
async function openDeviceStorage() {
  const [
    { createDeviceDb },
    { migrate, SCHEMA_VERSION },
    { SqliteAccountRepository },
    { SqliteConfirmationRepository },
    { SqliteCategoryRepository },
    { SqliteNotificationSettingsRepository },
  ] = await Promise.all([
    import('../data/sqlite-device-driver.ts'),
    import('../data/migrations.ts'),
    import('../data/account-repository.ts'),
    import('../data/confirmation-repository.ts'),
    import('../data/category-repository.ts'),
    import('../data/notification-settings-repository.ts'),
  ]);

  const db = await createDeviceDb({ database: DEVICE_DATABASE, version: SCHEMA_VERSION });
  await migrate(db);
  return {
    accounts: new SqliteAccountRepository(db),
    confirmations: new SqliteConfirmationRepository(db),
    categories: new SqliteCategoryRepository(db),
    notificationSettings: new SqliteNotificationSettingsRepository(db),
    close: () => db.close(),
  };
}

/**
 * Оборачивает фабрику хранилища в ленивые репозитории контракта §4.
 *
 * Первый вызов метода инициализирует хранилище; при успехе результат кэшируется, при
 * ошибке отклонённый промис сбрасывается — следующий вызов повторяет инициализацию
 * (кнопка «Повторить» на S1). Такой прокси сохраняет синхронную композицию `createApp`,
 * не блокируя монтирование экрана нативным открытием БД.
 *
 * @param {() => Promise<object>} create — фабрика `{accounts, confirmations, close}`.
 */
function createDeferredRepositories(create) {
  let storage = null;
  let pending = null;

  function resolve() {
    if (storage) return Promise.resolve(storage);
    if (!pending) {
      pending = Promise.resolve()
        .then(create)
        .then((created) => {
          storage = created;
          pending = null;
          return created;
        })
        .catch((error) => {
          pending = null;
          throw error;
        });
    }
    return pending;
  }

  function delegate(namespace, methods) {
    const repository = {};
    for (const method of methods) {
      repository[method] = async (...args) => {
        const resolved = await resolve();
        return resolved[namespace][method](...args);
      };
    }
    return repository;
  }

  return {
    accounts: delegate('accounts', ['list', 'get', 'create', 'update', 'delete']),
    confirmations: delegate('confirmations', [
      'listByPeriod',
      'isConfirmed',
      'confirm',
      'clearForAccount',
    ]),
    categories: delegate('categories', [
      'list',
      'create',
      'rename',
      'remove',
      'countAccountsByCategory',
    ]),
    notificationSettings: delegate('notificationSettings', ['get', 'upsert']),
    /** Закрывает соединение с локальной БД, если оно открыто. */
    async dispose() {
      if (!storage) return;
      const current = storage;
      storage = null;
      pending = null;
      await current.close();
    },
  };
}

/** Выбирает хранилище по среде запуска: нативное устройство, инъекция или память. */
function selectRepositories() {
  const injected = typeof window !== 'undefined' ? window.__MM_REPOSITORIES__ : null;
  if (injected) return injected;
  if (isNativePlatform()) return createDeferredRepositories(openDeviceStorage);
  return createMemoryRepositories((typeof window !== 'undefined' && window.__MM_SEED__) || {});
}

/* =========================================================================
   Нативный мост внешней навигации — ЗД-021/ЗД-029.
   -------------------------------------------------------------------------
   `PaymentOpener` (ЗД-022) зависит от порта `ExternalNavigation` (F-02). На
   устройстве порт поднимается поверх Capacitor-плагина `ExternalNavigationPlugin`
   (`createExternalNavigation`); в браузере и тестах подставляется
   `window.__MM_NAVIGATION__` (как `__MM_REPOSITORIES__`). Загрузка моста асинхронна,
   поэтому обёртка резолвит его лениво при первом вызове, не блокируя монтирование.
   ========================================================================= */

/**
 * Ленивая обёртка порта `ExternalNavigation`: реализация создаётся при первом вызове
 * и кэшируется; сбой создания не кэшируется — следующий вызов повторяет попытку.
 * @param {() => Promise<object>} load — фабрика порта (`createExternalNavigation`).
 */
function createLazyNavigation(load) {
  let navigation = null;
  let pending = null;

  function resolve() {
    if (navigation) return Promise.resolve(navigation);
    if (!pending) {
      pending = Promise.resolve()
        .then(load)
        .then((created) => {
          navigation = created;
          pending = null;
          return created;
        })
        .catch((error) => {
          pending = null;
          throw error;
        });
    }
    return pending;
  }

  return {
    openUrl: async (url) => (await resolve()).openUrl(url),
    launchApp: async (appId) => (await resolve()).launchApp(appId),
    listBanks: async () => (await resolve()).listBanks(),
    openBank: async (bankId, value) => (await resolve()).openBank(bankId, value),
    listInstalledApps: async () => (await resolve()).listInstalledApps(),
  };
}

/** Выбирает порт навигации: инъекция (тесты/предпросмотр) или нативный мост. */
function selectNavigation() {
  const injected = typeof window !== 'undefined' ? window.__MM_NAVIGATION__ : null;
  if (injected) return injected;
  return createLazyNavigation(createExternalNavigation);
}

/* =========================================================================
   Адаптер уведомлений платформы — ЗД-005/ЗД-010.
   -------------------------------------------------------------------------
   `NotificationGateway` поднимается поверх плагина `@capacitor/local-notifications`
   (`createNotificationGateway`, динамический импорт только на устройстве). В тестах и
   предпросмотре адаптер подставляется точкой `window.__MM_NOTIFICATION_GATEWAY__`
   (как `__MM_NAVIGATION__`): объект порта либо фабрика, возвращающая его. Недоступность
   плагина не роняет приложение — композиция уведомлений просто не поднимается (contracts §7).
   ========================================================================= */

/** Выбирает адаптер уведомлений: инъекция (тесты/предпросмотр) или нативный мост. */
async function openNotificationGateway() {
  const injected = typeof window !== 'undefined' ? window.__MM_NOTIFICATION_GATEWAY__ : null;
  if (injected) return typeof injected === 'function' ? injected() : injected;
  return createNotificationGateway();
}

/** Настройки уведомлений: репозиторий из хранилища либо безопасный in-memory запас. [ЗД-006/ЗД-010] */
function resolveNotificationSettingsRepository(repositories) {
  if (repositories && repositories.notificationSettings) return repositories.notificationSettings;
  // Хранилище без singleton-настроек (внешняя подстановка): не роняем сервис настроек,
  // работаем на значениях по умолчанию в памяти до записи.
  let stored = null;
  return {
    async get() {
      return stored ? { ...stored } : { ...DEFAULT_NOTIFICATION_SETTINGS };
    },
    async upsert(next) {
      stored = { ...next };
    },
  };
}

/* =========================================================================
   «О приложении» — версия сборки.
   -------------------------------------------------------------------------
   По нажатию кнопки «О приложении» (S1) экран читает описание сборки через
   контекст (`aboutBuild`): `App.getInfo()` (@capacitor/app) → { name, version,
   build }. В веб-предпросмотре и e2e плагин не реализован (`getInfo` отклоняется) —
   `info` = null без падения, экран показывает fallback «версия недоступна (web)».
   Точка подстановки `window.__MM_APP_INFO__` (как `__MM_EXIT__`) позволяет сквозной
   проверке наблюдать нативный сценарий.
   ========================================================================= */

/** Инфо о сборке через `App.getInfo()`; недоступность плагина (web) → null. */
async function readAppInfo() {
  const injected = typeof window !== 'undefined' ? window.__MM_APP_INFO__ : null;
  if (injected) return injected;
  try {
    const info = await CapacitorApp.getInfo();
    if (info && typeof info === 'object' && typeof info.version === 'string' && info.version) {
      return info;
    }
  } catch {
    /* плагин не реализован в среде предпросмотра — версия недоступна */
  }
  return null;
}

/**
 * Описание сборки для диалога «О приложении».
 * @returns {Promise<{info: object|null}>} — данные версии.
 */
export async function aboutBuild() {
  return { info: await readAppInfo() };
}

/* =========================================================================
   Завершение приложения по «назад» на S1 — ЗД-014 (дефект ДФ-002).
   ========================================================================= */

/**
 * Завершает приложение на устройстве через `App.exitApp()` (`@capacitor/app`).
 *
 * На нативном устройстве закрывает приложение. В web-предпросмотре плагин не
 * реализован (вызов отклоняется), поэтому он обёрнут в guard и не влияет на UI.
 * Точка подстановки `window.__MM_EXIT__` (как `__MM_SEED__`/`__MM_NOW__`) позволяет
 * сквозной проверке наблюдать запрос выхода, не завершая вкладку браузера.
 * [ТР-007/КП-007; adr/001; ДФ-002]
 */
function exitApplication() {
  const injected = typeof window !== 'undefined' ? window.__MM_EXIT__ : null;
  if (typeof injected === 'function') {
    injected();
    return;
  }
  try {
    const result = CapacitorApp.exitApp();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    /* плагин недоступен в среде предпросмотра — приложение остаётся открытым */
  }
}

/* =========================================================================
   Роутер экранов S1..S4 (UI-спецификация §2)
   ========================================================================= */

/** Хэш-маршруты экранов. Экраны S2..S4 регистрирует ЗД-007; S5 — ЗД-029. */
const ROUTES = {
  home: '#/',
  create: '#/new',
  edit: '#/edit',
  success: '#/done',
  categories: '#/categories',
  settings: '#/settings',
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
  if (value.startsWith('#/categories')) return { name: 'categories', params: {} };
  if (value.startsWith('#/settings')) return { name: 'settings', params: {} };
  return { name: 'home', params: {} };
}

/**
 * Создаёт приложение: композиция сервисов и роутер экранов.
 *
 * @param {object} options
 * @param {HTMLElement} options.root — точка монтирования (`#app`).
 * @param {{accounts: object, confirmations: object, categories?: object}} options.repositories — контракты §4.
 * @param {Date|string|number} [options.now] — момент для определения периода.
 * @returns {{register: Function, navigate: Function, show: Function, services: object, mount: Function}}
 */
export function createApp({ root, repositories, now = new Date() }) {
  const monthView = new LocalMonthViewService({
    accounts: repositories.accounts,
    confirmations: repositories.confirmations,
    categories: repositories.categories,
  });
  const confirmation = new LocalConfirmationService(repositories.confirmations);
  const account = new AccountServiceImpl(repositories.accounts);
  const category = new LocalCategoryService(repositories.categories);
  // Нативный мост (ЗД-021) и диспетчер открытия способа оплаты (ЗД-022): единая
  // композиция для экранов S1 (стрелка/CHOOSE) и S2/S3 (PICK). [РШ-001, ЗД-029]
  const navigation = selectNavigation();
  const paymentOpener = new LocalPaymentOpener(navigation);

  // --- Уведомления ИН-002 (ЗД-010): настройки, планировщик и адаптер платформы. ------------------
  // Сервис настроек — единственный путь чтения/записи NOTIFICATION_SETTINGS; обёртка дополнительно
  // инициирует пересборку расписания после успешного сохранения (`onSettingsChanged`, contracts §5).
  const notificationSettingsService = new LocalNotificationSettingsService(
    resolveNotificationSettingsRepository(repositories),
  );
  /** Инициируется после готовности планировщика; вызывается из `settings.save`. */
  let settingsChangedHandler = null;
  const settings = {
    get: () => notificationSettingsService.get(),
    save: async (input) => {
      const result = await notificationSettingsService.save(input);
      if (result && result.ok === true && typeof settingsChangedHandler === 'function') {
        // Пересборка не блокирует закрытие окна; сбой повторится на следующем событии (contracts §7).
        Promise.resolve().then(() => settingsChangedHandler()).catch(() => {});
      }
      return result;
    },
  };

  // Адаптер платформы создаётся асинхронно (динамический импорт плагина). До готовности фасады
  // `scheduler`/`reschedule` ждут — UI не блокируется, экраны получают стабильные методы.
  let notificationGateway = null;
  const schedulerReady = (async () => {
    try {
      const gateway = await openNotificationGateway();
      if (!gateway) return null;
      notificationGateway = gateway;
      return new LocalNotificationScheduler({ settings, monthView, gateway });
    } catch {
      // Плагин недоступен (web/предпросмотр) — уведомления не поднимаются; UI работает. [contracts §7]
      return null;
    }
  })();

  /** Фасад планировщика: методы доступны сразу, выполняются после готовности адаптера. */
  const scheduler = {
    reschedule: () => schedulerReady.then((s) => (s ? s.reschedule() : undefined)),
    cancelForAccount: (accountId, period) =>
      schedulerReady.then((s) => (s ? s.cancelForAccount(accountId, period) : undefined)),
    onSettingsChanged: () => schedulerReady.then((s) => (s ? s.onSettingsChanged() : undefined)),
  };
  settingsChangedHandler = () => scheduler.onSettingsChanged();

  /** Целевой счёт перехода из уведомления: подсветка на S1 (РШ-008, ТР-010). */
  let pendingTargetAccountId = null;

  const context = {
    period: periodOf(now),
    now: now instanceof Date ? now : new Date(now),
    monthView,
    confirmation,
    account,
    // CategoryService под единым сервисом: `category` — экраны S2/S3/D3 и S5,
    // `categories` — главный экран S1 (чип и фильтр). [ЗД-008, ЗД-009, ЗД-010, ЗД-026]
    category,
    categories: category,
    // Диспетчер способа оплаты и порт нативного моста — для S1/S2/S3. [ЗД-022, ЗД-029]
    paymentOpener,
    navigation,
    // Настройки уведомлений (окно S2, ЗД-009) и планировщик (S1 — отмена после подтверждения,
    // ЗД-007/ЗД-008). [ЗД-010]
    settings,
    scheduler,
    // «О приложении» (S1): версия сборки. [ДФ-002/003/004]
    aboutBuild,
    navigate,
  };

  /** @type {Map<string, (el: HTMLElement, ctx: object) => unknown>} */
  const screens = new Map();

  /** Регистрирует экран по имени маршрута. ЗД-007 добавляет create/edit/success; ЗД-029 — categories; ЗД-010 — settings. */
  function register(name, mount) {
    screens.set(name, mount);
    return api;
  }

  /** Показывает экран: очищает точку монтирования и вызывает его mount. */
  function show(name, params = {}) {
    // Окно настроек S2 — модальный слой поверх S1 (РШ-001/КП-008): точка монтирования не
    // очищается, главный экран остаётся позади открытого окна.
    if (name === 'settings') {
      const mountSettingsScreen = screens.get('settings');
      if (mountSettingsScreen) mountSettingsScreen(root, { ...context, params });
      return api;
    }
    let effective = params;
    if (name === 'home' && pendingTargetAccountId !== null) {
      effective = { ...params, targetAccountId: pendingTargetAccountId };
    }
    pendingTargetAccountId = null;
    const mount = screens.get(name) || screens.get('home');
    if (!mount) return api;
    root.replaceChildren();
    mount(root, { ...context, params: effective });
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

  /**
   * Единый обработчик «назад» (S1–S4, D1) — ЗД-014.
   *
   * Сюда направляется событие `backButton` (плагин `@capacitor/app`) и логика
   * перехода верхней панели. D1 закрывает диалог; S2/S3/S4 ведут на S1; на S1
   * «назад» (кнопка в приложении и системная) завершает приложение через
   * `App.exitApp()`, тост не показывается. Инвариант: `App.exitApp()` вызывается
   * только на S1 — на остальных экранах приложение не завершается.
   * [ТР-004..ТР-007 / КП-004..КП-007; UI-спецификация §3; adr/001; ДФ-002]
   *
   * @returns {object} api — для цепочки вызовов.
   */
  function back() {
    // Окно настроек S2 — отдельный модальный слой: закрываем его и возвращаемся на S1 (РШ-001).
    const settingsDialog = typeof document !== 'undefined'
      ? document.querySelector('dialog.mm-settings[open]')
      : null;
    if (settingsDialog) {
      settingsDialog.close();
      navigate('home');
      return api;
    }

    // D1 (модальный диалог поверх S3): снимаем верхний слой, остаёмся на предыдущем экране.
    const dialog = typeof document !== 'undefined' ? document.querySelector('dialog[open]') : null;
    if (dialog) {
      dialog.close();
      toast('info', 'Диалог закрыт', 'Приложение не закрыто — вы остаётесь на экране счёта.');
      return api;
    }

    const { name } = parseRoute();
    if (name === 'home') {
      // S1: «назад» (кнопка в приложении и системная) завершает приложение; тост не показывается.
      exitApplication();
      return api;
    }

    // S2/S3/S4: переход на главный экран S1.
    navigate('home');
    return api;
  }

  /** Проверяет, что целевой счёт существует (валидация extra уведомления, TM-E1). */
  async function accountExists(id) {
    try {
      const repo = repositories.accounts;
      if (!repo || typeof repo.get !== 'function') return false;
      return Boolean(await repo.get(id));
    } catch {
      // Недоступность хранилища: подсветку не применяем, S1 открывается без неё.
      return false;
    }
  }

  /**
   * Открывает S1 со списком неоплаченных и подсвечивает целевой счёт перехода из уведомления.
   * `targetAccountId` валидируется: неизвестный счёт не подсвечивается [ТР-010, РШ-008; contracts §4].
   */
  async function openTargetAccount(targetAccountId) {
    if (typeof targetAccountId !== 'string' || targetAccountId === '') return;
    const valid = await accountExists(targetAccountId);
    pendingTargetAccountId = valid ? targetAccountId : null;
    if (parseRoute().name === 'home') show('home');
    else location.hash = ROUTES.home;
  }

  /** Холодный старт: приложение запущено тапом по уведомлению — открыть S1 с подсветкой. [contracts §4] */
  async function consumeLaunchAction() {
    if (!notificationGateway) return;
    try {
      const targetAccountId = await notificationGateway.consumeLaunchAction();
      if (typeof targetAccountId === 'string' && targetAccountId !== '') {
        await openTargetAccount(targetAccountId);
      }
    } catch {
      /* нет отложенного действия запуска — открывается S1 без подсветки */
    }
  }

  // Экраны: S1 — ЗД-006; S2 (создание), S3 (правка), S4 (успех) — ЗД-007; S5 — ЗД-026; S2-настройки — ЗД-009.
  const api = {
    register,
    navigate,
    show,
    mount,
    back,
    /** Пересборка расписания по событию приложения (старт/возврат). [ЗД-010] */
    reschedule: () => scheduler.reschedule(),
    services: {
      monthView,
      confirmation,
      account,
      category,
      paymentOpener,
      navigation,
      settings,
      scheduler,
    },
    context,
  };
  register('home', (el, ctx) => mountHome(el, ctx));
  register('create', (el, ctx) => mountAccountForm(el, { ...ctx, mode: 'create' }));
  register('edit', (el, ctx) => mountAccountForm(el, { ...ctx, mode: 'edit' }));
  register('success', (el, ctx) => mountSuccess(el, ctx));
  register('categories', (el, ctx) => mountCategories(el, ctx));
  register('settings', (el, ctx) => mountSettings(el, ctx));

  // Действие по тапу уведомления и холодный старт: открыть S1 с подсветкой целевого счёта
  // (ТР-010, КП-010). Подписка ставится, когда адаптер готов; ошибки адаптера не роняют
  // приложение. До готовности вызовов не происходит.
  schedulerReady
    .then((readyScheduler) => {
      if (!readyScheduler || !notificationGateway) return undefined;
      try {
        notificationGateway.onAction((targetAccountId) => {
          void openTargetAccount(targetAccountId);
        });
      } catch {
        /* адаптер без действий по уведомлению — подписка не ставится */
      }
      return consumeLaunchAction();
    })
    .catch(() => {});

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
   Bootstrap приложения
   -------------------------------------------------------------------------
   Среда: нативное устройство Capacitor → локальное хранилище SQLite (ЗД-008);
   браузер → `window.__MM_REPOSITORIES__` (если задано) или in-memory (`window.__MM_SEED__`).
   Момент: `window.__MM_NOW__` — иначе «сейчас». Точки подстановки используются
   предпросмотром и сквозной проверкой в браузере.
   ========================================================================= */
function bootstrap() {
  inlineIcons();

  const repositories = selectRepositories();
  const now = (typeof window !== 'undefined' && window.__MM_NOW__) || new Date();
  const root = document.getElementById('app');

  const app = createApp({ root, repositories, now });
  app.mount();

  // Пересборка расписания напоминаний на старте приложения [ТР-001, ЗД-010].
  void app.reschedule();
  // Возврат в приложение (WebView снова виден) — пересборка расписания [ЗД-010].
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void app.reschedule();
  });

  window.addEventListener('hashchange', () => app.mount());
  window.mmApp = app;
  // Единый обработчик «назад» доступен для предпросмотра и тестов. [ЗД-014]
  window.mmBack = () => app.back();

  // Системная кнопка «назад» устройства (Android): направляем `backButton`
  // (@capacitor/app) в единый маршрутизатор. На web-платформе событие не
  // возникает — обработчик остаётся доступен через `window.mmApp.back`. [adr/001]
  try {
    const listener = CapacitorApp.addListener('backButton', () => app.back());
    if (listener && typeof listener.catch === 'function') listener.catch(() => {});
  } catch {
    /* плагин недоступен в среде предпросмотра — навигация идёт через window.mmApp.back */
  }

  // Возврат в приложение на устройстве: пересборка расписания напоминаний [ЗД-010].
  try {
    const resume = CapacitorApp.addListener('resume', () => { void app.reschedule(); });
    if (resume && typeof resume.catch === 'function') resume.catch(() => {});
  } catch {
    /* плагин недоступен в среде предпросмотра — пересборка идёт по visibilitychange */
  }

  // Освобождаем соединение с локальной БД при выгрузке WebView (мобильный сценарий).
  window.addEventListener('pagehide', () => {
    if (typeof repositories.dispose === 'function') repositories.dispose();
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}
