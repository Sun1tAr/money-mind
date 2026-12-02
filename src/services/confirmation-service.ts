/**
 * `ConfirmationService` — идемпотентное подтверждение счёта за период с фактической суммой.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4, §5; docs/arch/ИН-004/api/contracts.md §1, §3;
 *           data-model.md §3.3, §5 (фактическая сумма); РШ-007; ADR-001; РШ-013.
 * Задача ЗД-005.
 *
 * Контракт §1 (дополнение ИН-004):
 *   confirm(accountId, period, actualAmountMinor)
 *     -> Promise<{ ok: true; confirmation } | { ok: false; errors }>
 *
 * Свойства:
 * - подтверждение помесячное и не переносится на следующий месяц: запись заводится
 *   отдельно на каждый период `(account_id, YYYY-MM)` [РШ-013, ТР-008];
 * - `actualAmountMinor` — фактическая (введённая) сумма закрытия периода: целое, `≥ 0`,
 *   копейки. Сумма проверяется через `Validation` до записи; невалидная сумма ошибку не
 *   проглатывает — запись не выполняется, возвращаются ошибки поля [contracts §3, §5; КП-002];
 * - подтверждение периода уже является снапшотом закрытия: плановая сумма как факт не
 *   сохраняется [РШ-007, ADR-001, КП-002];
 * - повторное подтверждение того же периода идемпотентно — обновляются `confirmedAt` и
 *   фактическая сумма, дубль не создаётся, ошибки нет; обеспечивается upsert-ом репозитория
 *   [ЗД-002, ТР-003];
 * - сервис — единственный путь записи `CONFIRMATION` (F4, `H4b.md §4`): каждая новая
 *   запись создаётся с фактической суммой, прошедшей валидацию;
 * - перевод счёта в «оплачено»/«получено» и скрытие подтверждённых по умолчанию
 *   сохраняются без изменения: `done` вхождения выводит `MonthViewService` из наличия
 *   подтверждения [ТР-003, КП-004];
 * - период проверяется на формат `YYYY-MM` на входе сервиса (граница), как в
 *   `MonthViewService`: неверное значение — ошибка диапазона, а не тихая запись.
 */
import type { Confirmation, FieldError } from '../domain/types.ts';
import { validateAmount } from '../domain/validation.ts';
import type { ConfirmationRepository } from '../data/confirmation-repository.ts';

/** Результат `confirm`: сохранённое подтверждение либо ошибки полей. [contracts §1, §5] */
export type ConfirmationResult =
  | { ok: true; confirmation: Confirmation }
  | { ok: false; errors: FieldError[] };

/** Контракт прикладного сервиса подтверждений. [contracts §1, §5] */
export interface ConfirmationService {
  /**
   * Идемпотентно подтверждает счёт `accountId` за период `period` (`YYYY-MM`),
   * сохраняя фактическую сумму `actualAmountMinor` (копейки, целое `≥ 0`).
   */
  confirm(
    accountId: string,
    period: string,
    actualAmountMinor: unknown,
  ): Promise<ConfirmationResult>;
}

/** Период в формате `YYYY-MM`; месяц — `01`..`12`. */
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Проверяет формат периода; неверный — ошибка диапазона (валидация входа). */
function assertPeriod(period: string): void {
  if (!PERIOD_RE.test(period)) {
    throw new RangeError(
      `Период должен быть в формате YYYY-MM, получено: ${JSON.stringify(period)}`,
    );
  }
}

/** Разбирает значение в целое число (number или строка из цифр); иначе — null. */
function toInteger(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  if (typeof value === 'string') {
    const s = value.trim();
    if (!/^[+-]?\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

/**
 * Целое значение после успешной валидации. Бросает, если инвариант нарушен: `validateAmount`
 * уже гарантировал целое, поэтому исключение сигнализирует о расхождении между правилами
 * валидации и разбором, а не о вводе пользователя.
 */
function requireInteger(field: string, value: unknown): number {
  const n = toInteger(value);
  if (n === null) {
    throw new Error(
      `ConfirmationService: поле «${field}» прошло валидацию, но не является целым`,
    );
  }
  return n;
}

/** Прикладной сервис подтверждений поверх `ConfirmationRepository`. */
export class LocalConfirmationService implements ConfirmationService {
  private readonly confirmations: ConfirmationRepository;

  constructor(confirmations: ConfirmationRepository) {
    this.confirmations = confirmations;
  }

  async confirm(
    accountId: string,
    period: string,
    actualAmountMinor: unknown,
  ): Promise<ConfirmationResult> {
    assertPeriod(period);

    // Валидация фактической суммы до записи: невалидный ввод не пишется вовсе. [contracts §3, §5]
    const errors = validateAmount(actualAmountMinor, 'actualAmountMinor');
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const amount = requireInteger('actualAmountMinor', actualAmountMinor);

    // Идемпотентность — на стороне репозитория: upsert по (account_id, period). [ЗД-002]
    const confirmation = await this.confirmations.confirm(accountId, period, amount);
    return { ok: true, confirmation };
  }
}
