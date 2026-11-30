/**
 * Правила валидации полей счёта (ЗД-001).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §3; data-model.md §2, §6; threat-model TM-I4.
 *
 * Свойства контракта:
 * - валидация общая для создания и правки счёта;
 * - необязательные поля (`link`, `description`) не блокируют сохранение;
 * - собираются все ошибки сразу (порядок полей стабилен), значения формы не теряются;
 * - принимаются «сырые» значения формы: числовые поля допускают строку с числом.
 *
 * Тексты сообщений соответствуют UI-спецификации §5 (T-55, T-56, T-57) и contracts §3.
 * Длины `title` и `description` (≤ 80 / ≤ 300) ограничены в форме атрибутом `maxlength`;
 * `description` по contracts §3 не имеет поля-сообщения («—») и потому ошибок не порождает.
 */
import type { FieldError } from './types.ts';

const MSG_TITLE = 'Укажите наименование счёта';
const MSG_AMOUNT = 'Укажите сумму в рублях';
const MSG_LINK = 'Укажите корректную ссылку';
const MSG_DAY = 'Укажите число от 1 до 31';

/** Верхняя граница длины наименования. [contracts §2, data-model §2] */
export const TITLE_MAX_LENGTH = 80;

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

/** Проверяет абсолютный http(s)-URL. [contracts §3, TM-I4] */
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
  const amount = toInteger(src.amountMinor);
  if (amount === null || amount < 0) {
    errors.push({ field: 'amountMinor', message: MSG_AMOUNT });
  }

  // link — необязательное: пусто ИЛИ абсолютный http(s); ошибка не блокирует прочие поля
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

  return errors;
}
