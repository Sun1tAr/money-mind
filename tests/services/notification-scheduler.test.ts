/**
 * Тесты оркестратора расписания напоминаний `NotificationScheduler` — ЗД-007 (ИН-002).
 *
 * Трассировка КП:
 *  - КП-001 — доставка по режиму «Две даты» (планируемая и крайняя даты, не после крайней);
 *  - КП-003/КП-005 — прекращение напоминаний после подтверждения, включая срабатывание на сегодня;
 *  - КП-007 — режимы «Отключено»/«Каждый день»/«Две даты» по умолчанию;
 *  - КП-016 — офлайн: планирование не использует сеть;
 *  - КП-017 — без разрешения срабатывания не доставляются (гейт на адаптере);
 *  - КП-018 — момент срабатывания — локальное время устройства с минутной точностью.
 *
 * Контракт: docs/arch/ИН-002/api/contracts.md §5; потоки/инварианты/отказы —
 * architecture.md §6.1–6.2, §7, §8 (третий, шестой инварианты). Планировщик и презентер берутся
 * настоящие (чистые функции ЗД-003/ЗД-004); адаптер платформы `NotificationGateway` заменён
 * фейком (точка подмены ТР-016…ТР-018), поэтому тесты не зависят от нативного слоя.
 *
 * Запуск (из каталога `projects/money-mind`):
 *   node --test --experimental-strip-types tests/services/notification-scheduler.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { LocalNotificationScheduler } from '../../src/services/notification-scheduler.ts';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../src/domain/notification-types.ts';
import type {
  NotificationSettings,
  PendingReminder,
  ReminderSpec,
} from '../../src/domain/notification-types.ts';
import type { NotificationGateway } from '../../src/native/notification-gateway.ts';
import type { MonthViewService } from '../../src/services/month-view-service.ts';
import type { NotificationSettingsService } from '../../src/services/notification-settings-service.ts';
import type { Account, Occurrence } from '../../src/domain/types.ts';

// --- Вспомогательные построители окружения (не предмета проверки) ---

function account(id: string, type: 'in' | 'out', planDay = 10, dueDay = 15): Account {
  return {
    id,
    type,
    title: `Счёт ${id}`,
    amountMinor: 100000,
    planDay,
    dueDay,
    createdAt: 0,
    updatedAt: 0,
  };
}

function occurrence(acc: Account, planDate: string, dueDate: string, done = false): Occurrence {
  return { account: acc, period: planDate.slice(0, 7), planDate, dueDate, done };
}

function settings(over: Partial<NotificationSettings> = {}): NotificationSettings {
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...over };
}

/** Локальный момент «дата + ЧЧ:ММ» в поясе устройства (та же семантика, что ТР-006/ТР-018). */
function localEpoch(date: string, hours: number, minutes: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes, 0, 0).getTime();
}

/** Опции фейкового адаптера: разрешение и эмуляция недоступности плагина (architecture §7). */
interface FakeGatewayOptions {
  permission?: 'granted' | 'denied';
  failListPending?: boolean;
  failSchedule?: boolean;
}

interface GatewayHarness {
  gateway: NotificationGateway;
  /** История вызовов `schedule` (по одному массиву на вызов). */
  scheduled: ReminderSpec[][];
  /** История вызовов `cancel` (по одному массиву ключей на вызов). */
  cancelled: string[][];
  /** Текущий набор запланированных срабатываний (сверка идемпотентности). */
  pending(): PendingReminder[];
  stats: { ensureChannel: number; listPending: number };
}

/**
 * Фейковый `NotificationGateway`: хранит запланированное по `key` (upsert), отменяет по ключам
 * (идемпотентно) и фиксирует вызовы. При `permission='denied'` `schedule` не ставит срабатывания
 * (models КП-017 на адаптере — оркестратор не должен обходить порт).
 */
function fakeGateway(
  initial: PendingReminder[] = [],
  opts: FakeGatewayOptions = {},
): GatewayHarness {
  const pendingMap = new Map(initial.map((p) => [p.key, p.at]));
  const scheduled: ReminderSpec[][] = [];
  const cancelled: string[][] = [];
  const stats = { ensureChannel: 0, listPending: 0 };
  const permission = opts.permission ?? 'granted';

  const gateway: NotificationGateway = {
    async checkPermission() {
      return permission;
    },
    async requestPermission() {
      return permission;
    },
    async ensureChannel() {
      stats.ensureChannel += 1;
    },
    async listPending() {
      stats.listPending += 1;
      if (opts.failListPending) throw new Error('adapter unavailable');
      return [...pendingMap].map(([key, at]) => ({ key, at }));
    },
    async schedule(specs) {
      scheduled.push(specs);
      if (opts.failSchedule) throw new Error('adapter unavailable');
      if (permission !== 'granted') return; // КП-017: без разрешения срабатывания не ставятся
      for (const spec of specs) pendingMap.set(spec.key, spec.at);
    },
    async cancel(keys) {
      cancelled.push(keys);
      for (const key of keys) pendingMap.delete(key);
    },
    onAction() {
      return () => {};
    },
    async consumeLaunchAction() {
      return null;
    },
  };

  return { gateway, scheduled, cancelled, pending: () => [...pendingMap].map(([key, at]) => ({ key, at })), stats };
}

function fakeMonthView(byPeriod: Record<string, Occurrence[]>): {
  monthView: MonthViewService;
  periods: string[];
} {
  const periods: string[] = [];
  const monthView: MonthViewService = {
    async build(period) {
      periods.push(period);
      return byPeriod[period] ?? [];
    },
  };
  return { monthView, periods };
}

function fakeSettings(getValue: () => NotificationSettings): NotificationSettingsService {
  return {
    async get() {
      return getValue();
    },
    async save(input) {
      return { ok: true, settings: input };
    },
  };
}

interface Harness {
  scheduler: LocalNotificationScheduler;
  gateway: GatewayHarness;
  monthView: { monthView: MonthViewService; periods: string[] };
}

interface HarnessOptions {
  now: number;
  settings: () => NotificationSettings;
  byPeriod: Record<string, Occurrence[]>;
  initialPending?: PendingReminder[];
  gateway?: FakeGatewayOptions;
}

function harness(opts: HarnessOptions): Harness {
  const gateway = fakeGateway(opts.initialPending ?? [], opts.gateway ?? {});
  const monthView = fakeMonthView(opts.byPeriod);
  const scheduler = new LocalNotificationScheduler({
    settings: fakeSettings(opts.settings),
    monthView: monthView.monthView,
    gateway: gateway.gateway,
    now: () => opts.now,
  });
  return { scheduler, gateway, monthView };
}

const NOW = localEpoch('2026-12-01', 9, 0);

// --- КП-001: доставка напоминаний по режиму «Две даты» ---

test('КП-001: reschedule ставит срабатывания в планируемую и крайнюю даты, не после крайней', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();

  assert.equal(h.gateway.scheduled.length, 1);
  assert.deepEqual(
    h.gateway.scheduled[0].map((s) => [s.key, s.at, s.kind, s.direction, s.targetAccountId, s.title]),
    [
      ['acc-1:2026-12-10:plan', localEpoch('2026-12-10', 10, 0), 'plan', 'out', 'acc-1', 'Счета не оплачены'],
      ['acc-1:2026-12-15:due', localEpoch('2026-12-15', 10, 0), 'due', 'out', 'acc-1', 'Счета не оплачены'],
    ],
  );
  // Текст тела — названия счетов; сумма выключена, значит body == publicBody [ТР-014, ТР-015].
  assert.equal(h.gateway.scheduled[0][0].body, 'Счёт acc-1');
  assert.equal(h.gateway.scheduled[0][0].publicBody, 'Счёт acc-1');
  assert.deepEqual(
    h.gateway.pending().map((p) => p.key),
    ['acc-1:2026-12-10:plan', 'acc-1:2026-12-15:due'],
  );
});

// --- КП-007: режимы «Отключено»/«Каждый день» и режим по умолчанию ---

test('КП-007: «Отключено» — срабатываний нет, schedule не вызывается', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'off' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();

  assert.equal(h.gateway.scheduled.length, 0);
  assert.deepEqual(h.gateway.pending(), []);
  assert.equal(h.gateway.stats.ensureChannel, 0);
});

test('КП-007: «Каждый день» — ежедневно с планируемой по крайнюю включительно, не после', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '12:00', outMode: 'daily' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();

  assert.deepEqual(
    h.gateway.scheduled[0].map((s) => s.key),
    [
      'acc-1:2026-12-10:plan',
      'acc-1:2026-12-11:intermediate',
      'acc-1:2026-12-12:intermediate',
      'acc-1:2026-12-13:intermediate',
      'acc-1:2026-12-14:intermediate',
      'acc-1:2026-12-15:due',
    ],
  );
});

test('КП-007: режим по умолчанию «Две даты» применяется к обоим направлениям', async () => {
  const out = occurrence(account('o1', 'out'), '2026-12-10', '2026-12-15');
  const inc = occurrence(account('i1', 'in'), '2026-12-10', '2026-12-15');
  const h = harness({
    now: NOW,
    settings: () => settings(), // значения по умолчанию: two_dates, 12:00
    byPeriod: { '2026-12': [out, inc] },
  });

  await h.scheduler.reschedule();

  const keys = h.gateway.scheduled[0].map((s) => s.key);
  assert.deepEqual(keys, [
    'i1:2026-12-10:plan',
    'o1:2026-12-10:plan',
    'i1:2026-12-15:due',
    'o1:2026-12-15:due',
  ]);
  for (const spec of h.gateway.scheduled[0]) {
    assert.equal(new Date(spec.at).getHours(), 12);
  }
});

// --- Идемпотентность и пересборка на старте [architecture §8, инварианты 6] ---

test('идемпотентность: повторный reschedule при неизменных данных не вызывает schedule/cancel', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();
  await h.scheduler.reschedule();

  assert.equal(h.gateway.scheduled.length, 1);
  assert.equal(h.gateway.cancelled.length, 0);
});

test('горизонт: пересборка читает вхождения минимум двух смежных месяцев', async () => {
  const h = harness({
    now: NOW,
    settings: () => settings({ outMode: 'two_dates' }),
    byPeriod: {},
  });

  await h.scheduler.reschedule();

  assert.ok(h.monthView.periods.length >= 2, `periods=${JSON.stringify(h.monthView.periods)}`);
  assert.equal(h.monthView.periods[0], '2026-12');
  assert.ok(h.monthView.periods.includes('2027-01'));
});

test('настройки изменились: onSettingsChanged пересобирает расписание с новым временем', async () => {
  const acc = account('acc-1', 'out');
  let current = settings({ remindTime: '12:00', outMode: 'two_dates' });
  const h = harness({
    now: NOW,
    settings: () => current,
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();
  assert.deepEqual(h.gateway.pending().map((p) => p.at), [
    localEpoch('2026-12-10', 12, 0),
    localEpoch('2026-12-15', 12, 0),
  ]);

  current = settings({ remindTime: '09:00', outMode: 'two_dates' });
  await h.scheduler.onSettingsChanged();

  assert.equal(h.gateway.scheduled.length, 2);
  assert.deepEqual(h.gateway.pending().map((p) => p.at), [
    localEpoch('2026-12-10', 9, 0),
    localEpoch('2026-12-15', 9, 0),
  ]);
  assert.equal(h.gateway.cancelled.length, 0); // ключи те же — переставляем по ключу, не отменяем
});

test('настройки изменились на «Отключено»: существующие срабатывания отменяются', async () => {
  const acc = account('acc-1', 'out');
  let current = settings({ remindTime: '12:00', outMode: 'two_dates' });
  const h = harness({
    now: NOW,
    settings: () => current,
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();
  current = settings({ outMode: 'off' });
  await h.scheduler.onSettingsChanged();

  assert.deepEqual(h.gateway.cancelled, [
    ['acc-1:2026-12-10:plan', 'acc-1:2026-12-15:due'],
  ]);
  assert.deepEqual(h.gateway.pending(), []);
});

test('подтверждённое вхождение (done) исчезает из желаемого набора и отменяется', async () => {
  const acc = account('acc-1', 'out');
  let done = false;
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: {
      get '2026-12'() {
        return [occurrence(acc, '2026-12-10', '2026-12-15', done)];
      },
    },
  });

  await h.scheduler.reschedule();
  assert.equal(h.gateway.pending().length, 2);

  done = true;
  await h.scheduler.reschedule();

  assert.deepEqual(h.gateway.cancelled, [
    ['acc-1:2026-12-10:plan', 'acc-1:2026-12-15:due'],
  ]);
  assert.deepEqual(h.gateway.pending(), []);
});

// --- КП-003/КП-005: прекращение после подтверждения, включая срабатывание на сегодня ---

test('КП-003/КП-005: cancelForAccount отменяет срабатывания счёта, включая сегодняшнее, и не трогает чужие', async () => {
  const acc = account('acc-1', 'out');
  const other = account('acc-2', 'out');
  const today = localEpoch('2026-12-10', 10, 0);
  const h = harness({
    now: localEpoch('2026-12-10', 9, 0),
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: {
      '2026-12': [
        occurrence(acc, '2026-12-10', '2026-12-15'),
        occurrence(other, '2026-12-10', '2026-12-15'),
      ],
    },
    initialPending: [
      { key: 'acc-1:2026-12-10:plan', at: today }, // срабатывание назначено на сегодня
      { key: 'acc-1:2026-12-15:due', at: localEpoch('2026-12-15', 10, 0) },
      { key: 'acc-2:2026-12-10:plan', at: today },
    ],
  });

  await h.scheduler.cancelForAccount('acc-1', '2026-12');

  assert.deepEqual(h.gateway.cancelled, [
    ['acc-1:2026-12-10:plan', 'acc-1:2026-12-15:due'],
  ]);
  assert.deepEqual(h.gateway.pending().map((p) => p.key), ['acc-2:2026-12-10:plan']);
});

test('КП-003/КП-005: cancelForAccount идемпотентна — повторный вызов без ошибок и дублей', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
    initialPending: [{ key: 'acc-1:2026-12-10:plan', at: localEpoch('2026-12-10', 12, 0) }],
  });

  await h.scheduler.cancelForAccount('acc-1', '2026-12');
  await assert.doesNotReject(() => h.scheduler.cancelForAccount('acc-1', '2026-12'));

  assert.equal(h.gateway.cancelled.length, 1); // второй раз отменять нечего
  assert.deepEqual(h.gateway.pending(), []);
});

test('cancelForAccount не отменяет срабатывания следующего периода по тому же счёту', async () => {
  const acc = account('acc-1', 'out', 28, 5); // крайняя дата уходит в следующий месяц
  const h = harness({
    now: NOW,
    settings: () => settings({ outMode: 'two_dates' }),
    byPeriod: {
      '2026-12': [occurrence(acc, '2026-12-28', '2027-01-05')],
      '2027-01': [occurrence(acc, '2027-01-28', '2027-02-05')],
    },
    initialPending: [
      { key: 'acc-1:2026-12-28:plan', at: localEpoch('2026-12-28', 12, 0) },
      { key: 'acc-1:2027-01-05:due', at: localEpoch('2027-01-05', 12, 0) },
      { key: 'acc-1:2027-01-28:plan', at: localEpoch('2027-01-28', 12, 0) },
    ],
  });

  await h.scheduler.cancelForAccount('acc-1', '2026-12');

  assert.deepEqual(h.gateway.cancelled, [
    ['acc-1:2026-12-28:plan', 'acc-1:2027-01-05:due'],
  ]);
  assert.deepEqual(h.gateway.pending().map((p) => p.key), ['acc-1:2027-01-28:plan']);
});

test('cancelForAccount: счёт отсутствует в периоде — отменяются все обнаруженные срабатывания счёта', async () => {
  const h = harness({
    now: NOW,
    settings: () => settings({ outMode: 'two_dates' }),
    byPeriod: {}, // вхождений нет (счёт удалён) — диапазон дат неизвестен
    initialPending: [
      { key: 'ghost:2026-12-10:plan', at: localEpoch('2026-12-10', 12, 0) },
      { key: 'acc-9:2026-12-10:plan', at: localEpoch('2026-12-10', 12, 0) },
    ],
  });

  await h.scheduler.cancelForAccount('ghost', '2026-12');

  assert.deepEqual(h.gateway.cancelled, [['ghost:2026-12-10:plan']]);
  assert.deepEqual(h.gateway.pending().map((p) => p.key), ['acc-9:2026-12-10:plan']);
});

test('cancelForAccount: недоступность адаптера проглатывается (architecture §7)', async () => {
  const h = harness({
    now: NOW,
    settings: () => settings({ outMode: 'two_dates' }),
    byPeriod: {},
    gateway: { failListPending: true },
  });

  await assert.doesNotReject(() => h.scheduler.cancelForAccount('acc-1', '2026-12'));
});

// --- КП-016/КП-017/КП-018: офлайн, разрешение и точность ---

test('КП-016: планирование офлайн — сеть не используется, только порт gateway', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (() => {
    fetchCalls += 1;
    throw new Error('network disabled');
  }) as unknown as typeof fetch;

  try {
    const acc = account('acc-1', 'out');
    const h = harness({
      now: NOW,
      settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
      byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
    });

    await h.scheduler.reschedule();

    assert.equal(fetchCalls, 0);
    assert.equal(h.gateway.scheduled.flat().length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('КП-017: без разрешения срабатывания не доставляются, reschedule не падает', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
    gateway: { permission: 'denied' },
  });

  await assert.doesNotReject(() => h.scheduler.reschedule());
  // Оркестратор передаёт срабатывания порту; доставку гейтит адаптер (КП-017, ТР-017).
  assert.equal(h.gateway.scheduled.flat().length, 2);
  assert.deepEqual(h.gateway.pending(), []);
});

test('КП-018: момент срабатывания — локальное время устройства, минута точно', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '07:05', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.reschedule();

  for (const spec of h.gateway.scheduled[0]) {
    const date = new Date(spec.at);
    assert.equal(date.getHours(), 7);
    assert.equal(date.getMinutes(), 5);
    assert.equal(date.getSeconds(), 0);
    assert.equal(date.getMilliseconds(), 0);
  }
  assert.equal(h.gateway.scheduled[0][0].at, localEpoch('2026-12-10', 7, 5));
});

// --- Отказы адаптера: ошибка проглатывается оркестратором [architecture §7] ---

test('недоступность адаптера: reschedule проглатывает ошибку и не падает', async () => {
  const acc = account('acc-1', 'out');
  const base = {
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  };

  const listFail = harness({ ...base, gateway: { failListPending: true } });
  await assert.doesNotReject(() => listFail.scheduler.reschedule());

  const scheduleFail = harness({ ...base, gateway: { failSchedule: true } });
  await assert.doesNotReject(() => scheduleFail.scheduler.reschedule());
});

test('onSettingsChanged пересобирает расписание (вызов reschedule)', async () => {
  const acc = account('acc-1', 'out');
  const h = harness({
    now: NOW,
    settings: () => settings({ remindTime: '10:00', outMode: 'two_dates' }),
    byPeriod: { '2026-12': [occurrence(acc, '2026-12-10', '2026-12-15')] },
  });

  await h.scheduler.onSettingsChanged();

  assert.equal(h.gateway.scheduled.length, 1);
});
