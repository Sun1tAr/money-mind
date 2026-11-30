/**
 * Драйвер локального хранилища на устройстве (`Db`) — ЗД-008.
 *
 * Реализует контракт `Db` (`src/data/db.ts`, ЗД-002) поверх плагина
 * `@capacitor-community/sqlite` (Capacitor 6). Репозитории (`AccountRepository`,
 * `ConfirmationRepository`) и сервисы работают с этим драйвером так же, как с
 * тестовым `node:sqlite`-драйвером: контракт не меняется.
 *
 * Источник:
 * - docs/arch/ИН-001/adr/003-local-storage.md (SQLite на устройстве);
 * - docs/arch/ИН-001/runtime.md §2 (Capacitor 6.x), §6 (данные только на устройстве);
 * - docs/arch/ИН-001/api/contracts.md §4; docs/tree.yaml (ЗД-008).
 *
 * Особенности плагина, учтённые драйвером:
 * - `run` возвращает `{ changes: { changes, lastId } }`, `query` — `{ values: [] }`;
 * - методы `execute`/`run`/`executeSet` по умолчанию сами оборачиваются в транзакцию
 *   (`transaction = true`); при ручном управлении транзакцией флаг нужно снимать,
 *   иначе вложенный `commit`/`rollback` нарушит внешнюю транзакцию;
 * - вложенные транзакции плагином не поддерживаются — драйвер эмулирует их через
 *   `SAVEPOINT`/`RELEASE`/`ROLLBACK TO` (как тестовый драйвер ЗД-002).
 */
import type { Db, RunResult, SqlValue } from './db.ts';

/** Результат изменяющего запроса плагина: `run`/`execute` → `{ changes }`. */
export interface CapSQLiteChanges {
  changes?: {
    /** Число затронутых строк. */
    changes?: number;
    /** `rowid` последней вставки. */
    lastId?: number;
  };
}

/** Результат чтения плагина: `query` → `{ values }`. */
export interface DBSQLiteValues {
  values?: Record<string, SqlValue>[];
}

/**
 * Минимальное подмножество `SQLiteDBConnection` (`@capacitor-community/sqlite`),
 * необходимое драйверу. Структурно совместимо с реальным соединением плагина,
 * поэтому реализацию можно подставить в тестах без нативного слоя.
 */
export interface DeviceSqliteConnection {
  /** DDL/PRAGMA/несколько инструкций через `;`. `transaction` — авто-обёртка плагина. */
  execute(statements: string, transaction?: boolean): Promise<unknown>;
  /** Один изменяющий запрос с параметрами. */
  run(
    statement: string,
    values?: SqlValue[],
    transaction?: boolean,
  ): Promise<CapSQLiteChanges>;
  /** Один читающий запрос с параметрами. */
  query(statement: string, values?: SqlValue[]): Promise<DBSQLiteValues>;
  beginTransaction(): Promise<unknown>;
  commitTransaction(): Promise<unknown>;
  rollbackTransaction(): Promise<unknown>;
  close(): Promise<unknown>;
}

/** Параметры соединения с локальной БД на устройстве. */
export interface DeviceDbOptions {
  /** Имя БД (файл в app-private storage). */
  database: string;
  /** Версия схемы соединения плагина. По умолчанию 1. */
  version?: number;
}

/**
 * Драйвер устройства: транслирует контракт `Db` в вызовы `SQLiteDBConnection`.
 *
 * Асинхронный, как и контракт (`db.ts`): плагин устройства асинхронен.
 * Транзакции вложенные — через savepoint; при исключении изменения откатываются.
 */
export class SqliteDeviceDriver implements Db {
  private readonly connection: DeviceSqliteConnection;
  /** Текущая глубина вложенности транзакций (0 — транзакции нет). */
  private depth = 0;

  constructor(connection: DeviceSqliteConnection) {
    this.connection = connection;
  }

  async exec(sql: string): Promise<void> {
    // Внутри ручной транзакции снимаем авто-обёртку плагина (transaction = false).
    await this.connection.execute(sql, this.depth === 0);
  }

  async run(sql: string, params: readonly SqlValue[] = []): Promise<RunResult> {
    const result = await this.connection.run(sql, [...params], this.depth === 0);
    return {
      changes: Number(result?.changes?.changes ?? 0),
      lastInsertRowid: Number(result?.changes?.lastId ?? 0),
    };
  }

  async all<T = Record<string, SqlValue>>(
    sql: string,
    params: readonly SqlValue[] = [],
  ): Promise<T[]> {
    const result = await this.connection.query(sql, [...params]);
    return (result?.values ?? []) as T[];
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    const nested = this.depth > 0;
    const savepoint = `mm_sp_${this.depth}`;

    if (nested) {
      await this.connection.execute(`SAVEPOINT ${savepoint}`, false);
    } else {
      await this.connection.beginTransaction();
    }
    this.depth += 1;

    try {
      const result = await fn();
      this.depth -= 1;
      if (nested) {
        await this.connection.execute(`RELEASE ${savepoint}`, false);
      } else {
        await this.connection.commitTransaction();
      }
      return result;
    } catch (error) {
      this.depth -= 1;
      // Откат не должен маскировать исходную ошибку бизнес-операции.
      try {
        if (nested) {
          await this.connection.execute(`ROLLBACK TO ${savepoint}`, false);
          await this.connection.execute(`RELEASE ${savepoint}`, false);
        } else {
          await this.connection.rollbackTransaction();
        }
      } catch {
        /* ошибку отката подавляем; первична `error` */
      }
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.connection.close();
  }
}

/** Форма модуля `@capacitor-community/sqlite`, используемая фабрикой. */
export interface CapacitorSqliteModule {
  SQLiteConnection: new (sqlite: unknown) => {
    createConnection(
      database: string,
      encrypted: boolean,
      mode: string,
      version: number,
      readOnly: boolean,
    ): Promise<DeviceSqliteConnection & { open(): Promise<void> }>;
  };
  CapacitorSQLite: unknown;
}

/**
 * Загрузчик модуля плагина. Точка подмены для тестов: фабрику можно проверить
 * без нативного слоя, подставив модуль с `SQLiteConnection` поверх реального движка.
 */
export type SqliteModuleLoader = () => Promise<CapacitorSqliteModule>;

/** Загрузчик по умолчанию: динамический импорт пакета плагина. */
async function importSqliteModule(): Promise<CapacitorSqliteModule> {
  return (await import('@capacitor-community/sqlite')) as unknown as CapacitorSqliteModule;
}

/**
 * Создаёт и открывает драйвер локальной БД устройства на плагине Capacitor SQLite.
 *
 * Динамический импорт: модуль плагина подтягивается только при вызове на устройстве,
 * поэтому сам файл драйвера остаётся загружаемым в среде без нативного слоя. Для
 * проверки фабрики в тестах загрузчик можно подменить через `loadModule`.
 */
export async function createDeviceDb(
  options: DeviceDbOptions,
  loadModule: SqliteModuleLoader = importSqliteModule,
): Promise<Db> {
  const module = await loadModule();
  const sqlite = new module.SQLiteConnection(module.CapacitorSQLite);
  const connection = await sqlite.createConnection(
    options.database,
    false,
    'no-encryption',
    options.version ?? 1,
    false,
  );
  await connection.open();
  return new SqliteDeviceDriver(connection);
}
