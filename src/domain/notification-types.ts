/**
 * Общие типы и значения по умолчанию уведомлений ИН-002 (ЗД-001).
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §1–2, §4; data-model.md §2;
 * ТЗ §3 (режимы, время по умолчанию 12:00) и §5 (приватность).
 *
 * Модуль без внешних зависимостей: исполняется Node напрямую (type stripping),
 * типы стёрты во время выполнения. Значения по умолчанию ниже по DAG не
 * переопределяются: это единственное определение `DEFAULT_NOTIFICATION_SETTINGS`.
 */

/** Направление счёта: входящий (`in`) или исходящий (`out`). [contracts §1] */
export type Direction = 'in' | 'out';

/**
 * Режим напоминаний направления. [contracts §1; ТЗ §3]
 * - `off` — «Отключено», уведомлений нет;
 * - `two_dates` — «Две даты», в планируемую и крайнюю даты;
 * - `daily` — «Каждый день», ежедневно с планируемой по крайнюю включительно.
 */
export type ReminderMode = 'off' | 'two_dates' | 'daily';

/**
 * Вид даты срабатывания. [contracts §1; ТЗ §3]
 * - `plan` — планируемая дата;
 * - `intermediate` — промежуточный день (только при режиме «Каждый день»);
 * - `due` — крайняя дата.
 */
export type ReminderKind = 'plan' | 'intermediate' | 'due';

/**
 * Конкретное срабатывание напоминания, построенное планировщиком. [contracts §3]
 * `title`/`body` — шторочное представление; `publicBody` — урезанное
 * (заблокированный экран, всегда без суммы). [contracts §4; ТЗ §5]
 */
export interface ReminderSpec {
  /** Детерминированный идентификатор срабатывания (accountId + дата + kind). */
  key: string;
  /** Момент срабатывания, epoch ms (локальный пояс устройства). */
  at: number;
  direction: Direction;
  kind: ReminderKind;
  /** Счёт, к которому относится напоминание. */
  targetAccountId: string;
  /** Заголовок уведомления. */
  title: string;
  /** Основное (шторочное) представление. */
  body: string;
  /** Урезанное представление (заблокированный экран, без суммы). */
  publicBody: string;
}

/**
 * Настройки уведомлений приложения — единственная (singleton) строка. [contracts §2;
 * data-model §2] Одно время на оба направления и отдельный режим для каждого.
 */
export interface NotificationSettings {
  /** Время напоминаний, `HH:MM` (`00:00`…`23:59`); по умолчанию `12:00`. */
  remindTime: string;
  /** Режим для исходящих; по умолчанию `two_dates`. */
  outMode: ReminderMode;
  /** Режим для входящих; по умолчанию `two_dates`. */
  inMode: ReminderMode;
  /** Показывать сумму в шторке; по умолчанию `false`. */
  showAmount: boolean;
}

/** Уже запланированное срабатывание (для сверки с планировщиком ОС). [contracts §4] */
export interface PendingReminder {
  /** Тот же детерминированный ключ, что и у `ReminderSpec.key`. */
  key: string;
  /** Момент срабатывания, epoch ms. */
  at: number;
}

/** Состояние разрешения на уведомления. [contracts §4] */
export type PermissionState = 'granted' | 'denied' | 'prompt';

/**
 * Значения по умолчанию настроек уведомлений: `12:00`, режим «Две даты» для обоих
 * направлений, сумма выключена. [contracts §2; data-model §2, §4; ТР-006, ТР-007, ТР-015]
 *
 * Объект заморожен: значения по умолчанию не переопределяются ниже по DAG — потребители
 * копируют их (`{ ...DEFAULT_NOTIFICATION_SETTINGS }`) и не изменяют общий объект.
 */
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = Object.freeze({
  remindTime: '12:00',
  outMode: 'two_dates',
  inMode: 'two_dates',
  showAmount: false,
} satisfies NotificationSettings);
