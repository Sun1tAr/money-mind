/**
 * Реализация `ConfirmationRepository` на драйвере `Db` — ЗД-002 (v1), ЗД-002 ИН-004 (v2).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4; data-model.md §3, §4;
 *           docs/arch/ИН-004/api/contracts.md §1, §2; data-model.md §3.3 (фактическая сумма).
 * `confirm` — идемпотентный upsert по (`account_id`, `period`): повторный вызов
 * обновляет `confirmed_at` и не создаёт дубль. Схема v2 добавляет `actual_amount_minor`
 * (фактическая сумма закрытия периода); у строк v1 она `NULL`. [РШ-007; ADR-001]
 */
import { randomUUID } from 'node:crypto';

import type { Confirmation } from '../domain/types.ts';
import type { Db } from './db.ts';

/** Контракт доступа к подтверждениям (api/contracts.md §4). */
export interface ConfirmationRepository {
  listByPeriod(period: string): Promise<Confirmation[]>;
  isConfirmed(accountId: string, period: string): Promise<boolean>;
  /**
   * Идемпотентный upsert. `actualAmountMinor` — фактическая сумма закрытия периода
   * (копейки, целое ≥ 0); если не передана, прежнее значение сохраняется, а новая запись
   * остаётся без фактической суммы (совместимость со строками v1). [КП-002, КП-003]
   */
  confirm(accountId: string, period: string, actualAmountMinor?: number): Promise<Confirmation>;
  clearForAccount(accountId: string): Promise<void>;
}

/** Строка таблицы `CONFIRMATION` (схема v2). */
interface ConfirmationRow {
  id: string;
  account_id: string;
  period: string;
  actual_amount_minor: number | null;
  confirmed_at: number;
}

const SELECT_COLUMNS = 'id, account_id, period, actual_amount_minor, confirmed_at';

/** Преобразует строку БД в доменный `Confirmation`; `NULL` фактической суммы → `undefined`. */
function toConfirmation(row: ConfirmationRow): Confirmation {
  const confirmation: Confirmation = {
    id: row.id,
    accountId: row.account_id,
    period: row.period,
    confirmedAt: row.confirmed_at,
  };
  if (row.actual_amount_minor != null) {
    confirmation.actualAmountMinor = row.actual_amount_minor;
  }
  return confirmation;
}

/** Подтверждения периодов в локальном SQLite-хранилище. */
export class SqliteConfirmationRepository implements ConfirmationRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async listByPeriod(period: string): Promise<Confirmation[]> {
    const rows = await this.db.all<ConfirmationRow>(
      `SELECT ${SELECT_COLUMNS} FROM CONFIRMATION WHERE period = ? ORDER BY confirmed_at ASC, id ASC`,
      [period],
    );
    return rows.map(toConfirmation);
  }

  async isConfirmed(accountId: string, period: string): Promise<boolean> {
    const rows = await this.db.all<{ one: number }>(
      'SELECT 1 AS one FROM CONFIRMATION WHERE account_id = ? AND period = ? LIMIT 1',
      [accountId, period],
    );
    return rows.length > 0;
  }

  async confirm(
    accountId: string,
    period: string,
    actualAmountMinor?: number,
  ): Promise<Confirmation> {
    const confirmedAt = Date.now();
    await this.db.run(
      `INSERT INTO CONFIRMATION (${SELECT_COLUMNS}) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (account_id, period) DO UPDATE SET
           confirmed_at = excluded.confirmed_at,
           actual_amount_minor =
             COALESCE(excluded.actual_amount_minor, CONFIRMATION.actual_amount_minor)`,
      [randomUUID(), accountId, period, actualAmountMinor ?? null, confirmedAt],
    );

    const rows = await this.db.all<ConfirmationRow>(
      `SELECT ${SELECT_COLUMNS} FROM CONFIRMATION WHERE account_id = ? AND period = ?`,
      [accountId, period],
    );
    return toConfirmation(rows[0]);
  }

  async clearForAccount(accountId: string): Promise<void> {
    await this.db.run('DELETE FROM CONFIRMATION WHERE account_id = ?', [accountId]);
  }
}
