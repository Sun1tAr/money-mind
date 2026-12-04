/**
 * Тесты чистой функции ReminderPlanner.plan() (ЗД-003; КП-001, КП-007).
 *
 * Контракт: docs/arch/ИН-002/api/contracts.md §3; правила планирования —
 * docs/arch/ИН-002/architecture.md §6.1, §8; горизонт — adr/003, условие H4b F1;
 * режимы — ТЗ §3.
 *
 * Запуск (без сторонних зависимостей, Node >= 22.6 — нативное исполнение TS):
 *   node --test --experimental-strip-types tests/services/reminder-planner.test.ts
 * (из каталога проекта projects/money-mind).
 *
 * Время срабатывания строится по локальному поясу устройства: ожидаемые моменты
 * вычисляются тем же локальным конструктором Date, а локальные компоненты проверяются
 * через getHours/getMinutes — тесты не зависят от пояса машины. Отдельный subprocess-тест
 * с фиксированным TZ подтверждает, что пояс берётся именно у устройства.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

import { HORIZON_DAYS, plan, reminderPlanner } from '../../src/services/reminder-planner.ts';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../src/domain/notification-types.ts';
import type { NotificationSettings, ReminderSpec } from '../../src/domain/notification-types.ts';
import type { Account, Occurrence } from '../../src/domain/types.ts';

// --- Вспомогательные построители (вход не проверяемой функции, а её окружения) ---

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

function occurrence(
  acc: Account,
  planDate: string,
  dueDate: string,
  done = false,
): Occurrence {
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

const NOW = localEpoch('2026-12-01', 0, 0);
const HORIZON_END = localEpoch('2026-12-31', 23, 59);

function planOnce(occurrences: Occurrence[], s: NotificationSettings): ReminderSpec[] {
  return plan({ occurrences, settings: s, now: NOW, horizonEnd: HORIZON_END });
}

// --- КП-001: доставка напоминаний по режиму «Две даты» ---

test('КП-001: «Две даты» — срабатывания в планируемую и крайнюю даты, не после крайней', () => {
  const acc = account('acc-1', 'out');
  const specs = planOnce(
    [occurrence(acc, '2026-12-10', '2026-12-15')],
    settings({ remindTime: '10:00', outMode: 'two_dates' }),
  );

  assert.deepEqual(
    specs.map((s) => ({ key: s.key, at: s.at, kind: s.kind, direction: s.direction, targetAccountId: s.targetAccountId })),
    [
      {
        key: 'acc-1:2026-12-10:plan',
        at: localEpoch('2026-12-10', 10, 0),
        kind: 'plan',
        direction: 'out',
        targetAccountId: 'acc-1',
      },
      {
        key: 'acc-1:2026-12-15:due',
        at: localEpoch('2026-12-15', 10, 0),
        kind: 'due',
        direction: 'out',
        targetAccountId: 'acc-1',
      },
    ],
  );
  // 16-е и позже — срабатываний нет.
  assert.equal(specs.filter((s) => new Date(s.at).getDate() >= 16).length, 0);
});

test('КП-001: окно (now, horizonEnd] — срабатывания строго после now и не позже horizonEnd', () => {
  const occ = occurrence(account('acc-1', 'out'), '2026-12-10', '2026-12-15');
  const s = settings({ remindTime: '10:00', outMode: 'two_dates' });

  // now ровно в момент планируемой даты: срабатывание на 10-е исключено (открытая левая граница).
  const atPlan = plan({
    occurrences: [occ],
    settings: s,
    now: localEpoch('2026-12-10', 10, 0),
    horizonEnd: HORIZON_END,
  });
  assert.deepEqual(atPlan.map((x) => x.key), ['acc-1:2026-12-15:due']);

  // now за минуту до крайней даты: срабатывание на 15-е включено.
  const beforeDue = plan({
    occurrences: [occ],
    settings: s,
    now: localEpoch('2026-12-15', 9, 59),
    horizonEnd: HORIZON_END,
  });
  assert.deepEqual(beforeDue.map((x) => x.key), ['acc-1:2026-12-15:due']);

  // now ровно в момент крайней даты: и оно исключено.
  const atDue = plan({
    occurrences: [occ],
    settings: s,
    now: localEpoch('2026-12-15', 10, 0),
    horizonEnd: HORIZON_END,
  });
  assert.deepEqual(atDue, []);

  // horizonEnd ровно в момент планируемой даты: включена (закрытая правая граница).
  const atEnd = plan({
    occurrences: [occ],
    settings: s,
    now: NOW,
    horizonEnd: localEpoch('2026-12-10', 10, 0),
  });
  assert.deepEqual(atEnd.map((x) => x.key), ['acc-1:2026-12-10:plan']);
});

// --- КП-007: режимы «Отключено» и «Каждый день» ---

test('КП-007: «Отключено» — срабатываний нет', () => {
  const acc = account('acc-1', 'out');
  const specs = planOnce([occurrence(acc, '2026-12-10', '2026-12-15')], settings({ outMode: 'off' }));
  assert.deepEqual(specs, []);
});

test('КП-007: «Каждый день» — 10-го по 15-е включительно, 16-го нет', () => {
  const acc = account('acc-1', 'out');
  const specs = planOnce(
    [occurrence(acc, '2026-12-10', '2026-12-15')],
    settings({ remindTime: '12:00', outMode: 'daily' }),
  );

  assert.deepEqual(
    specs.map((s) => [s.key, s.kind]),
    [
      ['acc-1:2026-12-10:plan', 'plan'],
      ['acc-1:2026-12-11:intermediate', 'intermediate'],
      ['acc-1:2026-12-12:intermediate', 'intermediate'],
      ['acc-1:2026-12-13:intermediate', 'intermediate'],
      ['acc-1:2026-12-14:intermediate', 'intermediate'],
      ['acc-1:2026-12-15:due', 'due'],
    ],
  );
  assert.equal(specs.some((s) => new Date(s.at).getDate() === 16), false);
});

test('«Каждый день» через границу месяца: непрерывный диапазон planDate…dueDate', () => {
  const acc = account('acc-2', 'in');
  const specs = plan({
    occurrences: [occurrence(acc, '2026-12-30', '2027-01-02')],
    settings: settings({ remindTime: '09:00', inMode: 'daily' }),
    now: localEpoch('2026-12-29', 0, 0),
    horizonEnd: localEpoch('2027-01-10', 0, 0),
  });
  assert.deepEqual(
    specs.map((s) => s.key),
    [
      'acc-2:2026-12-30:plan',
      'acc-2:2026-12-31:intermediate',
      'acc-2:2027-01-01:intermediate',
      'acc-2:2027-01-02:due',
    ],
  );
});

// --- Режим берётся по направлению счёта ---

test('режим применяется по направлению: out — outMode, in — inMode', () => {
  const out = occurrence(account('o1', 'out'), '2026-12-10', '2026-12-15');
  const inc = occurrence(account('i1', 'in'), '2026-12-10', '2026-12-15');

  const onlyOut = planOnce([out, inc], settings({ outMode: 'two_dates', inMode: 'off' }));
  assert.deepEqual([...new Set(onlyOut.map((s) => s.targetAccountId))], ['o1']);

  const onlyIn = planOnce([out, inc], settings({ outMode: 'off', inMode: 'two_dates' }));
  assert.deepEqual([...new Set(onlyIn.map((s) => s.targetAccountId))], ['i1']);
  assert.deepEqual(onlyIn.map((s) => s.direction), ['in', 'in']);
});

// --- Прекращение: подтверждённое вхождение не планируется [ТР-003, ТР-005] ---

test('подтверждённое вхождение (done=true) не даёт срабатываний', () => {
  const acc = account('acc-1', 'out');
  const specs = planOnce(
    [occurrence(acc, '2026-12-10', '2026-12-15', true)],
    settings({ outMode: 'daily' }),
  );
  assert.deepEqual(specs, []);
});

// --- Идемпотентность и детерминизм ключей [architecture.md §8] ---

test('детерминизм: повторное планирование даёт те же ключи и моменты', () => {
  const acc = account('acc-1', 'out');
  const occ = [occurrence(acc, '2026-12-10', '2026-12-15')];
  const s = settings({ remindTime: '10:00', outMode: 'daily' });

  const first = planOnce(occ, s);
  const second = planOnce(occ, s);
  assert.deepEqual(second, first);

  // Ключ — accountId:дата:kind, уникален; дубли входных вхождений не дают дублей выхода.
  const duplicated = planOnce([...occ, ...occ], s);
  assert.deepEqual(duplicated, first);
  for (const spec of first) {
    assert.match(spec.key, /^acc-1:\d{4}-\d{2}-\d{2}:(plan|intermediate|due)$/);
  }
});

test('сортировка детерминирована: при равных моментах порядок — по ключу', () => {
  const b2 = occurrence(account('b2', 'out'), '2026-12-10', '2026-12-15');
  const a1 = occurrence(account('a1', 'out'), '2026-12-10', '2026-12-15');
  const specs = planOnce([b2, a1], settings({ remindTime: '10:00', outMode: 'two_dates' }));
  assert.deepEqual(
    specs.map((s) => s.key),
    ['a1:2026-12-10:plan', 'b2:2026-12-10:plan', 'a1:2026-12-15:due', 'b2:2026-12-15:due'],
  );
});

test('невалидная дата вхождения не создаёт срабатывания (граница входа)', () => {
  const acc = account('acc-1', 'out');
  // planDate в неверном формате — `Occurrence` из MonthViewService всегда `YYYY-MM-DD`,
  // но невалидная дата не должна давать срабатывание с `NaN`-моментом.
  const malformed = { ...occurrence(acc, '2026-12-10', '2026-12-15'), planDate: '15.12.2026' };
  const specs = planOnce([malformed], settings({ remindTime: '10:00', outMode: 'two_dates' }));
  assert.deepEqual(specs.map((s) => s.key), ['acc-1:2026-12-15:due']);
});

// --- Горизонт (условие H4b F1) ---

test('F1: HORIZON_DAYS — числовая константа не меньше двух календарных месяцев', () => {
  assert.equal(typeof HORIZON_DAYS, 'number');
  assert.ok(Number.isInteger(HORIZON_DAYS));
  // Максимум двух смежных календарных месяцев — 62 суток (31 + 31).
  assert.ok(HORIZON_DAYS >= 62, `HORIZON_DAYS=${HORIZON_DAYS} должен покрывать ≥ 2 месяца`);
});

// --- Время по часовому поясу устройства [ТР-006, ТР-018] ---

test('время срабатывания — remindTime в локали устройства (компоненты и секунды)', () => {
  const acc = account('acc-1', 'out');
  const specs = planOnce(
    [occurrence(acc, '2026-12-10', '2026-12-15')],
    settings({ remindTime: '10:07', outMode: 'two_dates' }),
  );
  for (const spec of specs) {
    const d = new Date(spec.at);
    assert.equal(d.getHours(), 10);
    assert.equal(d.getMinutes(), 7);
    assert.equal(d.getSeconds(), 0);
    assert.equal(d.getMilliseconds(), 0);
  }
});

test('часовой пояс берётся у устройства, не из UTC (subprocess TZ=Asia/Tokyo)', () => {
  const moduleUrl = new URL('../../src/services/reminder-planner.ts', import.meta.url).href;
  const child = `
    const { plan } = await import(${JSON.stringify(moduleUrl)});
    const out = plan({
      occurrences: [{
        account: { id: 'a1', type: 'out', title: 'Аренда', amountMinor: 1000, planDay: 10, dueDay: 15, createdAt: 0, updatedAt: 0 },
        period: '2026-12', planDate: '2026-12-10', dueDate: '2026-12-15', done: false,
      }],
      settings: { remindTime: '10:00', outMode: 'two_dates', inMode: 'off', showAmount: false },
      now: Date.UTC(2026, 11, 1, 0, 0),
      horizonEnd: Date.UTC(2026, 11, 31, 0, 0),
    });
    process.stdout.write(JSON.stringify(out.map((s) => s.at)));
  `;
  const stdout = execFileSync(
    process.execPath,
    ['--experimental-strip-types', '--input-type=module', '-e', child],
    { env: { ...process.env, TZ: 'Asia/Tokyo' }, encoding: 'utf8' },
  );
  // 10:00 и 15:00 по JST (UTC+9) = 01:00 UTC соответствующих дат.
  assert.deepEqual(JSON.parse(stdout), [
    Date.UTC(2026, 11, 10, 1, 0),
    Date.UTC(2026, 11, 15, 1, 0),
  ]);
});

// --- Границы входа ---

test('некорректное remindTime отклоняется явной ошибкой, а не пустым расписанием', () => {
  const acc = account('acc-1', 'out');
  assert.throws(
    () => planOnce([occurrence(acc, '2026-12-10', '2026-12-15')], settings({ remindTime: '25:00' })),
    /remindTime/,
  );
});

test('объект reminderPlanner реализует контракт ReminderPlanner', () => {
  const acc = account('acc-1', 'out');
  const occ = [occurrence(acc, '2026-12-10', '2026-12-15')];
  const s = settings({ remindTime: '10:00', outMode: 'two_dates' });
  assert.deepEqual(
    reminderPlanner.plan({ occurrences: occ, settings: s, now: NOW, horizonEnd: HORIZON_END }),
    plan({ occurrences: occ, settings: s, now: NOW, horizonEnd: HORIZON_END }),
  );
});
