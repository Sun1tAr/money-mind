/**
 * DDL-схема локального хранилища — ЗД-002 (v1), ЗД-001 ИН-004 (v2),
 * ЗД-019 ИН-006 (v3), ЗД-002 ИН-002 (v4).
 *
 * Источник: docs/arch/ИН-001/data-model.md §1..§4, §6;
 *           docs/arch/ИН-004/data-model.md §2..§4, §6 (схема v2);
 *           docs/arch/ИН-006/data-model.md §3.1, §6 (схема v3; F-01, F-07);
 *           docs/arch/ИН-002/data-model.md §2..§4, §7 (схема v4).
 *
 * Ограничения целостности на уровне движка:
 * - PK по `id` во всех таблицах;
 * - `UNIQUE (account_id, period)` — одно подтверждение на счёт в месяц;
 * - `FOREIGN KEY (account_id) REFERENCES ACCOUNT (id) ON DELETE CASCADE`;
 * - индекс по `CONFIRMATION(account_id)` и по `ACCOUNT(category_id)` (фильтр);
 * - CHECK по типу счёта, сумме и числам месяца (инварианты data-model §6).
 *
 * Схема v2 аддитивна к v1: добавляются таблица `CATEGORY` и nullable-поля
 * `ACCOUNT.category_id`/`payment_method`/`payment_value`, `CONFIRMATION.actual_amount_minor`;
 * поле `ACCOUNT.link` не удаляется (deprecated). [data-model §6; РШ-014, РШ-017]
 *
 * Схема v3 аддитивна к v2: у `CATEGORY` добавляется нормализованный ключ `name_key`
 * и уникальный индекс `ux_category_key` по нему — регистронезависимая уникальность
 * имени, работающая и для кириллицы (`COLLATE NOCASE` сворачивает только ASCII). [data-model §3.1; F-01]
 *
 * Схема v4 аддитивна к v3: создаётся singleton-таблица `NOTIFICATION_SETTINGS` (одна строка,
 * `CHECK (id = 1)`) и вставляется строка по умолчанию (12:00, «Две даты», сумма выключена).
 * Прежние таблицы и данные не затрагиваются. [data-model §2..§4, §7]
 */

/** Текущая версия схемы хранилища. [data-model §4] */
export const SCHEMA_VERSION = 4;

/** Таблица версий схемы (ведётся миграциями, `migrations.ts`). */
export const CREATE_SCHEMA_VERSION_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_version (
    version    INTEGER NOT NULL,
    applied_at INTEGER NOT NULL
  )`;

/** Шаблон счёта: повторяется ежемесячно в `plan_day`. */
export const CREATE_ACCOUNT_TABLE = `
  CREATE TABLE IF NOT EXISTS ACCOUNT (
    id           TEXT    PRIMARY KEY,
    type         TEXT    NOT NULL CHECK (type IN ('in', 'out')),
    title        TEXT    NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    link         TEXT,
    description  TEXT,
    plan_day     INTEGER NOT NULL CHECK (plan_day BETWEEN 1 AND 31),
    due_day      INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
  )`;

/** Факт подтверждения счёта за период; уникален по (`account_id`, `period`). */
export const CREATE_CONFIRMATION_TABLE = `
  CREATE TABLE IF NOT EXISTS CONFIRMATION (
    id           TEXT    PRIMARY KEY,
    account_id   TEXT    NOT NULL,
    period       TEXT    NOT NULL,
    confirmed_at INTEGER NOT NULL,
    UNIQUE (account_id, period),
    FOREIGN KEY (account_id) REFERENCES ACCOUNT (id) ON DELETE CASCADE
  )`;

/** Индекс для выборки подтверждений периода по счёту. [data-model §4] */
export const CREATE_CONFIRMATION_ACCOUNT_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_confirmation_account_id
    ON CONFIRMATION (account_id)`;

/** Инструкции первой версии схемы (кроме `schema_version`, создаётся миграциями). */
export const SCHEMA_V1: readonly string[] = [
  CREATE_ACCOUNT_TABLE,
  CREATE_CONFIRMATION_TABLE,
  CREATE_CONFIRMATION_ACCOUNT_INDEX,
];

// --- Схема v2 (ИН-004): категории, способ оплаты, фактическая сумма ---------

/**
 * Категория счёта; список ведёт пользователь. [data-model §3.1]
 * `UNIQUE(name)` — вне ИН-004 (F1, ИН-005), ограничение не создаётся.
 */
export const CREATE_CATEGORY_TABLE = `
  CREATE TABLE IF NOT EXISTS CATEGORY (
    id         TEXT    PRIMARY KEY,
    name       TEXT    NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`;

/** `ACCOUNT.category_id` — ровно одна категория на счёт, FK nullable. [data-model §3.2, РШ-008] */
export const ALTER_ACCOUNT_ADD_CATEGORY_ID =
  'ALTER TABLE ACCOUNT ADD COLUMN category_id TEXT';

/** `ACCOUNT.payment_method` — режим `link` | `app` | `bank` или `NULL`. [data-model §3.2, РШ-011] */
export const ALTER_ACCOUNT_ADD_PAYMENT_METHOD =
  "ALTER TABLE ACCOUNT ADD COLUMN payment_method TEXT " +
  "CHECK (payment_method IS NULL OR payment_method IN ('link', 'app', 'bank'))";

/** `ACCOUNT.payment_value` — реквизит способа оплаты или `NULL`. [data-model §3.2, РШ-011] */
export const ALTER_ACCOUNT_ADD_PAYMENT_VALUE =
  'ALTER TABLE ACCOUNT ADD COLUMN payment_value TEXT';

/**
 * `CONFIRMATION.actual_amount_minor` — фактическая сумма закрытия периода, nullable
 * (обязательна для новых записей v2; строки v1 — `NULL`). [data-model §3.3; ADR-001]
 */
export const ALTER_CONFIRMATION_ADD_ACTUAL_AMOUNT =
  'ALTER TABLE CONFIRMATION ADD COLUMN actual_amount_minor INTEGER ' +
  'CHECK (actual_amount_minor IS NULL OR actual_amount_minor >= 0)';

/** Индекс по `ACCOUNT(category_id)` для фильтра по категории. [data-model §4; РШ-010] */
export const CREATE_ACCOUNT_CATEGORY_INDEX = `
  CREATE INDEX IF NOT EXISTS idx_account_category_id
    ON ACCOUNT (category_id)`;

/**
 * Backfill: у исходящих счетов непустой `link` переносится в пару
 * `payment_method='link'` / `payment_value=link`; у входящих способ оплаты остаётся `NULL`.
 * Значения вне схемы `http(s)` переносятся как есть и не открываются приложением (F3; TM-N4 —
 * allow-list `http(s)` проверяется при вводе, ЗД-003). [data-model §6, M4]
 */
export const BACKFILL_PAYMENT_METHOD_FROM_LINK = `
  UPDATE ACCOUNT
     SET payment_method = 'link',
         payment_value  = link
   WHERE type = 'out'
     AND link IS NOT NULL
     AND link <> ''
     AND payment_method IS NULL`;

/** Инструкции второй версии схемы — аддитивные, применяются одной транзакцией. */
export const SCHEMA_V2: readonly string[] = [
  CREATE_CATEGORY_TABLE,
  ALTER_ACCOUNT_ADD_CATEGORY_ID,
  ALTER_ACCOUNT_ADD_PAYMENT_METHOD,
  ALTER_ACCOUNT_ADD_PAYMENT_VALUE,
  ALTER_CONFIRMATION_ADD_ACTUAL_AMOUNT,
  CREATE_ACCOUNT_CATEGORY_INDEX,
  BACKFILL_PAYMENT_METHOD_FROM_LINK,
];

// --- Схема v3 (ИН-006): регистронезависимая уникальность имени категории ------

/**
 * `CATEGORY.name_key` — нормализованный ключ имени (trim + Unicode-lowercase),
 * вычисляется приложением. По нему держится уникальность без учёта регистра,
 * работающая для кириллицы (`COLLATE NOCASE` в SQLite сворачивает только ASCII). [data-model §3.1; F-01]
 * Колонка `nullable`; backfill существующих строк выполняет миграция v3 (`migrations.ts`).
 */
export const ALTER_CATEGORY_ADD_NAME_KEY =
  'ALTER TABLE CATEGORY ADD COLUMN name_key TEXT';

/**
 * Уникальный индекс по нормализованному ключу имени категории. [data-model §3.1, §4; F-01]
 * Создаётся после дедупликации имён и backfill `name_key` (в той же транзакции миграции v3).
 */
export const CREATE_CATEGORY_KEY_INDEX = `
  CREATE UNIQUE INDEX IF NOT EXISTS ux_category_key
    ON CATEGORY (name_key)`;

/**
 * Инструкции третьей версии схемы (DDL). Данные-зависимые шаги (дедупликация имён,
 * backfill `name_key`, создание `ux_category_key`) выполняются в `migrations.ts`
 * после этой инструкции, в той же транзакции. [data-model §6]
 */
export const SCHEMA_V3: readonly string[] = [ALTER_CATEGORY_ADD_NAME_KEY];

// --- Схема v4 (ИН-002): singleton-настройки уведомлений ----------------------

/**
 * Единственная строка настроек уведомлений приложения. [data-model §2, §3]
 *
 * `id INTEGER PRIMARY KEY CHECK (id = 1)` — ровно одна строка на приложение.
 * `CHECK (remind_time GLOB '[0-2][0-9]:[0-5][0-9]')` — грубая проверка формата `HH:MM` на
 * уровне движка; точная валидация `00:00`…`23:59` — в `NotificationSettingsService` (ЗД-006).
 * Режимы и чек-бокс ограничены допустимыми значениями.
 */
export const CREATE_NOTIFICATION_SETTINGS_TABLE = `
  CREATE TABLE IF NOT EXISTS NOTIFICATION_SETTINGS (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    remind_time TEXT    NOT NULL CHECK (remind_time GLOB '[0-2][0-9]:[0-5][0-9]'),
    out_mode    TEXT    NOT NULL CHECK (out_mode IN ('off', 'two_dates', 'daily')),
    in_mode     TEXT    NOT NULL CHECK (in_mode IN ('off', 'two_dates', 'daily')),
    show_amount INTEGER NOT NULL CHECK (show_amount IN (0, 1)),
    updated_at  INTEGER NOT NULL
  )`;

/**
 * Строка по умолчанию `id=1` (12:00, «Две даты», сумма выключена). [data-model §2, §4]
 * `INSERT OR IGNORE` — идемпотентность: повторный запуск миграции не создаёт вторую строку.
 * `updated_at` — момент миграции, epoch ms (SQLite `strftime` в секундах × 1000).
 */
export const INSERT_DEFAULT_NOTIFICATION_SETTINGS = `
  INSERT OR IGNORE INTO NOTIFICATION_SETTINGS
    (id, remind_time, out_mode, in_mode, show_amount, updated_at)
  VALUES (1, '12:00', 'two_dates', 'two_dates', 0,
          CAST(strftime('%s', 'now') AS INTEGER) * 1000)`;

/** Инструкции четвёртой версии схемы — аддитивные, применяются одной транзакцией. */
export const SCHEMA_V4: readonly string[] = [
  CREATE_NOTIFICATION_SETTINGS_TABLE,
  INSERT_DEFAULT_NOTIFICATION_SETTINGS,
];
