/**
 * Построение вхождений месяца из шаблонов счетов и подтверждений — ЗД-003;
 * фильтр по категории — ЗД-007 (ИН-004).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §2, §5; data-model.md §2, §5, §6;
 * РШ-011, РШ-018; docs/arch/ИН-004/api/contracts.md §1; РШ-010.
 *
 * Сервис не хранит состояние: вхождения (§2 `Occurrence`) выводятся из шаблонов
 * (`Account`) и помесячных подтверждений (`Confirmation`) через публичные контракты
 * репозиториев ЗД-002. Необязательный `categoryFilter` сужает выдачу по
 * `ACCOUNT.category_id`; вызов без фильтра сохраняет прежнее поведение. [КП-007, КП-015]
 */
import type { AccountRepository } from '../data/account-repository.ts';
import type { CategoryRepository } from '../data/category-repository.ts';
import type { ConfirmationRepository } from '../data/confirmation-repository.ts';
import type { Account, AccountType, Occurrence } from '../domain/types.ts';

/** Опции отображения месяца. `hideDone` — режим экрана, не поле данных (ТР-006). */
export interface MonthViewOptions {
  hideDone: boolean;
}

/**
 * Фильтр вхождений по категории счёта. [РШ-010; api/contracts §1]
 * - `null`/`undefined` — все вхождения (совместимость с вызовом без фильтра);
 * - специальное значение `'none'` — «Без категории» (`ACCOUNT.category_id IS NULL`);
 * - иначе — идентификатор категории (`CATEGORY.id`).
 *
 * Идентификаторы категорий — UUID, поэтому литерал `'none'` не конфликтует с ними.
 */
export type CategoryFilter = string | 'none' | null;

/** Контракт сервиса главного экрана (api/contracts.md §5). */
export interface MonthViewService {
  /**
   * Вхождения месяца `period` (`YYYY-MM`) по возрастанию `planDay`.
   * `categoryFilter` — необязательный фильтр по `ACCOUNT.category_id` (ТР-006, КП-007).
   */
  build(
    period: string,
    opts: MonthViewOptions,
    categoryFilter?: CategoryFilter,
  ): Promise<Occurrence[]>;
}

/** Зависимости сервиса: чтение шаблонов счетов и подтверждений периода. */
export interface MonthViewDeps {
  accounts: AccountRepository;
  confirmations: ConfirmationRepository;
  /**
   * Категории — необязательная зависимость контракта §1. Фильтр читает `category_id`
   * из счёта, поэтому запрос к `CATEGORY` не требуется; поле принято для полноты
   * контракта и совместимости композиции. [architecture §6.1]
   */
  categories?: CategoryRepository;
}

/** Период в формате `YYYY-MM`; месяц — `01`..`12`. */
const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Разобранный период: календарный год и месяц (1..12). */
interface YearMonth {
  year: number;
  month: number;
}

/** Число дней в месяце `month` (1..12) года `year`. */
function daysInMonth(year: number, month: number): number {
  // День 0 следующего месяца — последний день текущего.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Формирует дату `YYYY-MM-DD` с ведущими нулями. */
function formatDate(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

/** Разбирает период `YYYY-MM`; неверный формат — ошибка диапазона (валидация входа). */
function parsePeriod(period: string): YearMonth {
  const match = PERIOD_RE.exec(period);
  if (match === null) {
    throw new RangeError(`Период должен быть в формате YYYY-MM, получено: ${JSON.stringify(period)}`);
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

/**
 * Планируемая дата вхождения: день нормализуется к длине месяца
 * (`day = min(planDay, дней_в_месяце)`), напр. 31 февраля → 28/29. [data-model §6]
 */
function computePlanDate(period: YearMonth, planDay: number): string {
  const day = Math.min(planDay, daysInMonth(period.year, period.month));
  return formatDate(period.year, period.month, day);
}

/**
 * Крайняя дата: при `dueDay < planDay` относится к следующему месяцу относительно
 * планируемой, иначе — к тому же; день нормализуется к длине целевого месяца.
 * Пример: planDay 28, dueDay 5 → 05 следующего месяца. [ТР-007, КП-015, data-model §6]
 */
function computeDueDate(period: YearMonth, planDay: number, dueDay: number): string {
  const rollsOver = dueDay < planDay;
  const month = rollsOver ? (period.month % 12) + 1 : period.month;
  const year = rollsOver && period.month === 12 ? period.year + 1 : period.year;
  const day = Math.min(dueDay, daysInMonth(year, month));
  return formatDate(year, month, day);
}

/**
 * Ранг типа для вторичной сортировки внутри дня: доход (`in`) идёт выше расхода
 * (`out`). [ТР-003, КП-003; architecture §6]
 */
function typeRank(type: AccountType): number {
  return type === 'in' ? 0 : 1;
}

/**
 * Проверяет соответствие счёта фильтру категории. `null`/`undefined` — без ограничения;
 * `'none'` — только счета без категории; иначе — точное совпадение `categoryId`. [КП-007]
 */
function matchesCategory(account: Account, filter: CategoryFilter | undefined): boolean {
  if (filter === undefined || filter === null) return true;
  const categoryId = account.categoryId ?? null;
  if (filter === 'none') return categoryId === null || categoryId === '';
  return categoryId === filter;
}

/** Сервис главного экрана: вхождения месяца из шаблонов и подтверждений. */
export class LocalMonthViewService implements MonthViewService {
  private readonly accounts: AccountRepository;
  private readonly confirmations: ConfirmationRepository;

  constructor(deps: MonthViewDeps) {
    this.accounts = deps.accounts;
    this.confirmations = deps.confirmations;
  }

  async build(
    period: string,
    opts: MonthViewOptions,
    categoryFilter?: CategoryFilter,
  ): Promise<Occurrence[]> {
    const parsed = parsePeriod(period);

    const accounts = await this.accounts.list();
    const confirmed = new Set(
      (await this.confirmations.listByPeriod(period)).map((confirmation) => confirmation.accountId),
    );

    const occurrences = accounts
      // Фильтр по категории счёта — условие чтения представления. [РШ-010, КП-007]
      .filter((account) => matchesCategory(account, categoryFilter))
      .map(
        (account): Occurrence => ({
          account,
          period,
          planDate: computePlanDate(parsed, account.planDay),
          dueDate: computeDueDate(parsed, account.planDay, account.dueDay),
          done: confirmed.has(account.id),
        }),
      )
      // `hideDone` — режим экрана: подтверждённые исключаются из выдачи. [ТР-006, КП-008]
      .filter((occurrence) => !(opts.hideDone && occurrence.done));

    // Сортировка от старой к новой по дню планируемой даты (`planDate` растёт
    // вместе с `planDay`, поэтому порядок дней прежний); внутри одного дня (совпадение
    // `planDate`) доход выше расхода. При полном равенстве порядок репозитория
    // (created_at, id) сохраняется — sort в V8 стабилен. [ТР-001/КП-001; ТР-003/КП-003]
    occurrences.sort((a, b) => {
      if (a.planDate !== b.planDate) return a.planDate < b.planDate ? -1 : 1;
      return typeRank(a.account.type) - typeRank(b.account.type);
    });
    return occurrences;
  }
}
