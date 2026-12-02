/**
 * Реализация `CategoryRepository` на драйвере `Db` — ЗД-002 ИН-004; ЗД-023 ИН-006.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2; docs/arch/ИН-006/contracts.md §1, §4;
 *           docs/arch/ИН-006/data-model.md §3.1, §3.3, §4, §8; docs/arch/ИН-006/H4b.md (F-06).
 * Категории ведёт пользователь: репозиторий создаёт, перечисляет, переименовывает и удаляет
 * категорию (ЗД-023). Регистронезависимая уникальность имени держится уникальным индексом
 * `ux_category_key` по нормализованному ключу `name_key` (схема v3; F-01).
 *
 * Удаление категории — единая транзакция: счета переводятся в «Без категории»
 * (`AccountRepository.clearCategoryByCategory`), затем удаляется строка `CATEGORY`. Владелец
 * транзакции — только `remove` (F-06): `AccountRepository` сам транзакций не открывает.
 * Строки преобразуются между `snake_case` (БД) и доменной моделью (`camelCase`).
 */
import { randomUUID } from 'node:crypto';

import type { Category } from '../domain/types.ts';
import { normalizeCategoryName } from '../domain/validation.ts';
import type { AccountRepository } from './account-repository.ts';
import { SqliteAccountRepository } from './account-repository.ts';
import type { Db } from './db.ts';

/** Контракт доступа к категориям (api/contracts.md §1; delta ИН-006 §1). */
export interface CategoryRepository {
  list(): Promise<Category[]>;
  create(input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category>;
  /** Переименование: обновляет `name` и `name_key`; дубликат имени (без учёта регистра) отклоняется. */
  rename(id: string, name: string): Promise<Category>;
  /** Удаление категории: единая транзакция — счета «Без категории», затем `DELETE` (F-06). */
  remove(id: string): Promise<void>;
  /** Число счетов, привязанных к категории (для S5; ТР-023). */
  countAccountsByCategory(id: string): Promise<number>;
}

/** Строка таблицы `CATEGORY` (схема v3 добавляет `name_key`, в домен не выносится). */
interface CategoryRow {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

const SELECT_COLUMNS = 'id, name, created_at, updated_at';
const INSERT_COLUMNS = 'id, name, name_key, created_at, updated_at';

/** Преобразует строку БД в доменный `Category`. */
function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Категории счетов в локальном SQLite-хранилище. */
export class SqliteCategoryRepository implements CategoryRepository {
  private readonly db: Db;
  private readonly accounts: AccountRepository;

  /**
   * `accounts` — репозиторий счетов для удаления и счётчика. По умолчанию создаётся поверх
   * того же `db`; явная передача нужна для композиции, где используется общий экземпляр.
   */
  constructor(db: Db, accounts: AccountRepository = new SqliteAccountRepository(db)) {
    this.db = db;
    this.accounts = accounts;
  }

  async list(): Promise<Category[]> {
    const rows = await this.db.all<CategoryRow>(
      `SELECT ${SELECT_COLUMNS} FROM CATEGORY ORDER BY created_at ASC, id ASC`,
    );
    return rows.map(toCategory);
  }

  async create(input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category> {
    const now = Date.now();
    const category: Category = {
      id: randomUUID(),
      name: input.name,
      createdAt: now,
      updatedAt: now,
    };
    await this.db.run(
      `INSERT INTO CATEGORY (${INSERT_COLUMNS}) VALUES (?, ?, ?, ?, ?)`,
      [
        category.id,
        category.name,
        normalizeCategoryName(category.name),
        category.createdAt,
        category.updatedAt,
      ],
    );
    return category;
  }

  /**
   * Обновляет имя и нормализованный ключ. Уникальность держит индекс `ux_category_key`:
   * попытка дубликата (в том числе кириллицей в ином регистре) отклоняется ошибкой БД.
   * Неизвестный `id` — ошибка, изменения не выполняются. [ТР-023; КП-024]
   */
  async rename(id: string, name: string): Promise<Category> {
    const now = Date.now();
    const result = await this.db.run(
      'UPDATE CATEGORY SET name = ?, name_key = ?, updated_at = ? WHERE id = ?',
      [name, normalizeCategoryName(name), now, id],
    );
    if (result.changes === 0) {
      throw new Error(`Категория не найдена: ${id}`);
    }
    const rows = await this.db.all<CategoryRow>(
      `SELECT ${SELECT_COLUMNS} FROM CATEGORY WHERE id = ?`,
      [id],
    );
    return toCategory(rows[0]);
  }

  /**
   * Удаление категории. Единая транзакция (владелец — этот метод, F-06): сначала счета
   * категории переводятся в «Без категории», затем удаляется сама категория. Счета не
   * удаляются (ТР-024, КП-025); повторный вызов идемпотентен. [data-model §3.3, §8]
   */
  async remove(id: string): Promise<void> {
    await this.db.transaction(async () => {
      await this.accounts.clearCategoryByCategory(id);
      await this.db.run('DELETE FROM CATEGORY WHERE id = ?', [id]);
    });
  }

  /** Число счетов категории — основание для требования подтверждения удаления (ТР-025, КП-026). */
  async countAccountsByCategory(id: string): Promise<number> {
    return this.accounts.countByCategory(id);
  }
}
