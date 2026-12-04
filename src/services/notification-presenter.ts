/**
 * NotificationPresenter — чистая функция текстов уведомления ИН-002 (ЗД-004).
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §6 (`NotificationPresenter`); тексты — дословно
 * ТЗ §3 (заголовки T-50/51/52, названия T-53, сумма T-54) и UI-спецификация §8; приватность
 * суммы — ТЗ §5, `adr/004` (раздельные `body`/`publicBody`). Заголовок строится по направлению
 * и дате, тело — только названия счетов, сумма в основное представление добавляется лишь при
 * `showAmount=true` и никогда не попадает в урезанное (`publicBody`).
 *
 * Модуль без внешних зависимостей и обращений к БД/платформе [ТР-016]: исполняется Node
 * напрямую (type stripping). Типы берутся из ЗД-001 (`notification-types.ts`) и ниже по DAG
 * не переопределяются.
 */
import type { Direction, ReminderKind } from '../domain/notification-types.ts';

/** Вход презентера. [contracts §6] */
export interface PresentArgs {
  /** Направление счёта: `in` — входящий, `out` — исходящий. */
  direction: Direction;
  /** Вид даты срабатывания: `plan` | `intermediate` | `due`. */
  kind: ReminderKind;
  /** Названия счетов, к которым относится напоминание. */
  accountNames: string[];
  /** Сумма в копейках (целое ≥ 0) или `null`, если суммы нет. */
  amountMinor: number | null;
  /** Показывать ли сумму в шторке (в урезанное представление не влияет). */
  showAmount: boolean;
}

/**
 * Готовые тексты уведомления. `title` и `body` — шторочное представление;
 * `publicBody` — урезанное (заблокированный экран, всегда без суммы). [contracts §6; adr/004]
 */
export interface NotificationTexts {
  title: string;
  body: string;
  publicBody: string;
}

/** Контракт презентера текстов уведомления. [contracts §6] */
export interface NotificationPresenter {
  present(args: PresentArgs): NotificationTexts;
}

/** Заголовок исходящего напоминания — един для всех дат. [T-50; ТЗ §3] */
const TITLE_OUT = 'Счета не оплачены';
/** Заголовок входящего в планируемую и промежуточные даты. [T-51; ТЗ §3] */
const TITLE_IN_PLAN = 'Вы получили поступления?';
/** Заголовок входящего в крайнюю дату при неподтверждённом получении. [T-52; ТЗ §3] */
const TITLE_IN_DUE = 'Вы еще не получили?';

/**
 * Заголовок по направлению и дате. Для исходящего текст один на все даты; для входящего
 * крайняя дата отличается отдельным вопросом. [contracts §6; T-50/51/52]
 */
function titleFor(direction: Direction, kind: ReminderKind): string {
  if (direction === 'out') return TITLE_OUT;
  return kind === 'due' ? TITLE_IN_DUE : TITLE_IN_PLAN;
}

/** Названия счетов одним перечислением — единственное содержимое тела. [T-53] */
function namesText(accountNames: string[]): string {
  return accountNames.join(', ');
}

/**
 * Сумма со знаком, как в карточках приложения: «+ 16 000 ₽» для входящих,
 * «− 16 000 ₽» (U+2212) для исходящих; копейки — через запятую. [T-54]
 */
function formatAmount(direction: Direction, amountMinor: number): string {
  const sign = direction === 'in' ? '+' : '\u2212';
  const rubles = Math.trunc(amountMinor / 100);
  const kopecks = amountMinor % 100;
  const grouped = rubles.toLocaleString('ru-RU').replace(/\u00A0/g, ' ');
  const value = kopecks ? `${grouped},${String(kopecks).padStart(2, '0')}` : grouped;
  return `${sign} ${value} ₽`;
}

/**
 * Строит тексты уведомления по направлению, дате и настройке показа суммы.
 *
 * - `title` — фраза по направлению/дате (T-50/51/52);
 * - `publicBody` — только названия, сумма не добавляется никогда [ТР-014];
 * - `body` — названия; при `showAmount=true` и наличии суммы добавляется строка
 *   «Сумма: {сумма}» (T-54). При `showAmount=false` (или отсутствии суммы) `body === publicBody`.
 */
export function present(args: PresentArgs): NotificationTexts {
  const { direction, kind, accountNames, amountMinor, showAmount } = args;
  const title = titleFor(direction, kind);
  const publicBody = namesText(accountNames);

  let body = publicBody;
  if (showAmount && amountMinor !== null) {
    body = `${publicBody}\nСумма: ${formatAmount(direction, amountMinor)}`;
  }

  return { title, body, publicBody };
}

/** Единственный экземпляр презентера, реализующий контракт `NotificationPresenter`. [contracts §6] */
export const notificationPresenter: NotificationPresenter = Object.freeze({ present });
