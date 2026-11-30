/**
 * Реализация `ConfirmationRepository` на драйвере `Db` — ЗД-002.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4; data-model.md §3, §4.
 * `confirm` — идемпотентный upsert по (`account_id`, `period`): повторный вызов
 * обновляет `confirmed_at` и не создаёт дубль.
 */
import { randomUUID } from 'node:crypto';

import type { Confirmation } from '../domain/types.ts';
import type { Db } from './db.ts';

/** Контракт доступа к подтверждениям (api/contracts.md §4). */
export interface ConfirmationRepository {
  listByPeriod(period: string): Promise<Confirmation[]>;
  isConfirmed(accountId: string, period: string): Promise<boolean>;
  /** Идемпотентный upsert. */
  confirm(accountId: string, period: string): Promise<Confirmation>;
  clearForAccount(accountId: string): Promise<void>;
}

/** Строка таблицы `CONFIRMATION`. */
interface ConfirmationRow {
  id: string;
  account_id: string;
  period: string;
  confirmed_at: number;
}

const SELECT_COLUMNS = 'id, account_id, period, confirmed_at';

/** Преобразует строку БД в доменный `Confirmation`. */
function toConfirmation(row: ConfirmationRow): Confirmation {
  return {
    id: row.id,
    accountId: row.account_id,
    period: row.period,
    confirmedAt: row.confirmed_at,
  };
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

  async confirm(accountId: string, period: string): Promise<Confirmation> {
    const confirmedAt = Date.now();
    await this.db.run(
      `INSERT INTO CONFIRMATION (${SELECT_COLUMNS}) VALUES (?, ?, ?, ?)
         ON CONFLICT (account_id, period) DO UPDATE SET confirmed_at = excluded.confirmed_at`,
      [randomUUID(), accountId, period, confirmedAt],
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
