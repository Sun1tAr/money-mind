/**
 * Тесты адаптера платформы `NotificationGateway` — ЗД-005 (ИН-002).
 *
 * Трассировка КП:
 *  - КП-016 — напоминания без сети: срабатывание ставится локально в планировщик ОС;
 *  - КП-017 — нет разрешения на уведомления → срабатывания не ставятся;
 *  - КП-018 — точность: точный будильник (`allowWhileIdle`) и деградация до неточного при отказе;
 *  - КП-019 — платформа Android: объявлены зависимость плагина и разрешения; сетевых нет.
 *
 * Контроли: ТР-014/ТР-015, adr/004 — `publicBody` (без суммы) передаётся отдельным представлением;
 * ТР-016 — офлайн (сети/push нет); ТР-017 — доставка зависит от разрешения на уведомления;
 * ТР-018/adr/005 — точные будильники и деградация; TM-E1 — `targetAccountId` валидируется.
 *
 * Граница проверки. Android SDK/эмулятор в этой среде отсутствуют: фактическая доставка, точность
 * и поверхность заблокированного экрана на устройстве **не воспроизводятся** (ручная приёмка H6).
 * Проверяются поведение TS-обёртки над подменяемым мостом и источники политики (package.json,
 * AndroidManifest.xml).
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/notification-gateway.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { PermissionState, ReminderSpec } from '../../src/domain/notification-types.ts';
import type {
  LocalNotificationsBridge,
  NotificationChannel,
  ScheduledNotification,
} from '../../src/native/notification-gateway.ts';
import {
  NativeNotificationGateway,
  REMINDER_CHANNEL_ID,
  createNotificationGateway,
  notificationIdFor,
  wrapBridge,
} from '../../src/native/notification-gateway.ts';

function sourcePath(rel: string): string {
  return fileURLToPath(new URL(rel, import.meta.url));
}

const MANIFEST = sourcePath('../../android/app/src/main/AndroidManifest.xml');
const PACKAGE_JSON = sourcePath('../../package.json');

const manifest = readFileSync(MANIFEST, 'utf8');
const packageJson = readFileSync(PACKAGE_JSON, 'utf8');

/** Запись вызова фейкового моста. */
interface BridgeCall {
  name: string;
  arg?: unknown;
}

/**
 * Фейк платформы (точка подмены): фиксирует вызовы, отдаёт заданные ответы и позволяет
 * эмулировать удержанное событие тапа через `emit`.
 */
function fakeBridge(overrides: Partial<LocalNotificationsBridge> = {}): {
  bridge: LocalNotificationsBridge;
  calls: BridgeCall[];
  emit: (payload: unknown) => void;
} {
  const calls: BridgeCall[] = [];
  const listeners: Array<(payload: unknown) => void> = [];
  const record = (name: string, arg?: unknown): void => {
    calls.push(arg === undefined ? { name } : { name, arg });
  };
  const base: LocalNotificationsBridge = {
    async checkPermissions() {
      record('checkPermissions');
      return { display: 'granted' };
    },
    async requestPermissions() {
      record('requestPermissions');
      return { display: 'granted' };
    },
    async createChannel(channel) {
      record('createChannel', channel);
    },
    async getPending() {
      record('getPending');
      return { notifications: [] };
    },
    async schedule(options) {
      record('schedule', options);
    },
    async cancel(options) {
      record('cancel', options);
    },
    async addListener(eventName, listener) {
      record('addListener', eventName);
      listeners.push(listener);
      return { remove() {} };
    },
  };
  return {
    bridge: { ...base, ...overrides },
    calls,
    emit: (payload) => {
      for (const listener of listeners) listener(payload);
    },
  };
}

/** Образец срабатывания из планировщика. */
function spec(overrides: Partial<ReminderSpec> = {}): ReminderSpec {
  return {
    key: 'acc1|2026-03-10|plan',
    at: Date.UTC(2026, 2, 10, 9, 0, 0),
    direction: 'out',
    kind: 'plan',
    targetAccountId: 'acc1',
    title: 'Счета не оплачены',
    body: 'Ипотека',
    publicBody: 'Ипотека',
    ...overrides,
  };
}

/** Первая поставленная нотификация из зафиксированных вызовов `schedule`. */
function firstScheduled(calls: BridgeCall[]): ScheduledNotification {
  const call = calls.find((entry) => entry.name === 'schedule');
  assert.ok(call, 'вызов schedule не найден');
  return (call.arg as { notifications: ScheduledNotification[] }).notifications[0];
}

// --- КП-016: напоминания без сети (локальная постановка) --------------------

test('КП-016: schedule ставит локальное срабатывание с моментом, каналом и ключом', async () => {
  const { bridge, calls } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);
  const s = spec();

  await gateway.schedule([s]);

  const notification = firstScheduled(calls);
  assert.equal(notification.title, s.title);
  assert.equal(notification.body, s.body);
  assert.equal(notification.channelId, REMINDER_CHANNEL_ID);
  assert.equal(notification.schedule.at.getTime(), s.at);
  assert.equal(notification.id, notificationIdFor(s.key));
  assert.equal(notification.extra.key, s.key);
  assert.equal(notification.extra.at, s.at);
  assert.equal(notification.extra.targetAccountId, s.targetAccountId);
});

test('schedule пропускает непригодные срабатывания и не зовёт мост без валидных', async () => {
  const { bridge, calls } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);

  await gateway.schedule([spec({ key: '' })]);
  await gateway.schedule([spec({ at: Number.NaN })]);
  await gateway.schedule([spec({ targetAccountId: '' })]);

  assert.equal(calls.some((entry) => entry.name === 'schedule'), false);
});

// --- КП-017: без разрешения на уведомления срабатывания не ставятся ---------

test('КП-017: при отказе в разрешении schedule не ставит срабатывания', async () => {
  const { bridge, calls } = fakeBridge({
    checkPermissions: async () => ({ display: 'denied' }),
  });
  const gateway = new NativeNotificationGateway(bridge);

  await gateway.schedule([spec()]);

  assert.equal(calls.some((entry) => entry.name === 'schedule'), false);
});

test('КП-017: неизвестное состояние разрешения не считается выданным', async () => {
  const { bridge, calls } = fakeBridge({
    checkPermissions: async () => ({ display: 'prompt-with-rationale' }),
  });
  await new NativeNotificationGateway(bridge).schedule([spec()]);
  assert.equal(calls.some((entry) => entry.name === 'schedule'), false);
});

test('checkPermission/requestPermission нормализуют ответы плагина, сбой → denied', async () => {
  const cases: Array<[unknown, PermissionState]> = [
    [{ display: 'granted' }, 'granted'],
    [{ display: 'denied' }, 'denied'],
    [{ display: 'prompt' }, 'prompt'],
    [{ display: 'prompt-with-rationale' }, 'prompt'],
    [undefined, 'prompt'],
  ];
  for (const [raw, expected] of cases) {
    const bridge = fakeBridge({ checkPermissions: async () => raw }).bridge;
    assert.equal(await new NativeNotificationGateway(bridge).checkPermission(), expected);
  }

  const failing = fakeBridge({
    checkPermissions: async () => {
      throw new Error('plugin unavailable');
    },
    requestPermissions: async () => {
      throw new Error('plugin unavailable');
    },
  }).bridge;
  const gateway = new NativeNotificationGateway(failing);
  assert.equal(await gateway.checkPermission(), 'denied');
  assert.equal(await gateway.requestPermission(), 'denied');

  const deniedRequest = fakeBridge({ requestPermissions: async () => ({ display: 'denied' }) }).bridge;
  assert.equal(await new NativeNotificationGateway(deniedRequest).requestPermission(), 'denied');
});

// --- КП-018 / adr-005: точные будильники и деградация -----------------------

test('КП-018: срабатывания ставятся точным будильником (allowWhileIdle=true)', async () => {
  const { bridge, calls } = fakeBridge();
  await new NativeNotificationGateway(bridge).schedule([spec()]);
  assert.equal(firstScheduled(calls).schedule.allowWhileIdle, true);
});

test('КП-018/adr-005: при отказе точного будильника — повтор без allowWhileIdle', async () => {
  let attempt = 0;
  const scheduled: ScheduledNotification[] = [];
  const bridge = fakeBridge({
    schedule: async (options) => {
      attempt += 1;
      if (attempt === 1) throw new Error('exact alarms not allowed');
      scheduled.push(...options.notifications);
    },
  }).bridge;

  await new NativeNotificationGateway(bridge).schedule([spec()]);

  assert.equal(attempt, 2, 'должно быть две попытки постановки');
  assert.equal(scheduled.length, 1, 'напоминание всё равно ставится (деградация)');
  assert.equal(scheduled[0].schedule.allowWhileIdle, false);
});

// --- ТР-014/ТР-015, adr/004: урезанное представление без суммы --------------

test('ТР-014/ТР-015: publicBody передаётся отдельно и не смешивается с телом шторки', async () => {
  const { bridge, calls } = fakeBridge();
  const withAmount = spec({ body: 'Ипотека. Сумма: 30 000 ₽', publicBody: 'Ипотека' });

  await new NativeNotificationGateway(bridge).schedule([withAmount]);

  const notification = firstScheduled(calls);
  assert.equal(notification.body, withAmount.body);
  assert.equal(notification.extra.publicBody, 'Ипотека');
  assert.doesNotMatch(notification.extra.publicBody, /Сумма/);
});

// --- listPending / cancel: сверка и идемпотентность -------------------------

test('listPending нормализует extra/schedule, отбрасывает дубли и мусор', async () => {
  const bridge = fakeBridge({
    getPending: async () => ({
      notifications: [
        { id: 1, extra: { key: 'a', at: 1000 } },
        { id: 2, extra: { key: 'a', at: 2000 } },
        { id: 3, extra: { key: 'b' }, schedule: { at: '2026-03-10T09:00:00.000Z' } },
        { id: 4 },
        { id: 5, extra: { key: '', at: 1 } },
        'строка',
        null,
      ],
    }),
  }).bridge;

  assert.deepEqual(await new NativeNotificationGateway(bridge).listPending(), [
    { key: 'a', at: 1000 },
    { key: 'b', at: Date.parse('2026-03-10T09:00:00.000Z') },
  ]);
});

test('listPending при недоступности планировщика отдаёт пустой набор', async () => {
  const bridge = fakeBridge({
    getPending: async () => {
      throw new Error('plugin unavailable');
    },
  }).bridge;
  assert.deepEqual(await new NativeNotificationGateway(bridge).listPending(), []);
});

test('cancel переводит ключи в детерминированные id и идемпотентна', async () => {
  const { bridge, calls } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);

  await gateway.cancel(['k1', 'k2', 'k1', '']);
  await gateway.cancel(['k1']);

  const cancels = calls.filter((entry) => entry.name === 'cancel').map((entry) => entry.arg);
  assert.equal(cancels.length, 2);
  assert.deepEqual(cancels[0], {
    notifications: [{ id: notificationIdFor('k1') }, { id: notificationIdFor('k2') }],
  });
  assert.deepEqual(cancels[1], { notifications: [{ id: notificationIdFor('k1') }] });
});

test('cancel без ключей не зовёт мост', async () => {
  const { bridge, calls } = fakeBridge();
  await new NativeNotificationGateway(bridge).cancel([]);
  // Единственный вызов при создании — регистрация слушателя действий; отмены нет.
  assert.equal(calls.some((entry) => entry.name === 'cancel'), false);
});

// --- Действие по тапу и холодный старт --------------------------------------

test('onAction доставляет targetAccountId из extra; отписка прекращает доставку', async () => {
  const { bridge, emit } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);
  const received: string[] = [];
  const off = gateway.onAction((id) => received.push(id));

  emit({ actionId: 'tap', notification: { extra: { targetAccountId: 'acc1' } } });
  assert.deepEqual(received, ['acc1']);

  off();
  emit({ actionId: 'tap', notification: { extra: { targetAccountId: 'acc2' } } });
  assert.deepEqual(received, ['acc1']);
});

test('TM-E1: некорректный targetAccountId в действии игнорируется', async () => {
  const { bridge, emit } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);
  const received: string[] = [];
  gateway.onAction((id) => received.push(id));

  emit({ notification: { extra: { targetAccountId: 42 } } });
  emit({ notification: { extra: {} } });
  emit({ notification: null });
  emit('мусор');

  assert.deepEqual(received, []);
});

test('consumeLaunchAction отдаёт целевой счёт холодного старта ровно один раз', async () => {
  const { bridge, emit } = fakeBridge();
  const gateway = new NativeNotificationGateway(bridge);

  // Плагин шлёт удержанное действие до подписки onAction (приложение запущено тапом).
  emit({ actionId: 'tap', notification: { extra: { targetAccountId: 'acc9' } } });

  assert.equal(await gateway.consumeLaunchAction(), 'acc9');
  assert.equal(await gateway.consumeLaunchAction(), null);
});

test('consumeLaunchAction без действия запуска возвращает null', async () => {
  const { bridge } = fakeBridge();
  assert.equal(await new NativeNotificationGateway(bridge).consumeLaunchAction(), null);
});

// --- ensureChannel ----------------------------------------------------------

test('ensureChannel создаёт канал напоминаний и не падает при недоступности плагина', async () => {
  const { bridge, calls } = fakeBridge();
  await new NativeNotificationGateway(bridge).ensureChannel();
  const channel = calls.find((entry) => entry.name === 'createChannel')?.arg as NotificationChannel;
  assert.ok(channel, 'канал не создан');
  assert.equal(channel.id, REMINDER_CHANNEL_ID);
  assert.equal(channel.importance, 4);

  const failing = fakeBridge({
    createChannel: async () => {
      throw new Error('plugin unavailable');
    },
  }).bridge;
  await new NativeNotificationGateway(failing).ensureChannel();
});

// --- Композиция и ассимиляция промиса --------------------------------------

test('createNotificationGateway оборачивает загрузчик; адаптер не thenable', async () => {
  const { bridge } = fakeBridge();
  const gateway = await createNotificationGateway(async () => wrapBridge(bridge));
  assert.ok(gateway instanceof NativeNotificationGateway);
  assert.equal('then' in gateway, false);
  assert.equal('then' in wrapBridge(bridge), false);
});

// --- КП-019 / F5: платформа Android ----------------------------------------

test('КП-019/F5: package.json объявляет @capacitor/local-notifications ^6.x', () => {
  assert.match(
    packageJson,
    /"@capacitor\/local-notifications"\s*:\s*"\^6\./,
    'нет зависимости @capacitor/local-notifications ^6.x',
  );
});

test('КП-019/runtime §3: манифест объявляет разрешения уведомлений и точных будильников', () => {
  for (const permission of [
    'POST_NOTIFICATIONS',
    'SCHEDULE_EXACT_ALARM',
    'USE_EXACT_ALARM',
    'RECEIVE_BOOT_COMPLETED',
  ]) {
    assert.match(
      manifest,
      new RegExp(`android\\.permission\\.${permission}\\b`),
      `в манифесте нет android.permission.${permission}`,
    );
  }
});

test('КП-016/ТР-016: манифест не запрашивает сетевых разрешений (офлайн)', () => {
  assert.doesNotMatch(manifest, /android\.permission\.INTERNET/, 'офлайн-приложению INTERNET не нужен');
});
