/**
 * `CategoryService` — прикладной сервис категорий счетов: список, создание, переименование,
 * удаление с подтверждением и список со счётчиками.
 *
 * Источник: docs/arch/ИН-004/api/contracts.md §1, §2, §3, §5; docs/arch/ИН-006/contracts.md
 *           §1, §2, §4, §6; docs/initiatives/ИН-004/ТЗ.md §4.2; РШ-009, РШ-010, РШ-011.
 *           Задачи ЗД-004 (ИН-004), ЗД-024 (ИН-006).
 *
 * Контракт §1 (delta ИН-004 + ИН-006):
 *   list()                     -> Promise<Category[]>
 *   create(name)               -> Promise<{ ok: true, value: Category } | { ok: false, errors }>
 *   rename(id, name)           -> Promise<{ ok: true, value: Category } | { ok: false, errors }>
 *   remove(id, confirmed)      -> Promise<{ ok: true } | { ok: false, reason: 'confirmation-required' }>
 *   listWithCounts()           -> Promise<CategoryView[]>
 *
 * Свойства:
 * - `list` возвращает категории пользователя в порядке создания (для селекта и фильтра);
 * - `create`/`rename` проходят валидацию имени (`Validation`) до любого сохранения; при ошибке
 *   запись не выполняется вовсе — частичного сохранения нет;
 * - `rename` проверяет уникальность имени без учёта регистра (кириллица) по нормализованному
 *   ключу; сама переименовываемая категория из проверки исключается, поэтому смена регистра
 *   собственного имени допустима (ТР-023, КП-024);
 * - `remove` при связанных счетах удаляет категорию только при `confirmed === true` — правило
 *   сервиса, а не только UI (ТР-025, КП-026); без связанных счетов подтверждение не требуется;
 *   транзакцию удаления владеет `CategoryRepository.remove` (F-06), сервис её не дублирует;
 * - `listWithCounts` — производный `accountCount` по каждому счёту-связке (для S5, ТР-023);
 * - имя нормализуется обрезкой пробелов до сохранения.
 */
import type { Category, CategoryView, FieldError } from '../domain/types.ts';
import { validateCategoryName } from '../domain/validation.ts';
import type { CategoryRepository } from '../data/category-repository.ts';

/** Результат `create`/`rename`: сохранённая категория либо ошибки полей. [contracts §1, §5] */
export type CategoryResult =
  | { ok: true; value: Category }
  | { ok: false; errors: FieldError[] };

/**
 * Результат `remove`: удалено либо требуется подтверждение пользователя.
 * `confirmation-required` возвращается, когда у категории есть связанные счета, а
 * `confirmed !== true` (ТР-025, КП-026).
 */
export type CategoryRemoveResult = { ok: true } | { ok: false; reason: 'confirmation-required' };

/** Контракт прикладного сервиса категорий. [contracts §1; delta ИН-006 §1] */
export interface CategoryService {
  /** Категории пользователя в порядке создания. */
  list(): Promise<Category[]>;
  /** Создаёт категорию с указанным именем; возвращает сохранённую запись либо ошибки. */
  create(name: unknown): Promise<CategoryResult>;
  /** Переименовывает категорию; проверяет непустоту, длину и уникальность без учёта регистра. */
  rename(id: string, name: unknown): Promise<CategoryResult>;
  /**
   * Удаляет категорию. Если к ней привязаны счета — только при `confirmed === true`;
   * иначе возвращает `confirmation-required`, ничего не меняя. [ТР-025, КП-025, КП-026]
   */
  remove(id: string, confirmed: boolean): Promise<CategoryRemoveResult>;
  /** Категории с числом связанных счетов — для экрана S5. [contracts §1, §2; ТР-023] */
  listWithCounts(): Promise<CategoryView[]>;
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

  /**
   * Создание категории. Уникальность имени проверяется по нормализованному ключу
   * (без учёта регистра, включая кириллицу) среди существующих категорий — так же,
   * как при переименовании (DEF-04): дубликат даёт ошибку поля `name`, а не общую
   * ошибку уникального индекса БД. При ошибке валидации запись не выполняется.
   * [ТР-023, КП-006; data-model инвариант 1; contracts §4]
   */
  async create(name: unknown): Promise<CategoryResult> {
    const categories = await this.categories.list();
    const errors = validateCategoryName(name, categories.map((category) => category.name));
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const value = await this.categories.create({ name: normalizedName(name) });
    return { ok: true, value };
  }

  /**
   * Переименование категории. Уникальность проверяется по нормализованному ключу
   * (без учёта регистра, включая кириллицу) среди прочих категорий — сама переименовываемая
   * исключается. При ошибке валидации запись не выполняется. [ТР-023, КП-024]
   */
  async rename(id: string, name: unknown): Promise<CategoryResult> {
    const categories = await this.categories.list();
    const others = categories.filter((category) => category.id !== id).map((c) => c.name);
    const errors = validateCategoryName(name, others);
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const value = await this.categories.rename(id, normalizedName(name));
    return { ok: true, value };
  }

  /**
   * Удаление категории. Правило подтверждения — на уровне сервиса, не UI: если у категории
   * есть связанные счета и подтверждение не получено, операция не выполняется. Транзакцию
   * (счета → «Без категории», затем `DELETE`) владеет `CategoryRepository.remove` (F-06).
   * [ТР-024, ТР-025, КП-025, КП-026]
   */
  async remove(id: string, confirmed: boolean): Promise<CategoryRemoveResult> {
    const linked = await this.categories.countAccountsByCategory(id);
    if (linked > 0 && confirmed !== true) {
      return { ok: false, reason: 'confirmation-required' };
    }
    await this.categories.remove(id);
    return { ok: true };
  }

  /** Категории с числом связанных счетов (`accountCount` — производное, не хранится). [S5] */
  async listWithCounts(): Promise<CategoryView[]> {
    const categories = await this.categories.list();
    return Promise.all(
      categories.map(async (category) => ({
        ...category,
        accountCount: await this.categories.countAccountsByCategory(category.id),
      })),
    );
  }
}
