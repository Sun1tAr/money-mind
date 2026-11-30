/**
 * `ConfirmationService` — идемпотентное подтверждение счёта за период.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4, §5; data-model.md §3, §6; РШ-013.
 * Задача ЗД-005.
 *
 * Контракт §5:
 *   confirm(accountId, period) -> Promise<void>
 *
 * Свойства:
 * - подтверждение помесячное и не переносится на следующий месяц: запись заводится
 *   отдельно на каждый период `(account_id, YYYY-MM)` [РШ-013, ТР-008];
 * - повторное подтверждение того же периода идемпотентно — обновляется `confirmedAt`,
 *   дубль не создаётся, ошибки нет; обеспечивается upsert-ом репозитория [ЗД-002, ТР-003];
 * - период проверяется на формат `YYYY-MM` на входе сервиса (граница), как в
 *   `MonthViewService`: неверное значение — ошибка диапазона, а не тихая запись.
 */
import type { ConfirmationRepository } from '../data/confirmation-repository.ts';

/** Контракт прикладного сервиса подтверждений. [contracts §5] */
export interface ConfirmationService {
  /** Идемпотентно подтверждает счёт `accountId` за период `period` (`YYYY-MM`). */
  confirm(accountId: string, period: string): Promise<void>;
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

/** Прикладной сервис подтверждений поверх `ConfirmationRepository`. */
export class LocalConfirmationService implements ConfirmationService {
  private readonly confirmations: ConfirmationRepository;

  constructor(confirmations: ConfirmationRepository) {
    this.confirmations = confirmations;
  }

  async confirm(accountId: string, period: string): Promise<void> {
    assertPeriod(period);
    // Идемпотентность — на стороне репозитория: upsert по (account_id, period). [ЗД-002]
    await this.confirmations.confirm(accountId, period);
  }
}
