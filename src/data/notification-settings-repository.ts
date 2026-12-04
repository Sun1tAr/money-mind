/**
 * Репозиторий настроек уведомлений (singleton) — ЗД-002 ИН-002.
 *
 * Источник: docs/arch/ИН-002/data-model.md §2..§4, §7; docs/arch/ИН-002/api/contracts.md §2.
 *
 * Таблица `NOTIFICATION_SETTINGS` хранит ровно одну строку (`id = 1`, схема v4). Репозиторий —
 * тонкий слой доступа: `get()` читает настройки (при отсутствии строки возвращает значения по
 * умолчанию без записи), `upsert()` создаёт или обновляет строку `id=1`. Валидация ввода
 * `HH:MM` (ошибка T-34) и бизнес-правила — в `NotificationSettingsService` (ЗД-006); здесь
 * инварианты держит схема (`CHECK (id = 1)`, формат времени, допустимые режимы, флаг суммы).
 * Строки преобразуются между `snake_case` (БД) и доменной моделью (`camelCase`).
 */
import type { Db } from './db.ts';
import type { NotificationSettings, ReminderMode } from '../domain/notification-types.ts';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../domain/notification-types.ts';

/** Контракт доступа к singleton-настройкам уведомлений (ТР-006, ТР-007, ТР-015). */
export interface NotificationSettingsRepository {
  /**
   * Текущие настройки. Если строки ещё нет, возвращает значения по умолчанию
   * (12:00, «Две даты», сумма выключена) без записи в БД. [data-model §4]
   */
  get(): Promise<NotificationSettings>;
  /**
   * Записывает настройки в единственную строку `id=1` (upsert), обновляя `updated_at`.
   * Невалидные значения отклоняются ограничениями схемы. [data-model §3, §4; ТР-006, ТР-007, ТР-015]
   */
  upsert(settings: NotificationSettings): Promise<void>;
}

/** Строка таблицы `NOTIFICATION_SETTINGS` (значения хранения). */
interface NotificationSettingsRow {
  remind_time: string;
  out_mode: ReminderMode;
  in_mode: ReminderMode;
  show_amount: number;
}

const SELECT_COLUMNS = 'remind_time, out_mode, in_mode, show_amount';

/** Преобразует строку БД в доменную модель `NotificationSettings`. */
function toSettings(row: NotificationSettingsRow): NotificationSettings {
  return {
    remindTime: row.remind_time,
    outMode: row.out_mode,
    inMode: row.in_mode,
    showAmount: row.show_amount !== 0,
  };
}

/** Настройки уведомлений в локальном SQLite-хранилище (singleton-строка `id=1`). */
export class SqliteNotificationSettingsRepository implements NotificationSettingsRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async get(): Promise<NotificationSettings> {
    const rows = await this.db.all<NotificationSettingsRow>(
      `SELECT ${SELECT_COLUMNS} FROM NOTIFICATION_SETTINGS WHERE id = 1`,
    );
    return rows.length > 0 ? toSettings(rows[0]) : { ...DEFAULT_NOTIFICATION_SETTINGS };
  }

  async upsert(settings: NotificationSettings): Promise<void> {
    await this.db.run(
      `INSERT INTO NOTIFICATION_SETTINGS
         (id, remind_time, out_mode, in_mode, show_amount, updated_at)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         remind_time = excluded.remind_time,
         out_mode    = excluded.out_mode,
         in_mode     = excluded.in_mode,
         show_amount = excluded.show_amount,
         updated_at  = excluded.updated_at`,
      [
        settings.remindTime,
        settings.outMode,
        settings.inMode,
        settings.showAmount ? 1 : 0,
        Date.now(),
      ],
    );
  }
}
