/**
 * DDL-схема локального хранилища — ЗД-002.
 *
 * Источник: docs/arch/ИН-001/data-model.md §1..§4, §6.
 *
 * Ограничения целостности на уровне движка:
 * - PK по `id` в обеих таблицах;
 * - `UNIQUE (account_id, period)` — одно подтверждение на счёт в месяц;
 * - `FOREIGN KEY (account_id) REFERENCES ACCOUNT (id) ON DELETE CASCADE`;
 * - индекс по `CONFIRMATION(account_id)`;
 * - CHECK по типу счёта, сумме и числам месяца (инварианты data-model §6).
 */

/** Текущая версия схемы хранилища. [data-model §4] */
export const SCHEMA_VERSION = 1;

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
