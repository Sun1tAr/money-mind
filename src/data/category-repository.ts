/**
 * Реализация `CategoryRepository` на драйвере `Db` — ЗД-002 ИН-004.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2; data-model.md §3.1.
 * Категории ведёт пользователь: репозиторий умеет создать категорию и вернуть список
 * (для селекта и фильтра). Переименование и удаление — вне ИН-004 (F1, ИН-005).
 * Строки преобразуются между `snake_case` (БД) и доменной моделью (`camelCase`).
 */
import { randomUUID } from 'node:crypto';

import type { Category } from '../domain/types.ts';
import type { Db } from './db.ts';

/** Контракт доступа к категориям (api/contracts.md §1). */
export interface CategoryRepository {
  list(): Promise<Category[]>;
  create(input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>): Promise<Category>;
}

/** Строка таблицы `CATEGORY`. */
interface CategoryRow {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

const SELECT_COLUMNS = 'id, name, created_at, updated_at';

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

  constructor(db: Db) {
    this.db = db;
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
      `INSERT INTO CATEGORY (${SELECT_COLUMNS}) VALUES (?, ?, ?, ?)`,
      [category.id, category.name, category.createdAt, category.updatedAt],
    );
    return category;
  }
}
