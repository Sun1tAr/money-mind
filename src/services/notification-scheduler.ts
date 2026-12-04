/**
 * `NotificationScheduler` — оркестратор расписания напоминаний ИН-002 (ЗД-007).
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §5 (`NotificationScheduler`); потоки и отказы —
 * architecture.md §6.1 (планирование), §6.2 (прекращение), §7 (отказы), §8 (инварианты 3, 6);
 * ТЗ §3 (прекращение после подтверждения, включая срабатывание на сегодня); runtime.md §4
 * (канал на старте, точность по поясу устройства); tree.yaml (ЗД-007, КП-001/003/005/007/016/017/018).
 *
 * Роль: полная пересборка расписания по событиям (старт/возврат, сохранение настроек, подтверждение,
 * загрузка устройства) и точечная отмена срабатываний подтверждённого счёта. Сервис не хранит
 * состояние и не ходит в сеть: срабатывания — производные от вхождений месяца (`MonthViewService`),
 * настроек (`NotificationSettingsService`) и чистых планировщика/презентера, а все действия с
 * планировщиком ОС идут только через порт `NotificationGateway` (подменяется фейком в тестах).
 *
 * Идемпотентность (contracts §5): перед `schedule` желаемый набор сверяется с `listPending`, и
 * ставятся/отменяются только расхождения (по ключу и моменту). При неизменных данных повторная
 * пересборка не вызывает `schedule`/`cancel` (architecture §8, инвариант 6).
 *
 * Отказы (architecture §7): недоступность адаптера проглатывается — пересборка повторится на
 * следующем событии, пользовательских диалогов не вводится; срабатывания не дублируются благодаря
 * детерминированным ключам.
 */
import type { Account, Occurrence } from '../domain/types.ts';
import type { NotificationSettings, ReminderSpec } from '../domain/notification-types.ts';
import type { NotificationGateway } from '../native/notification-gateway.ts';
import { HORIZON_DAYS, reminderPlanner } from './reminder-planner.ts';
import type { ReminderPlanner } from './reminder-planner.ts';
import { notificationPresenter } from './notification-presenter.ts';
import type { NotificationPresenter } from './notification-presenter.ts';
import type { NotificationSettingsService } from './notification-settings-service.ts';
import type { MonthViewService } from './month-view-service.ts';

/** Одна миллисекунда в сутках — для перевода горизонта из суток в момент. */
const DAY_MS = 86_400_000;

/** Страховка от некорректного периода: горизонт не превышает разумное число месяцев. */
const MAX_HORIZON_MONTHS = 24;

/** Ключ срабатывания: `targetAccountId:YYYY-MM-DD:kind` (см. ReminderPlanner ЗД-003). */
const REMINDER_KEY_RE = /^(.*):(\d{4}-\d{2}-\d{2}):(?:plan|intermediate|due)$/;

/** Контракт оркестратора расписания напоминаний. [contracts §5] */
export interface NotificationScheduler {
  /** Полная пересборка: вхождения по горизонту → plan → сверка с `listPending` → schedule/cancel. */
  reschedule(): Promise<void>;
  /** Отмена срабатываний счёта за период (после подтверждения). Идемпотентна. */
  cancelForAccount(accountId: string, period: string): Promise<void>;
  /** Реакция на сохранение настроек: пересборка с новыми значениями. */
  onSettingsChanged(): Promise<void>;
}

/**
 * Зависимости оркестратора. `planner`/`presenter`/`now` необязательны: по умолчанию берутся
 * чистые модули ЗД-003/ЗД-004 и системные часы, а в тестах подменяются.
 */
export interface NotificationSchedulerDeps {
  settings: NotificationSettingsService;
  monthView: MonthViewService;
  gateway: NotificationGateway;
  /** Планировщик срабатываний; по умолчанию `reminderPlanner`. */
  planner?: ReminderPlanner;
  /** Презентер текстов; по умолчанию `notificationPresenter`. */
  presenter?: NotificationPresenter;
  /** Часы (epoch ms); по умолчанию `Date.now`. Точка подмены в тестах. */
  now?: () => number;
}

/** Период `YYYY-MM` локального месяца момента `epoch`. */
function periodOf(epoch: number): string {
  const date = new Date(epoch);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Следующий календарный месяц периода `YYYY-MM`. */
function nextPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number);
  const rolled = month === 12;
  const nextMonth = rolled ? 1 : month + 1;
  const nextYear = rolled ? year + 1 : year;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

/**
 * Относится ли ключ срабатывания к счёту и его диапазону `[planDate, dueDate]`. Если вхождение
 * периода не найдено (счёт удалён), отменяются все обнаруженные срабатывания счёта.
 */
function keyMatchesAccount(
  key: string,
  accountId: string,
  planDate: string | undefined,
  dueDate: string | undefined,
): boolean {
  const match = REMINDER_KEY_RE.exec(key);
  if (match === null) return false;
  const [, keyAccountId, date] = match;
  if (keyAccountId !== accountId) return false;
  if (planDate === undefined || dueDate === undefined) return true;
  // Строковое сравнение ISO-дат (`YYYY-MM-DD`) эквивалентно хронологическому.
  return date >= planDate && date <= dueDate;
}

/**
 * Дополняет срабатывания текстами презентера: названия счёта и сумма (сумма в шторочное
 * представление попадает только при `showAmount`, в урезанное — никогда; решает презентер).
 */
function withTexts(
  specs: ReminderSpec[],
  accountsById: Map<string, Account>,
  settings: NotificationSettings,
  presenter: NotificationPresenter,
): ReminderSpec[] {
  return specs.map((spec) => {
    const account = accountsById.get(spec.targetAccountId);
    const texts = presenter.present({
      direction: spec.direction,
      kind: spec.kind,
      accountNames: account ? [account.title] : [],
      amountMinor: account ? account.amountMinor : null,
      showAmount: settings.showAmount,
    });
    return { ...spec, ...texts };
  });
}

/** Оркестратор расписания поверх портов месяца/настроек/платформы и чистых plan/present. */
export class LocalNotificationScheduler implements NotificationScheduler {
  private readonly settings: NotificationSettingsService;
  private readonly monthView: MonthViewService;
  private readonly gateway: NotificationGateway;
  private readonly planner: ReminderPlanner;
  private readonly presenter: NotificationPresenter;
  private readonly now: () => number;

  constructor(deps: NotificationSchedulerDeps) {
    this.settings = deps.settings;
    this.monthView = deps.monthView;
    this.gateway = deps.gateway;
    this.planner = deps.planner ?? reminderPlanner;
    this.presenter = deps.presenter ?? notificationPresenter;
    this.now = deps.now ?? (() => Date.now());
  }

  async reschedule(): Promise<void> {
    try {
      const now = this.now();
      const horizonEnd = now + HORIZON_DAYS * DAY_MS;

      const settings = await this.settings.get();
      const occurrences = await this.collectOccurrences(now, horizonEnd);
      const accountsById = new Map(occurrences.map((occ) => [occ.account.id, occ.account]));

      const specs = this.planner.plan({ occurrences, settings, now, horizonEnd });
      const desired = withTexts(specs, accountsById, settings, this.presenter);

      const pending = await this.gateway.listPending();
      const pendingByKey = new Map(pending.map((item) => [item.key, item.at] as const));

      // Расхождения: ставим отсутствующие или сместившиеся по времени; отменяем лишние.
      const toSchedule = desired.filter((spec) => pendingByKey.get(spec.key) !== spec.at);
      const desiredKeys = new Set(desired.map((spec) => spec.key));
      const toCancel = pending.filter((item) => !desiredKeys.has(item.key)).map((item) => item.key);

      if (toSchedule.length > 0) {
        // runtime §4.1: канал нужен до постановки срабатываний (Android 8+); идемпотентно.
        await this.gateway.ensureChannel();
        await this.gateway.schedule(toSchedule);
      }
      if (toCancel.length > 0) {
        await this.gateway.cancel(toCancel);
      }
    } catch {
      // architecture §7: недоступность адаптера проглатывается; пересборка повторится на событии.
    }
  }

  async cancelForAccount(accountId: string, period: string): Promise<void> {
    try {
      // Вхождения периода дают диапазон `planDate…dueDate` счёта (крайняя дата может уходить
      // в следующий месяц), поэтому отменяются только срабатывания этого вхождения, включая
      // назначенные на сегодня [ТР-003, ТР-005; architecture §6.2].
      const occurrences = await this.monthView.build(period, { hideDone: false });
      const occurrence = occurrences.find((item) => item.account.id === accountId);

      const pending = await this.gateway.listPending();
      const keys = pending
        .filter((item) => keyMatchesAccount(item.key, accountId, occurrence?.planDate, occurrence?.dueDate))
        .map((item) => item.key);

      if (keys.length > 0) {
        // Отмена идемпотентна: повторный вызов с пустым набором ничего не делает [architecture §6.2].
        await this.gateway.cancel(keys);
      }
    } catch {
      // architecture §7: недоступность адаптера проглатывается; отмена повторится на событии.
    }
  }

  async onSettingsChanged(): Promise<void> {
    await this.reschedule();
  }

  /** Собирает вхождения всех календарных месяцев, покрывающих `(now, horizonEnd]`. */
  private async collectOccurrences(now: number, horizonEnd: number): Promise<Occurrence[]> {
    const occurrences: Occurrence[] = [];
    const endPeriod = periodOf(horizonEnd);
    let period = periodOf(now);

    for (let guard = 0; period <= endPeriod && guard < MAX_HORIZON_MONTHS; guard += 1) {
      occurrences.push(...(await this.monthView.build(period, { hideDone: false })));
      period = nextPeriod(period);
    }
    return occurrences;
  }
}
