/**
 * `AccountService` — прикладной сервис создания, правки и удаления шаблона счёта.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §3, §5, §6; РШ-019, РШ-020. Задача ЗД-004.
 *
 * Контракт §5:
 *   create(input)     -> { ok: true, account } | { ok: false, errors }
 *   update(id, input) -> { ok: true, account } | { ok: false, errors }
 *   remove(id)        -> void
 *
 * Свойства:
 * - ввод проходит общую валидацию `validate` (§3) до любого сохранения;
 * - при ошибках валидации запись не выполняется вовсе — частичного сохранения нет;
 * - `update` изменяет только шаблон (`ACCOUNT`) и не трогает подтверждения периодов,
 *   поэтому подтверждение текущего месяца сохраняется (РШ-019, КП-012);
 * - `remove` делегирует репозиторию: счёт и его подтверждения удаляются в одной
 *   транзакции, повторный вызов не падает (РШ-020, КП-013).
 *
 * Приведение «сырой» формы к доменному вводу дублирует разбор числовых полей из
 * `domain/validation.ts` намеренно: `validate` только проверяет, но не возвращает
 * нормализованные значения, а репозиторий ожидает типизированные поля.
 */
import type { Account, AccountType, FieldError } from '../domain/types.ts';
import { validate } from '../domain/validation.ts';
import type { AccountRepository } from '../data/account-repository.ts';

/** Доменный ввод шаблона: поля формы без служебных `id`/`createdAt`/`updatedAt`. */
export type AccountInput = Omit<Account, 'id' | 'createdAt' | 'updatedAt'>;

/** Результат `create`/`update`: сохранённый счёт либо ошибки полей. [contracts §5] */
export type AccountResult =
  | { ok: true; account: Account }
  | { ok: false; errors: FieldError[] };

/** Контракт прикладного сервиса счетов. [contracts §5] */
export interface AccountService {
  create(input: unknown): Promise<AccountResult>;
  update(id: string, input: unknown): Promise<AccountResult>;
  remove(id: string): Promise<void>;
}

/** Приводит произвольный ввод к объекту-источнику; не-объект — как пустая форма. */
function asRecord(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
}

/** Обрезанная непустая строка; пусто/не строка → `undefined`. */
function optionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const s = value.trim();
  return s === '' ? undefined : s;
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
 * Целое поле после успешной валидации. Бросает, если инвариант нарушен:
 * `validate` уже гарантировал целое, поэтому исключение сигнализирует о расхождении
 * между правилами валидации и разбором, а не о вводе пользователя.
 */
function requireInteger(field: string, value: unknown): number {
  const n = toInteger(value);
  if (n === null) {
    throw new Error(`AccountService: поле «${field}» прошло валидацию, но не является целым`);
  }
  return n;
}

/** Тип счёта: `out` только при явном `out`, иначе `in` (значение по умолчанию). [contracts §2] */
function toType(value: unknown): AccountType {
  return value === 'out' ? 'out' : 'in';
}

/**
 * Патч необязательного поля при правке: `undefined` — поле не передано (сохранить как есть),
 * пустая строка — очистить, значение — задать. Согласовано с `AccountRepository.update`.
 */
function patchOptional(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  return optionalText(value) ?? '';
}

/** Строит доменный ввод создания из «сырой» формы (после валидации). */
function toAccountInput(input: unknown): AccountInput {
  const src = asRecord(input);
  const account: AccountInput = {
    type: toType(src.type),
    title: optionalText(src.title) ?? '',
    amountMinor: requireInteger('amountMinor', src.amountMinor),
    planDay: requireInteger('planDay', src.planDay),
    dueDay: requireInteger('dueDay', src.dueDay),
  };
  const link = optionalText(src.link);
  if (link !== undefined) account.link = link;
  const description = optionalText(src.description);
  if (description !== undefined) account.description = description;
  return account;
}

/** Строит патч правки из «сырой» формы (после валидации). */
function toAccountPatch(input: unknown): Partial<Account> {
  const src = asRecord(input);
  const patch: Partial<Account> = {
    type: toType(src.type),
    title: optionalText(src.title) ?? '',
    amountMinor: requireInteger('amountMinor', src.amountMinor),
    planDay: requireInteger('planDay', src.planDay),
    dueDay: requireInteger('dueDay', src.dueDay),
  };
  const link = patchOptional(src.link);
  if (link !== undefined) patch.link = link;
  const description = patchOptional(src.description);
  if (description !== undefined) patch.description = description;
  return patch;
}

/** Прикладной сервис счетов поверх `AccountRepository`. */
export class AccountServiceImpl implements AccountService {
  private readonly accounts: AccountRepository;

  constructor(accounts: AccountRepository) {
    this.accounts = accounts;
  }

  async create(input: unknown): Promise<AccountResult> {
    const errors = validate(input);
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const account = await this.accounts.create(toAccountInput(input));
    return { ok: true, account };
  }

  async update(id: string, input: unknown): Promise<AccountResult> {
    const errors = validate(input);
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    const account = await this.accounts.update(id, toAccountPatch(input));
    return { ok: true, account };
  }

  async remove(id: string): Promise<void> {
    // Транзакция и каскад подтверждений — в репозитории; повторный вызов идемпотентен.
    await this.accounts.delete(id);
  }
}
