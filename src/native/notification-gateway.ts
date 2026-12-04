/**
 * NotificationGateway — адаптер платформы над `@capacitor/local-notifications` (ЗД-005, ИН-002).
 *
 * Единственная точка взаимодействия с планировщиком уведомлений ОС. Сервисы домена (ЗД-007,
 * ЗД-008) зависят от порта `NotificationGateway`, а не от плагина, поэтому в unit-тестах мост
 * заменяется фейком, а на устройстве — реализацией поверх плагина. Контракт — api/contracts.md §4.
 *
 * Свойства:
 * - **Офлайн** (ТР-016, КП-016): срабатывания ставятся локально в планировщик ОС (`schedule`),
 *   сети и push нет; момент передаётся как `Date` (плагин разбирает `at` как ISO-строку).
 * - **Разрешение на уведомления** (ТР-017, КП-017): без выданного разрешения `schedule` не ставит
 *   ни одного срабатывания — напоминаний нет.
 * - **Точность** (ТР-018, КП-018): срабатывания ставятся точным будильником (`allowWhileIdle: true`);
 *   при отказе/отзыве разрешения на точные будильники плагин сам деградирует до неточных
 *   (`LocalNotificationManager.setExactIfPossible`), а адаптер страхует повтор без `allowWhileIdle`
 *   при исключении — напоминание всё равно приходит (adr/005, остаточный риск TM-D2).
 * - **Приватность** (ТР-014/ТР-015, adr/004): урезанное представление `publicBody` (только названия,
 *   без суммы) передаётся в `extra` каждой нотификации — его использует минимальная нативная
 *   адаптация для версии на заблокированном экране; `body` (шторка) суммой управляет презентер.
 * - **Идемпотентность**: ключ срабатывания (`key`) детерминированно отображается в 32-битный `id`
 *   нотификации, поэтому повторная `schedule`/`cancel` по тому же ключу действует на ту же запись;
 *   `cancel` идемпотентна.
 * - **Действие по тапу**: `onAction` доставляет `targetAccountId` из `extra`; при холодном старте
 *   плагин шлёт удержанное событие `localNotificationActionPerformed` (BridgeActivity вызывает
 *   `onNewIntent(getIntent())` ещё в `onCreate`), которое захватывается до регистрации `onAction`
 *   и отдаётся один раз через `consumeLaunchAction`. `targetAccountId` проверяется на непустую строку;
 *   существование счёта и принадлежность периоду валидирует потребитель (ЗД-008).
 *
 * Граница проверки. Android SDK/эмулятор в этой среде отсутствуют: фактическая доставка,
 * точность и поверхность заблокированного экрана на устройстве здесь **не воспроизводятся**
 * (ручная приёмка H6, КП-016…КП-018). Проверяются поведение TS-обёртки над подменяемым мостом и
 * источники политики (package.json, AndroidManifest.xml).
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §4; runtime.md §1–§4; adr/004, adr/005;
 * docs/tree.yaml (ЗД-005, КП-016…КП-019).
 */
import type {
  PendingReminder,
  PermissionState,
  ReminderSpec,
} from '../domain/notification-types.ts';

/** Идентификатор канала уведомлений-напоминаний (Android 8+). [runtime §4.1] */
export const REMINDER_CHANNEL_ID = 'mm_reminders';
/** Человекочитаемое имя канала (видно в настройках ОС). */
export const REMINDER_CHANNEL_NAME = 'Напоминания';
/** Пояснение к каналу. */
export const REMINDER_CHANNEL_DESCRIPTION = 'Напоминания об оплате и поступлении по счетам';
/** Уровень важности канала: IMPORTANCE_HIGH — напоминание заметно пользователю. [runtime §4.1] */
const REMINDER_CHANNEL_IMPORTANCE = 4;

/** Контракт `NotificationGateway` — порт платформы уведомлений. [contracts §4] */
export interface NotificationGateway {
  /** Текущее состояние разрешения на уведомления. */
  checkPermission(): Promise<PermissionState>;
  /** Запрос разрешения у пользователя (Android 13+). */
  requestPermission(): Promise<'granted' | 'denied'>;
  /** Создание канала уведомлений (Android 8+); идемпотентно. */
  ensureChannel(): Promise<void>;
  /** Уже запланированные срабатывания (для сверки с оркестратором). */
  listPending(): Promise<PendingReminder[]>;
  /** Поставить/переставить срабатывания (сверка по `key`). */
  schedule(specs: ReminderSpec[]): Promise<void>;
  /** Отменить срабатывания по ключам; идемпотентно. */
  cancel(keys: string[]): Promise<void>;
  /** Действие по уведомлению (тап). Возвращает функцию отписки. */
  onAction(cb: (targetAccountId: string) => void): () => void;
  /** Целевой счёт при холодном старте (приложение запущено тапом), иначе `null`. */
  consumeLaunchAction(): Promise<string | null>;
}

/** Описание канала уведомлений для моста. [runtime §4.1] */
export interface NotificationChannel {
  id: string;
  name: string;
  description?: string;
  importance?: number;
  vibration?: boolean;
}

/**
 * Срабатывание, ставимое в планировщик ОС. `schedule.at` — момент времени (плагин ждёт дату),
 * `allowWhileIdle` — точный будильник; `extra` несёт ключ, момент, целевой счёт и `publicBody`.
 */
export interface ScheduledNotification {
  id: number;
  title: string;
  body: string;
  channelId: string;
  schedule: { at: Date; allowWhileIdle: boolean };
  extra: { key: string; at: number; targetAccountId: string; publicBody: string };
}

/** Handle слушателя событий плагина Capacitor. */
export interface ListenerHandle {
  remove(): void | Promise<void>;
}

/**
 * Минимальная форма нативного плагина `@capacitor/local-notifications`. Структурно совместима с
 * объектом Capacitor, поэтому реализацию можно подставить в тестах без нативного слоя (фейк).
 */
export interface LocalNotificationsBridge {
  checkPermissions(): Promise<unknown>;
  requestPermissions(): Promise<unknown>;
  createChannel(channel: NotificationChannel): Promise<unknown>;
  getPending(): Promise<unknown>;
  schedule(options: { notifications: ScheduledNotification[] }): Promise<unknown>;
  cancel(options: { notifications: Array<{ id: number }> }): Promise<unknown>;
  addListener(
    eventName: 'localNotificationActionPerformed',
    listener: (payload: unknown) => void,
  ): Promise<ListenerHandle>;
}

/**
 * Детерминированное отображение строкового ключа срабатывания в 32-битный идентификатор
 * нотификации (1…2147483647) — FNV-1a. Повторный вызов для того же ключа даёт тот же `id`,
 * поэтому `schedule`/`cancel` действуют на одну и ту же запись планировщика (идемпотентность).
 */
export function notificationIdFor(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) % 2_147_483_647) + 1;
}

/** Приводит состояние разрешения плагина к контрактному `PermissionState`; неизвестное — `prompt`. */
function toPermissionState(value: unknown): PermissionState {
  if (value === 'granted' || value === 'denied' || value === 'prompt') {
    return value;
  }
  return 'prompt';
}

/** Извлекает `display` из ответа плагина `checkPermissions`/`requestPermissions`. */
function permissionDisplay(raw: unknown): unknown {
  return raw !== null && typeof raw === 'object' ? (raw as { display?: unknown }).display : undefined;
}

/**
 * Извлекает целевой счёт из payload действия: `notification.extra.targetAccountId` (шторка/холодный
 * старт) либо `extra.targetAccountId` (плоский payload). Непустая строка, иначе `null` (TM-E1).
 */
function extractTargetAccountId(payload: unknown): string | null {
  if (payload === null || typeof payload !== 'object') return null;
  const action = payload as { notification?: unknown };
  const source = action.notification !== undefined && action.notification !== null
    ? action.notification
    : payload;
  const extra = (source as { extra?: unknown }).extra;
  if (extra === null || typeof extra !== 'object') return null;
  const id = (extra as { targetAccountId?: unknown }).targetAccountId;
  return typeof id === 'string' && id !== '' ? id : null;
}

/** Приводит произвольное представление момента к epoch ms или `null`, если распознать нельзя. */
function toEpoch(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) {
    const at = value.getTime();
    return Number.isFinite(at) ? at : null;
  }
  if (typeof value === 'string') {
    const at = Date.parse(value);
    return Number.isNaN(at) ? null : at;
  }
  return null;
}

/** Нормализует срабатывания из `getPending`: только записи с ключом и моментом, без дублей. */
function toPendingReminders(raw: unknown): PendingReminder[] {
  const list = (raw as { notifications?: unknown } | null)?.notifications;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const result: PendingReminder[] = [];
  for (const item of list) {
    if (item === null || typeof item !== 'object') continue;
    const record = item as { extra?: unknown; schedule?: unknown };
    const extra = record.extra !== null && typeof record.extra === 'object'
      ? (record.extra as { key?: unknown; at?: unknown })
      : undefined;
    const key = extra?.key;
    if (typeof key !== 'string' || key === '' || seen.has(key)) continue;
    const schedule = record.schedule as { at?: unknown } | undefined;
    const at = toEpoch(extra?.at) ?? toEpoch(schedule?.at);
    if (at === null) continue;
    seen.add(key);
    result.push({ key, at });
  }
  return result;
}

/** Проверяет, пригодно ли срабатывание для постановки (иначе пропускается, без падения). */
function isValidSpec(spec: ReminderSpec): boolean {
  return (
    typeof spec.key === 'string' &&
    spec.key !== '' &&
    typeof spec.at === 'number' &&
    Number.isFinite(spec.at) &&
    typeof spec.targetAccountId === 'string' &&
    spec.targetAccountId !== '' &&
    typeof spec.title === 'string' &&
    typeof spec.body === 'string' &&
    typeof spec.publicBody === 'string'
  );
}

/** Преобразует доменное срабатывание в запрос планировщика ОС (точный будильник, канал, extra). */
function toScheduledNotification(spec: ReminderSpec): ScheduledNotification {
  return {
    id: notificationIdFor(spec.key),
    title: spec.title,
    body: spec.body,
    channelId: REMINDER_CHANNEL_ID,
    schedule: { at: new Date(spec.at), allowWhileIdle: true },
    extra: {
      key: spec.key,
      at: spec.at,
      targetAccountId: spec.targetAccountId,
      publicBody: spec.publicBody,
    },
  };
}

/** Реализация `NotificationGateway` поверх нативного моста (`LocalNotificationsBridge`). */
export class NativeNotificationGateway implements NotificationGateway {
  private readonly bridge: LocalNotificationsBridge;
  /** Подписчик `onAction` (тап по уведомлению, когда приложение активно). */
  private actionHandler: ((targetAccountId: string) => void) | null = null;
  /** Захваченное действие запуска (холодный старт), выдаётся один раз. */
  private launchAction: string | null = null;
  private launchConsumed = false;
  /** Готовность слушателя действий: ждать перед выдачей действия холодного старта. */
  private readonly listenerReady: Promise<void>;

  constructor(bridge: LocalNotificationsBridge) {
    this.bridge = bridge;
    this.listenerReady = this.registerActionListener();
  }

  /**
   * Регистрирует один постоянный слушатель действий. Плагин шлёт удержанное событие при холодном
   * старте, поэтому слушатель ставится сразу: если `onAction` ещё не подписан, действие копится для
   * `consumeLaunchAction`. Недоступность плагина не роняет приложение.
   */
  private registerActionListener(): Promise<void> {
    try {
      return Promise.resolve(
        this.bridge.addListener('localNotificationActionPerformed', (payload) => this.handleAction(payload)),
      )
        .then(() => undefined)
        .catch(() => undefined);
    } catch {
      return Promise.resolve();
    }
  }

  private handleAction(payload: unknown): void {
    const targetAccountId = extractTargetAccountId(payload);
    if (targetAccountId === null) return;
    if (this.actionHandler !== null) {
      this.actionHandler(targetAccountId);
      return;
    }
    // Действие до подписки `onAction` — это запуск приложения тапом (холодный старт).
    if (!this.launchConsumed && this.launchAction === null) {
      this.launchAction = targetAccountId;
    }
  }

  async checkPermission(): Promise<PermissionState> {
    try {
      return toPermissionState(permissionDisplay(await this.bridge.checkPermissions()));
    } catch {
      // Плагин недоступен — разрешения нет: безопасное состояние (напоминаний не ставим).
      return 'denied';
    }
  }

  async requestPermission(): Promise<'granted' | 'denied'> {
    try {
      return permissionDisplay(await this.bridge.requestPermissions()) === 'granted'
        ? 'granted'
        : 'denied';
    } catch {
      return 'denied';
    }
  }

  async ensureChannel(): Promise<void> {
    try {
      await this.bridge.createChannel({
        id: REMINDER_CHANNEL_ID,
        name: REMINDER_CHANNEL_NAME,
        description: REMINDER_CHANNEL_DESCRIPTION,
        importance: REMINDER_CHANNEL_IMPORTANCE,
        vibration: true,
      });
    } catch {
      // Канал — best-effort: недоступность плагина не должна ронять приложение.
    }
  }

  async listPending(): Promise<PendingReminder[]> {
    try {
      return toPendingReminders(await this.bridge.getPending());
    } catch {
      // Недоступный планировщик — пустой набор: оркестратор перепланирует на следующем событии.
      return [];
    }
  }

  async schedule(specs: ReminderSpec[]): Promise<void> {
    const notifications = specs.filter(isValidSpec).map(toScheduledNotification);
    if (notifications.length === 0) return;
    // КП-017/ТР-017: без выданного разрешения срабатывания не ставятся.
    if ((await this.checkPermission()) !== 'granted') return;
    try {
      await this.bridge.schedule({ notifications });
    } catch {
      // ADR-005: деградация при отказе точных будильников — повтор без allowWhileIdle (неточный,
      // но всё равно сработает). Если и он не удался — ошибку гасит оркестратор (contracts §7).
      await this.bridge.schedule({
        notifications: notifications.map((notification) => ({
          ...notification,
          schedule: { ...notification.schedule, allowWhileIdle: false },
        })),
      });
    }
  }

  async cancel(keys: string[]): Promise<void> {
    const ids = [
      ...new Set(keys.filter((key) => typeof key === 'string' && key !== '').map(notificationIdFor)),
    ];
    if (ids.length === 0) return;
    try {
      await this.bridge.cancel({ notifications: ids.map((id) => ({ id })) });
    } catch {
      // Идемпотентно: недоступность плагина не роняет приложение, отмена повторится.
    }
  }

  onAction(cb: (targetAccountId: string) => void): () => void {
    this.actionHandler = cb;
    return () => {
      if (this.actionHandler === cb) {
        this.actionHandler = null;
      }
    };
  }

  async consumeLaunchAction(): Promise<string | null> {
    await this.listenerReady;
    this.launchConsumed = true;
    const targetAccountId = this.launchAction;
    this.launchAction = null;
    return targetAccountId;
  }
}

/** Загрузчик нативного моста. Точка подмены для тестов и для композиции приложения. */
export type NotificationBridgeLoader = () => Promise<LocalNotificationsBridge>;

/**
 * Оборачивает объект плагина в обычный адаптер с методами порта (без свойства `then`).
 *
 * Прокси `registerPlugin` ведёт себя как «thenable»: обращение к любому свойству, включая `then`,
 * отдаёт обёртку метода плагина. Возврат такого прокси из `async`-функции приводит к ассимиляции
 * промиса (`proxy.then(resolve, reject)`), колбэки не вызываются и промис зависает навсегда.
 * Адаптер с явными методами (без `then`) разрывает ассимиляцию. Контракт порта не меняется.
 */
export function wrapBridge(plugin: LocalNotificationsBridge): LocalNotificationsBridge {
  return {
    checkPermissions: () => plugin.checkPermissions(),
    requestPermissions: () => plugin.requestPermissions(),
    createChannel: (channel) => plugin.createChannel(channel),
    getPending: () => plugin.getPending(),
    schedule: (options) => plugin.schedule(options),
    cancel: (options) => plugin.cancel(options),
    addListener: (eventName, listener) => plugin.addListener(eventName, listener),
  };
}

/**
 * Загрузчик по умолчанию: динамический импорт `@capacitor/local-notifications` выполняется только
 * на устройстве, поэтому модуль остаётся загружаемым в среде без нативного слоя, а прокси плагина
 * проходит через `wrapBridge` (иначе промис зависает на `then`-ассимиляции).
 */
async function importBridge(): Promise<LocalNotificationsBridge> {
  const mod = (await import('@capacitor/local-notifications')) as {
    LocalNotifications: LocalNotificationsBridge;
  };
  return wrapBridge(mod.LocalNotifications);
}

/**
 * Создаёт адаптер платформы уведомлений. Возвращает `NativeNotificationGateway` (не thenable),
 * поэтому возврат из `async` безопасен; тесты подставляют загрузчик `loadBridge`.
 */
export async function createNotificationGateway(
  loadBridge: NotificationBridgeLoader = importBridge,
): Promise<NotificationGateway> {
  return new NativeNotificationGateway(await loadBridge());
}
