/**
 * Доменные типы ИН-001: счета и подтверждения.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §2, §5, §6; data-model.md §1, §2.
 * Модуль без внешних зависимостей: исполняется Node напрямую (type stripping),
 * типы стёрты во время выполнения.
 */

/** Тип счёта: входящий (`in`) или исходящий (`out`). По умолчанию `in`. [contracts §2] */
export type AccountType = 'in' | 'out';

/**
 * Шаблон счёта. Заводится один раз и повторяется ежемесячно в число `planDay`. [contracts §2]
 * Сумма — неотрицательное целое в копейках; знак «+»/«−» вычисляется из `type` при отображении.
 */
export interface Account {
  /** UUID, генерируется приложением. */
  id: string;
  type: AccountType;
  /** Наименование, 1..80 символов. */
  title: string;
  /** Сумма в копейках: целое, >= 0. */
  amountMinor: number;
  /** Необязательная гиперссылка: абсолютный http(s) URL. */
  link?: string;
  /** Необязательное описание, <= 300 символов. */
  description?: string;
  /** Планируемое число месяца, 1..31. */
  planDay: number;
  /** Крайнее число месяца, 1..31. */
  dueDay: number;
  /** Момент создания, epoch ms. */
  createdAt: number;
  /** Момент изменения, epoch ms. */
  updatedAt: number;
}

/**
 * Факт подтверждения счёта за период (месяц). Уникально по (`accountId`, `period`);
 * повторное подтверждение обновляет `confirmedAt` и не создаёт дубль. [contracts §4, ТР-003]
 */
export interface Confirmation {
  /** UUID. */
  id: string;
  /** Ссылка на `Account.id`; каскадное удаление вместе со счётом. */
  accountId: string;
  /** Период подтверждения, `YYYY-MM` (локальный месяц). */
  period: string;
  /** Момент подтверждения, epoch ms. */
  confirmedAt: number;
}

/** Вхождение счёта на период — производное значение, в хранилище не сохраняется. [contracts §2] */
export interface Occurrence {
  account: Account;
  period: string;
  /** Планируемая дата, `YYYY-MM-DD`; день нормализован к длине месяца. */
  planDate: string;
  /** Крайняя дата, `YYYY-MM-DD`; месяц +1, если `dueDay < planDay`. */
  dueDate: string;
  /** Признак подтверждения: есть `Confirmation(accountId, period)`. */
  done: boolean;
}

/** Ошибка одного поля формы: имя поля и текст сообщения под полем. [contracts §5] */
export interface FieldError {
  field: string;
  message: string;
}

/** Модель ошибок приложения. [contracts §6] */
export type AppError =
  | { kind: 'validation'; errors: FieldError[] }
  | { kind: 'storage'; cause: string };
