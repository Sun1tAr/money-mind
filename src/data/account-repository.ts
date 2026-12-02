/**
 * Реализация `AccountRepository` на драйвере `Db` — ЗД-002 (v1), ЗД-002 ИН-004 (v2),
 * ЗД-023 ИН-006 (снятие категории и счётчик).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4; data-model.md §1..§4;
 *           docs/arch/ИН-004/api/contracts.md §2; data-model.md §2, §3.2;
 *           docs/arch/ИН-006/data-model.md §3.3, §4; H4b.md (F-06).
 * Строки преобразуются между `snake_case` (БД) и доменной моделью (`camelCase`).
 *
 * Схема v2 добавляет `category_id`, `payment_method`, `payment_value`; прежнее поле `link`
 * читается (deprecated) для строк v1, но приложением v2 не пишется. [РШ-014, РШ-017]
 *
 * Снятие категории (`clearCategoryByCategory`) не открывает транзакцию: владелец транзакции
 * удаления категории — `CategoryRepository.remove` (F-06), метод рассчитан на вызов внутри неё.
 */
import { randomUUID } from 'node:crypto';

import type { Account, AccountType, PaymentMethod } from '../domain/types.ts';
import type { Db, SqlValue } from './db.ts';

/** Контракт доступа к счетам (api/contracts.md §4). */
export interface AccountRepository {
  list(): Promise<Account[]>;
  get(id: string): Promise<Account | undefined>;
  create(input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account>;
  update(id: string, patch: Partial<Account>): Promise<Account>;
  /** Каскадно удаляет подтверждения; повторный вызов не падает. */
  delete(id: string): Promise<void>;
  /**
   * Снимает категорию со всех счетов указанной категории (`category_id → NULL`) и возвращает
   * число изменённых строк. Транзакцию не открывает: владелец удаления — `CategoryRepository.remove`
   * (F-06); вызов рассчитан на включение в его транзакцию. Строки счетов сохраняются (ТР-024).
   */
  clearCategoryByCategory(categoryId: string): Promise<number>;
  /** Число счетов, привязанных к категории (для S5; ТР-023). */
  countByCategory(categoryId: string): Promise<number>;
}

/** Строка таблицы `ACCOUNT` (схема v2). */
interface AccountRow {
  id: string;
  type: string;
  title: string;
  amount_minor: number;
  link: string | null;
  category_id: string | null;
  payment_method: string | null;
  payment_value: string | null;
  description: string | null;
  plan_day: number;
  due_day: number;
  created_at: number;
  updated_at: number;
}

const SELECT_COLUMNS =
  'id, type, title, amount_minor, link, category_id, payment_method, payment_value, ' +
  'description, plan_day, due_day, created_at, updated_at';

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
  if (row.category_id != null) account.categoryId = row.category_id;
  if (row.payment_method != null) account.paymentMethod = row.payment_method as PaymentMethod;
  if (row.payment_value != null) account.paymentValue = row.payment_value;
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

  const categoryId = patch.categoryId !== undefined ? patch.categoryId : existing.categoryId;
  if (categoryId != null && categoryId !== '') next.categoryId = categoryId;

  const paymentMethod =
    patch.paymentMethod !== undefined ? patch.paymentMethod : existing.paymentMethod;
  if (paymentMethod != null) next.paymentMethod = paymentMethod;

  const paymentValue =
    patch.paymentValue !== undefined ? patch.paymentValue : existing.paymentValue;
  if (paymentValue != null && paymentValue !== '') next.paymentValue = paymentValue;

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
    if (input.categoryId != null) account.categoryId = input.categoryId;
    if (input.paymentMethod != null) account.paymentMethod = input.paymentMethod;
    if (input.paymentValue != null) account.paymentValue = input.paymentValue;
    if (input.description != null) account.description = input.description;

    await this.db.run(
      `INSERT INTO ACCOUNT (${SELECT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        account.id,
        account.type,
        account.title,
        account.amountMinor,
        optional(account.link),
        optional(account.categoryId),
        optional(account.paymentMethod),
        optional(account.paymentValue),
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
         SET type = ?, title = ?, amount_minor = ?, link = ?, category_id = ?,
             payment_method = ?, payment_value = ?, description = ?,
             plan_day = ?, due_day = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.type,
        updated.title,
        updated.amountMinor,
        optional(updated.link),
        optional(updated.categoryId),
        optional(updated.paymentMethod),
        optional(updated.paymentValue),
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

  /**
   * Счета категории переводятся в «Без категории» одной инструкцией; строки `ACCOUNT` не удаляются.
   * Транзакцию не открывает — её владелец `CategoryRepository.remove` (F-06). [data-model §3.3]
   */
  async clearCategoryByCategory(categoryId: string): Promise<number> {
    const result = await this.db.run(
      'UPDATE ACCOUNT SET category_id = NULL WHERE category_id = ?',
      [categoryId],
    );
    return result.changes;
  }

  /** Число счетов, привязанных к категории (производное; не хранится). [data-model §7] */
  async countByCategory(categoryId: string): Promise<number> {
    const rows = await this.db.all<{ n: number }>(
      'SELECT COUNT(*) AS n FROM ACCOUNT WHERE category_id = ?',
      [categoryId],
    );
    return Number(rows[0]?.n ?? 0);
  }
}
