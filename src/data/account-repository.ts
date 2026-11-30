/**
 * Реализация `AccountRepository` на драйвере `Db` — ЗД-002.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4; data-model.md §1..§4.
 * Строки преобразуются между `snake_case` (БД) и доменной моделью (`camelCase`).
 */
import { randomUUID } from 'node:crypto';

import type { Account, AccountType } from '../domain/types.ts';
import type { Db, SqlValue } from './db.ts';

/** Контракт доступа к счетам (api/contracts.md §4). */
export interface AccountRepository {
  list(): Promise<Account[]>;
  get(id: string): Promise<Account | undefined>;
  create(input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account>;
  update(id: string, patch: Partial<Account>): Promise<Account>;
  /** Каскадно удаляет подтверждения; повторный вызов не падает. */
  delete(id: string): Promise<void>;
}

/** Строка таблицы `ACCOUNT`. */
interface AccountRow {
  id: string;
  type: string;
  title: string;
  amount_minor: number;
  link: string | null;
  description: string | null;
  plan_day: number;
  due_day: number;
  created_at: number;
  updated_at: number;
}

const SELECT_COLUMNS =
  'id, type, title, amount_minor, link, description, plan_day, due_day, created_at, updated_at';

/** Преобразует строку БД в доменный `Account`; `null`-поля становятся `undefined`. */
function toAccount(row: AccountRow): Account {
  const account: Account = {
    id: row.id,
    type: row.type as AccountType,
    title: row.title,
    amountMinor: row.amount_minor,
    planDay: row.plan_day,
    dueDay: row.due_day,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (row.link != null) account.link = row.link;
  if (row.description != null) account.description = row.description;
  return account;
}

/** Приводит значение необязательного поля к параметру запроса (`undefined`/`null` → NULL). */
function optional(value: string | undefined | null): SqlValue {
  return value == null || value === '' ? null : value;
}

/** Сливает патч в существующий счёт, сохраняя `id`/`createdAt` и обновляя `updatedAt`. */
function merge(existing: Account, patch: Partial<Account>): Account {
  const next: Account = {
    id: existing.id,
    type: patch.type ?? existing.type,
    title: patch.title ?? existing.title,
    amountMinor: patch.amountMinor ?? existing.amountMinor,
    planDay: patch.planDay ?? existing.planDay,
    dueDay: patch.dueDay ?? existing.dueDay,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
  };

  const link = patch.link !== undefined ? patch.link : existing.link;
  if (link != null && link !== '') next.link = link;

  const description = patch.description !== undefined ? patch.description : existing.description;
  if (description != null) next.description = description;

  return next;
}

/** Счета в локальном SQLite-хранилище. */
export class SqliteAccountRepository implements AccountRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async list(): Promise<Account[]> {
    const rows = await this.db.all<AccountRow>(
      `SELECT ${SELECT_COLUMNS} FROM ACCOUNT ORDER BY created_at ASC, id ASC`,
    );
    return rows.map(toAccount);
  }

  async get(id: string): Promise<Account | undefined> {
    const rows = await this.db.all<AccountRow>(
      `SELECT ${SELECT_COLUMNS} FROM ACCOUNT WHERE id = ?`,
      [id],
    );
    return rows.length > 0 ? toAccount(rows[0]) : undefined;
  }

  async create(input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account> {
    const now = Date.now();
    const account: Account = {
      id: randomUUID(),
      type: input.type,
      title: input.title,
      amountMinor: input.amountMinor,
      planDay: input.planDay,
      dueDay: input.dueDay,
      createdAt: now,
      updatedAt: now,
    };
    if (input.link != null) account.link = input.link;
    if (input.description != null) account.description = input.description;

    await this.db.run(
      `INSERT INTO ACCOUNT (${SELECT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        account.id,
        account.type,
        account.title,
        account.amountMinor,
        optional(account.link),
        optional(account.description),
        account.planDay,
        account.dueDay,
        account.createdAt,
        account.updatedAt,
      ],
    );
    return account;
  }

  async update(id: string, patch: Partial<Account>): Promise<Account> {
    const existing = await this.get(id);
    if (existing === undefined) {
      throw new Error(`Счёт не найден: ${id}`);
    }

    const updated = merge(existing, patch);
    await this.db.run(
      `UPDATE ACCOUNT
         SET type = ?, title = ?, amount_minor = ?, link = ?, description = ?,
             plan_day = ?, due_day = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.type,
        updated.title,
        updated.amountMinor,
        optional(updated.link),
        optional(updated.description),
        updated.planDay,
        updated.dueDay,
        updated.updatedAt,
        updated.id,
      ],
    );
    return updated;
  }

  async delete(id: string): Promise<void> {
    // Подтверждения удаляются каскадом (FOREIGN KEY ... ON DELETE CASCADE).
    await this.db.transaction(async () => {
      await this.db.run('DELETE FROM ACCOUNT WHERE id = ?', [id]);
    });
  }
}
