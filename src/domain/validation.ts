/**
 * Правила валидации доменных вводов (ИН-001, ЗД-001; ИН-004, ЗД-003; ИН-006, ЗД-020).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §3; docs/arch/ИН-004/api/contracts.md §3;
 * docs/arch/ИН-006/contracts.md §2, §4; data-model.md (инварианты 5–7).
 * threat-model TM-I4/TM-N4.
 *
 * Свойства контракта:
 * - валидация общая для создания и правки счёта; собираются все ошибки сразу
 *   (порядок полей стабилен), значения формы не теряются;
 * - принимаются «сырые» значения формы: числовые поля допускают строку с числом;
 * - правила ИН-001 наследуются без изменения [ТР-014];
 * - пара `paymentMethod`/`paymentValue` проверяется согласованно (инвариант 6), схема
 *   ссылки ограничена allow-list `http(s)` (TM-N4);
 * - ИН-006/F-08: у режима `app` `paymentValue` — пусто (не выбрано) либо непрозрачный
 *   непустой идентификатор приложения (формат не проверяется);
 * - ИН-006/F-01: имя категории нормализуется (trim + Unicode-lowercase) для
 *   регистронезависимой уникальности, работающей и для кириллицы;
 * - у дохода (`type=in`) способ оплаты принудительно `null`: пара не проверяется и не
 *   применяется (инвариант 5, ТР-012, КП-013).
 *
 * Тексты сообщений соответствуют UI-спецификации §5 (T-55, T-56, T-57, D2, D3) и
 * contracts §3. Длины `title` и `name` (≤ 80 / ≤ 40) ограничены и в форме атрибутом
 * `maxlength`; `description` по contracts §3 не имеет поля-сообщения («—») и потому
 * ошибок не порождает.
 */
import type { AccountType, FieldError, PaymentMethod } from './types.ts';

const MSG_TITLE = 'Укажите наименование счёта';
const MSG_AMOUNT = 'Укажите сумму в рублях';
const MSG_LINK = 'Укажите корректную ссылку';
const MSG_DAY = 'Укажите число от 1 до 31';
const MSG_CATEGORY_NAME = 'Укажите название категории';
const MSG_PAYMENT_METHOD = 'Выберите способ оплаты';
const MSG_PAYMENT_VALUE = 'Укажите корректное значение способа оплаты';

/** Верхняя граница длины наименования счёта. [contracts §2, data-model §2] */
export const TITLE_MAX_LENGTH = 80;

/** Верхняя граница длины названия категории. [data-model §3.1] */
export const CATEGORY_NAME_MAX_LENGTH = 40;

/** Допустимые режимы способа оплаты. [РШ-012; contracts §3] */
const PAYMENT_METHODS: readonly PaymentMethod[] = ['link', 'app', 'bank'];

/** Приводит произвольный ввод к объекту-источнику полей; не-объект — как пустая форма. */
function asRecord(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
}

/** Возвращает обрезанную строку для текстового поля; для не-строк даёт пусто. */
function toTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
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

/** Проверяет абсолютный http(s)-URL. [contracts §3, TM-I4/TM-N4] */
function isHttpUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'http:' || url.protocol === 'https:';
}

/** Поле `link` допустимо, если оно пустое или является абсолютным http(s)-URL. */
function isAcceptableLink(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  return s === '' || isHttpUrl(s);
}

/** Тип счёта: `out` только при явном `out`, иначе `in` (значение по умолчанию). [contracts §2] */
function toType(value: unknown): AccountType {
  return value === 'out' ? 'out' : 'in';
}

/** Пусто ли значение поля: `undefined`/`null`/пустая строка после обрезки. */
function isBlank(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  return false;
}

/**
 * Режим способа оплаты из «сырого» значения: режим, `null` (пусто) или `undefined`
 * (значение недопустимо и должно дать ошибку поля).
 */
function toPaymentMethod(value: unknown): PaymentMethod | null | undefined {
  if (isBlank(value)) return null;
  if (typeof value !== 'string') return undefined;
  const s = value.trim();
  return (PAYMENT_METHODS as readonly string[]).includes(s) ? (s as PaymentMethod) : undefined;
}

/**
 * Валидирует сумму (целое ≥ 0, копейки): плановую (`amountMinor`) или фактическую
 * (`actualAmountMinor`). Позволяет задать имя поля для разных вводов. [КП-001; contracts §3]
 */
export function validateAmount(value: unknown, field = 'amountMinor'): FieldError[] {
  const n = toInteger(value);
  if (n === null || n < 0) return [{ field, message: MSG_AMOUNT }];
  return [];
}

/**
 * Нормализованный ключ имени категории: `trim` + Unicode-lowercase. [ИН-006/F-01; data-model §3.1]
 *
 * `String.prototype.toLowerCase()` сворачивает регистр и для кириллицы («Дом»/«дом»/«ДОМ» → «дом»),
 * в отличие от `COLLATE NOCASE` SQLite (только ASCII). Используется для регистронезависимой
 * уникальности имени категории (КП-024) и совпадает с ключом `CATEGORY.name_key` (схема v3).
 */
export function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Валидирует название категории: непустое, ≤ 40 и — если передан список существующих имён —
 * уникальное по нормализованному ключу без учёта регистра (кириллица). [ТР-005; КП-006;
 * ИН-006 contracts §4; КП-024]
 *
 * @param existingNames имена прочих категорий для проверки уникальности (при переименовании —
 *   без самой переименовываемой). Пустой список означает, что уникальность не проверяется.
 */
export function validateCategoryName(
  name: unknown,
  existingNames: Iterable<string> = [],
): FieldError[] {
  const value = toTrimmedString(name);
  if (value.length === 0 || value.length > CATEGORY_NAME_MAX_LENGTH) {
    return [{ field: 'name', message: MSG_CATEGORY_NAME }];
  }
  const key = normalizeCategoryName(value);
  for (const existing of existingNames) {
    if (normalizeCategoryName(existing) === key) {
      return [{ field: 'name', message: MSG_CATEGORY_NAME }];
    }
  }
  return [];
}

/**
 * Проверяет согласованную пару «способ оплаты» у расхода. [contracts §3; data-model инвариант 6]
 * - `link` — непустой абсолютный `http(s)` URL (allow-list схем, TM-N4);
 * - `bank` — непустая строка (номер карты или телефона);
 * - `app` — пусто (не выбрано) либо непустой непрозрачный идентификатор приложения (F-08);
 * - способ не задан (`null`) — значение также должно быть пустым;
 * - недопустимый режим — ошибка поля `paymentMethod` (UI задаёт режим радиогруппой).
 */
function validatePayment(src: Record<string, unknown>, errors: FieldError[]): void {
  const method = toPaymentMethod(src.paymentMethod);
  if (method === undefined) {
    errors.push({ field: 'paymentMethod', message: MSG_PAYMENT_METHOD });
    return;
  }

  const value = src.paymentValue;
  let ok: boolean;
  if (method === null) {
    ok = isBlank(value);
  } else if (method === 'link') {
    ok = typeof value === 'string' && value.trim() !== '' && isHttpUrl(value.trim());
  } else if (method === 'bank') {
    ok = typeof value === 'string' && value.trim() !== '';
  } else {
    // method === 'app': пусто (не выбрано) либо непустой непрозрачный идентификатор приложения
    ok = isBlank(value) || (typeof value === 'string' && value.trim() !== '');
  }

  if (!ok) {
    errors.push({ field: 'paymentValue', message: MSG_PAYMENT_VALUE });
  }
}

/**
 * Валидирует значения формы счёта и возвращает список ошибок полей.
 * Пустой массив означает, что ввод корректен. [contracts §3, §5]
 */
export function validate(input: unknown): FieldError[] {
  const src = asRecord(input);
  const errors: FieldError[] = [];

  // title — обязательное, непустое, <= 80 [T-55]
  const title = toTrimmedString(src.title);
  if (title.length === 0 || title.length > TITLE_MAX_LENGTH) {
    errors.push({ field: 'title', message: MSG_TITLE });
  }

  // amountMinor — целое, >= 0 (копейки) [T-56]
  errors.push(...validateAmount(src.amountMinor, 'amountMinor'));

  // link — необязательное (deprecated в v2): пусто ИЛИ абсолютный http(s); не блокирует прочие поля
  if (src.link != null && !isAcceptableLink(src.link)) {
    errors.push({ field: 'link', message: MSG_LINK });
  }

  // planDay / dueDay — целое 1..31 [T-57]
  for (const field of ['planDay', 'dueDay'] as const) {
    const day = toInteger(src[field]);
    if (day === null || day < 1 || day > 31) {
      errors.push({ field, message: MSG_DAY });
    }
  }

  // способ оплаты — только у расходов; у доходов (type=in) пара принудительно null [инвариант 5]
  if (toType(src.type) !== 'in') {
    validatePayment(src, errors);
  }

  return errors;
}
