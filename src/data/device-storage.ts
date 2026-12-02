/**
 * Композиция локального хранилища устройства — ЗД-008 (v1), ЗД-002 ИН-004 (v2).
 *
 * Собирает рабочий стек хранилища на устройстве: драйвер SQLite (плагин Capacitor)
 * → миграции схемы → репозитории контрактов §4 (счета, подтверждения, категории).
 * Используется композицией приложения (`src/ui/app.js`) при нативном запуске; в
 * браузере/тестах подставляется in-memory хранилище (`createMemoryRepositories`) или
 * тестовый драйвер `node:sqlite`.
 *
 * Источник: docs/arch/ИН-001/api/contracts.md §4, §6; docs/arch/ИН-004/api/contracts.md §1, §2;
 *           runtime.md §6; docs/tree.yaml (ЗД-008, ЗД-002).
 */
import type { AccountRepository } from './account-repository.ts';
import { SqliteAccountRepository } from './account-repository.ts';
import type { CategoryRepository } from './category-repository.ts';
import { SqliteCategoryRepository } from './category-repository.ts';
import type { ConfirmationRepository } from './confirmation-repository.ts';
import { SqliteConfirmationRepository } from './confirmation-repository.ts';
import type { Db } from './db.ts';
import { migrate } from './migrations.ts';
import { SCHEMA_VERSION } from './schema.ts';
import type { DeviceDbOptions, SqliteModuleLoader } from './sqlite-device-driver.ts';
import { createDeviceDb } from './sqlite-device-driver.ts';

/** Имя файла локальной БД по умолчанию (app-private storage). [runtime §6] */
export const DEVICE_DATABASE = 'moneymind';

/** Готовое хранилище устройства: репозитории §4 и закрытие соединения. */
export interface DeviceStorage {
  accounts: AccountRepository;
  confirmations: ConfirmationRepository;
  categories: CategoryRepository;
  /** Закрывает соединение с локальной БД. */
  close(): Promise<void>;
}

/** Параметры композиции хранилища устройства. */
export interface DeviceStorageOptions {
  /** Имя файла БД; по умолчанию — `DEVICE_DATABASE`. */
  database?: string;
  /** Версия соединения плагина; по умолчанию — текущая версия схемы. */
  version?: number;
}

/**
 * Поднимает хранилище устройства: открывает БД, приводит схему к текущей версии и
 * возвращает репозитории контракта §4. Идемпотентна: повторный вызов на том же файле
 * БД не теряет данные (`migrate` применяет только недостающие миграции).
 *
 * `loadModule` — точка подмены для тестов (по умолчанию — динамический импорт плагина).
 */
export async function createDeviceStorage(
  options: DeviceStorageOptions = {},
  loadModule?: SqliteModuleLoader,
): Promise<DeviceStorage> {
  const dbOptions: DeviceDbOptions = {
    database: options.database ?? DEVICE_DATABASE,
    version: options.version ?? SCHEMA_VERSION,
  };
  const db: Db = await createDeviceDb(dbOptions, loadModule);
  await migrate(db);
  return {
    accounts: new SqliteAccountRepository(db),
    confirmations: new SqliteConfirmationRepository(db),
    categories: new SqliteCategoryRepository(db),
    close: () => db.close(),
  };
}
