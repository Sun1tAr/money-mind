/**
 * `CategoryService` — прикладной сервис списка и создания категорий счетов.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2, §3, §5; docs/initiatives/ИН-004/ТЗ.md §4.2;
 * РШ-009. Задача ЗД-004.
 *
 * Контракт §1 (delta ИН-004):
 *   list()        -> Promise<Category[]>
 *   create(name)  -> Promise<{ ok: true, value: Category } | { ok: false, errors: FieldError[] }>
 *
 * Свойства:
 * - `list` возвращает категории пользователя в порядке создания (для селекта и фильтра);
 * - `create` проходит валидацию имени (`Validation`) до любого сохранения; при ошибке запись
 *   не выполняется вовсе — частичного сохранения нет;
 * - имя нормализуется обрезкой пробелов до сохранения;
 * - созданная категория сразу доступна через `list` и может быть назначена счёту по `id`;
 * - переименование и удаление категории, уникальность имени — вне ИН-004 (F1, ИН-005).
 */
import type { Category, FieldError } from '../domain/types.ts';
import { validateCategoryName } from '../domain/validation.ts';
import type { CategoryRepository } from '../data/category-repository.ts';

/** Результат `create`: сохранённая категория либо ошибки полей. [contracts §1, §5] */
export type CategoryResult =
  | { ok: true; value: Category }
  | { ok: false; errors: FieldError[] };

/** Контракт прикладного сервиса категорий. [contracts §1] */
export interface CategoryService {
  /** Категории пользователя в порядке создания. */
  list(): Promise<Category[]>;
  /** Создаёт категорию с указанным именем; возвращает сохранённую запись либо ошибки. */
  create(name: unknown): Promise<CategoryResult>;
}

/**
 * Приводит имя к сохраняемому виду, согласованно с `validateCategoryName`: строка обрезается
 * по краям, конечное число приводится к строке, прочее — пусто (валидация даст ошибку).
 */
function normalizedName(name: unknown): string {
  if (typeof name === 'string') return name.trim();
  if (typeof name === 'number' && Number.isFinite(name)) return String(name);
  return '';
}

/** Прикладной сервис категорий поверх `CategoryRepository`. */
export class LocalCategoryService implements CategoryService {
  private readonly categories: CategoryRepository;

  constructor(categories: CategoryRepository) {
    this.categories = categories;
  }

  async list(): Promise<Category[]> {
    return this.categories.list();
  }

  async create(name: unknown): Promise<CategoryResult> {
    const errors = validateCategoryName(name);
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const value = await this.categories.create({ name: normalizedName(name) });
    return { ok: true, value };
  }
}
