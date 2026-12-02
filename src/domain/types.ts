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
 * Способ оплаты счёта — один из трёх режимов поля «Способ оплаты». [РШ-012; contracts §2]
 * - `link` — ссылка (реквизит `paymentValue` — абсолютный http(s) URL);
 * - `app` — приложение на устройстве (реквизит пуст);
 * - `bank` — данные карты или номера телефона для приложения банка.
 */
export type PaymentMethod = 'link' | 'app' | 'bank';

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
  /**
   * @deprecated Схема v2 (ИН-004): прежняя гиперссылка «где оплачивать» не читается и не
   * пишется приложением; заменена парой `paymentMethod`/`paymentValue`. Поле остаётся в типе
   * только для чтения строк v1. [РШ-014; contracts §2]
   */
  link?: string;
  /**
   * Идентификатор категории (`CATEGORY.id`) или `null`/`undefined` — «Без категории».
   * Не более одной категории на счёт (единственное поле, не связь многие-ко-многим). [РШ-008]
   */
  categoryId?: string | null;
  /** Выбранный способ оплаты или `null`; у доходов (`type='in'`) всегда `null`. [РШ-011..РШ-013] */
  paymentMethod?: PaymentMethod | null;
  /** Реквизит способа оплаты (URL / номер карты или телефона) или `null`. [РШ-012] */
  paymentValue?: string | null;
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
 * Категория счёта, которую ведёт пользователь. [РШ-009; data-model §3.1]
 * Уникальность имени — вне ИН-004 (F1, ИН-005); здесь имя только непустое и ≤ 40.
 */
export interface Category {
  /** UUID. */
  id: string;
  /** Название, 1..40 символов. */
  name: string;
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
  /**
   * Фактическая (введённая) сумма закрытия периода, копейки, целое ≥ 0. [РШ-007; ADR-001]
   * Для новых записей v2 обязательна; для строк v1 — `null`/`undefined` (читаются без факта).
   */
  actualAmountMinor?: number | null;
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
