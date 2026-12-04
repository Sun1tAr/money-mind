/**
 * ReminderPlanner — чистая функция построения расписания напоминаний ИН-002 (ЗД-003).
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §3 (`PlannerInput`, `ReminderSpec`, правила);
 * `architecture.md` §6.1, §8; `adr/003` (конечный горизонт, полная пересборка,
 * детерминированные ключи); ТЗ §3 (режимы `off`/`two_dates`/`daily`); tree.yaml ЗД-003
 * (КП-001, КП-007).
 *
 * Модуль без внешних зависимостей и без обращений к БД и платформе [ТР-016]: исполняется
 * Node напрямую (type stripping). Типы берутся из ЗД-001 (`notification-types.ts`) и домена
 * ИН-001 (`types.ts`, `Occurrence`); ниже по DAG они не переопределяются.
 */
import type { Occurrence } from '../domain/types.ts';
import type {
  Direction,
  NotificationSettings,
  ReminderKind,
  ReminderMode,
  ReminderSpec,
} from '../domain/notification-types.ts';

/**
 * Горизонт планирования вперёд, календарных суток. Условие H4b F1: значение числовое и не
 * меньше двух календарных месяцев. Максимальная длительность двух смежных календарных
 * месяцев — 62 суток (31 + 31), поэтому константа равна 62: при любом старте расписание
 * покрывает минимум два полных календарных месяца.
 *
 * `NotificationScheduler` (ЗД-007) считает `horizonEnd = now + HORIZON_DAYS * 86_400_000`
 * и передаёт его в `plan()`.
 */
export const HORIZON_DAYS = 62;

/** Вход чистого планировщика. [contracts §3] */
export interface PlannerInput {
  /** Вхождения месяца из `MonthViewService`, только неподтверждённые (`done=false`). */
  occurrences: Occurrence[];
  /** Текущие настройки уведомлений. */
  settings: NotificationSettings;
  /** Текущий момент, epoch ms. */
  now: number;
  /** Верхняя граница планирования, epoch ms (закрытая: `horizonEnd` включается). */
  horizonEnd: number;
}

/** Контракт планировщика. [contracts §3] */
export interface ReminderPlanner {
  plan(input: PlannerInput): ReminderSpec[];
}

/** Регулярное выражение локальной даты `YYYY-MM-DD` (как в `Occurrence`). */
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Регулярное выражение времени настроек `HH:MM`, часы `00…23`, минуты `00…59`. [contracts §2] */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
/** Страховка от выхода daily-диапазона за разумный размер (горизонт ≤ 62 суток). */
const MAX_DAILY_DAYS = 400;

/** Режим напоминаний для направления счёта. [contracts §1; ТЗ §3] */
function modeForDirection(direction: Direction, settings: NotificationSettings): ReminderMode {
  return direction === 'out' ? settings.outMode : settings.inMode;
}

/**
 * Разбирает `remindTime` (`HH:MM`). Планировщик — чистая функция, а `remindTime` приходит из
 * настроек, валидированных при сохранении (`NotificationSettingsService`, ЗД-006). Некорректное
 * значение — программная ошибка вызывающей стороны, а не повод молча не планировать напоминания.
 */
function parseRemindTime(remindTime: string): { hours: number; minutes: number } {
  const match = TIME_RE.exec(remindTime);
  if (!match) {
    throw new Error(
      `ReminderPlanner.plan: некорректное время настроек remindTime="${remindTime}" (ожидается HH:MM)`,
    );
  }
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

/**
 * Момент срабатывания, epoch ms: локальная дата `YYYY-MM-DD` и время `HH:MM` в поясе
 * устройства [ТР-006, ТР-018]. Конструктор `Date` без UTC-компонент трактует переданные
 * компоненты в текущем поясе процесса. Невалидная дата даёт `NaN` и отбрасывается вызывающим.
 */
function localEpochAt(date: string, hours: number, minutes: number): number {
  const match = DATE_RE.exec(date);
  if (!match) return Number.NaN;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), hours, minutes, 0, 0).getTime();
}

/** Прибавляет сутки к дате `YYYY-MM-DD` арифметикой UTC (без влияния DST на разбор). */
function addDays(date: string, days: number): string {
  const match = DATE_RE.exec(date);
  if (!match) return date;
  const shifted = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) + days * 86_400_000);
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${month}-${day}`;
}

/**
 * Вид срабатывания для даты: крайняя дата — `due` (приоритет), планируемая — `plan`,
 * остальные — `intermediate`. Правило едино для режимов `two_dates` и `daily`: если
 * `planDate === dueDate`, дата считается крайней, поэтому дублирующего срабатывания нет.
 * [contracts §3]
 */
function kindForDate(date: string, planDate: string, dueDate: string): ReminderKind {
  if (date === dueDate) return 'due';
  if (date === planDate) return 'plan';
  return 'intermediate';
}

/** Даты срабатываний вхождения по режиму. `planDate`…`dueDate` включительно для `daily`. */
function firingDates(occurrence: Occurrence, mode: ReminderMode): string[] {
  if (mode === 'off') return [];
  if (mode === 'two_dates') return [occurrence.planDate, occurrence.dueDate];

  const dates: string[] = [];
  // Строковое сравнение ISO-дат (`YYYY-MM-DD`) эквивалентно хронологическому.
  for (let date = occurrence.planDate; date <= occurrence.dueDate; date = addDays(date, 1)) {
    dates.push(date);
    if (dates.length >= MAX_DAILY_DAYS) break;
  }
  return dates;
}

/**
 * Строит расписание напоминаний: конкретные срабатывания только для неподтверждённых вхождений,
 * в окне `(now, horizonEnd]` и не позже `dueDate`; ключи детерминированы
 * (`targetAccountId:дата:kind`), результат отсортирован по моменту, затем по ключу.
 *
 * Тексты (`title`/`body`/`publicBody`) заполняет `NotificationPresenter` (ЗД-004) на этапе
 * оркестрации (ЗД-007) [РШ-013]: планировщик отвечает только за расписание, поэтому здесь
 * оставлены пустые строки-заглушки. Поля присутствуют, так как контракт возвращает
 * `ReminderSpec[]` и тип из ЗД-001 не переопределяется.
 */
export function plan(input: PlannerInput): ReminderSpec[] {
  const { occurrences, settings, now, horizonEnd } = input;
  const { hours, minutes } = parseRemindTime(settings.remindTime);

  const byKey = new Map<string, ReminderSpec>();
  for (const occurrence of occurrences) {
    // Подтверждённые счета не напоминают, включая срабатывание на сегодня [ТР-003, ТР-005].
    if (occurrence.done) continue;

    const direction: Direction = occurrence.account.type;
    const mode = modeForDirection(direction, settings);
    if (mode === 'off') continue;

    for (const date of firingDates(occurrence, mode)) {
      const kind = kindForDate(date, occurrence.planDate, occurrence.dueDate);
      const key = `${occurrence.account.id}:${date}:${kind}`;
      if (byKey.has(key)) continue; // идемпотентность: ключ уникален при неизменных входах

      const at = localEpochAt(date, hours, minutes);
      if (!Number.isFinite(at)) continue; // невалидная дата вхождения — срабатывание не строится
      if (!(at > now && at <= horizonEnd)) continue; // окно (now, horizonEnd]

      byKey.set(key, {
        key,
        at,
        direction,
        kind,
        targetAccountId: occurrence.account.id,
        title: '',
        body: '',
        publicBody: '',
      });
    }
  }

  return [...byKey.values()].sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** Единственный экземпляр планировщика, реализующий контракт `ReminderPlanner`. [contracts §3] */
export const reminderPlanner: ReminderPlanner = Object.freeze({ plan });
