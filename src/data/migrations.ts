/**
 * Аддитивные идемпотентные миграции схемы — ЗД-002.
 *
 * Источник: docs/arch/ИН-001/data-model.md §8.
 * Правила: миграции применяются только вперёд, повторный запуск ничего не меняет,
 * существующие данные не теряются (DDL использует `IF NOT EXISTS`).
 */
import type { Db } from './db.ts';
import { CREATE_SCHEMA_VERSION_TABLE, SCHEMA_V1, SCHEMA_VERSION } from './schema.ts';

/** Одна миграция: номер версии и список инструкций. */
export interface Migration {
  version: number;
  statements: readonly string[];
}

/** Реестр миграций в порядке возрастания версии. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, statements: SCHEMA_V1 },
];

/**
 * Приводит схему хранилища к текущей версии.
 *
 * Включает контроль внешних ключей, создаёт таблицу версий, применяет недостающие
 * миграции в транзакции и фиксирует их версии. Безопасна к повторному вызову.
 */
export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec(CREATE_SCHEMA_VERSION_TABLE);

  const applied = await db.all<{ version: number }>(
    'SELECT version FROM schema_version',
  );
  const current = applied.reduce((max, row) => Math.max(max, row.version), 0);

  const pending = [...MIGRATIONS]
    .filter((migration) => migration.version > current)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    await db.transaction(async () => {
      for (const statement of migration.statements) {
        await db.exec(statement);
      }
      await db.run(
        'INSERT INTO schema_version (version, applied_at) VALUES (?, ?)',
        [migration.version, Date.now()],
      );
    });
  }
}

export { SCHEMA_VERSION };
