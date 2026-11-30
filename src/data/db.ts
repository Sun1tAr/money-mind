/**
 * Контракт драйвера локального хранилища (`Db`) — ЗД-002.
 *
 * Абстракция между репозиториями и конкретным движком SQLite:
 * - устройство — плагин SQLite (ЗД-008, `src/data/sqlite-device-driver.ts`);
 * - тесты — драйвер поверх встроенного `node:sqlite` (in-memory, реальный движок).
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4; data-model.md §8 (версионирование схемы).
 * Методы асинхронные: интерфейс совместим с асинхронным плагином устройства.
 */

/** Значения, допустимые к подстановке в параметры запроса. */
export type SqlValue = string | number | bigint | null;

/** Результат изменяющего запроса. */
export interface RunResult {
  /** Число затронутых строк. */
  changes: number;
  /** `rowid` последней вставки (если применимо). */
  lastInsertRowid: number | bigint;
}

/** Минимальный набор операций хранилища, достаточный репозиториям. */
export interface Db {
  /** Выполняет SQL без параметров: DDL, PRAGMA, несколько инструкций через `;`. */
  exec(sql: string): Promise<void>;
  /** Выполняет один изменяющий запрос с параметрами. */
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  /** Читает строки в виде объектов. */
  all<T = Record<string, SqlValue>>(
    sql: string,
    params?: readonly SqlValue[],
  ): Promise<T[]>;
  /**
   * Выполняет `fn` атомарно: при исключении изменения откатываются.
   * Поддерживает вложенные вызовы (через savepoint на уровне драйвера).
   */
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  /** Закрывает соединение. */
  close(): Promise<void>;
}
