/**
 * `NotificationSettingsService` — прикладной сервис настроек уведомлений (singleton) — ЗД-006 ИН-002.
 *
 * Источник: docs/arch/ИН-002/api/contracts.md §2; docs/arch/ИН-002/data-model.md §2, §4;
 * ТЗ §3; docs/ui/ИН-002/UI-спецификация.md §8 (текст ошибки T-34).
 *
 * Контракт (§2):
 *   get()               -> Promise<NotificationSettings>
 *   save(input)         -> Promise<{ ok: true, settings } | { ok: false, errors }>
 *
 * Свойства:
 * - `get()` возвращает текущие настройки; при отсутствии строки — значения по умолчанию
 *   (12:00, «Две даты», сумма выключена) без записи [data-model §4];
 * - `save()` валидирует `remindTime` (`HH:MM`, 00:00…23:59) до любого сохранения; при ошибке
 *   возвращает полевую ошибку T-34 и не пишет вовсе — частичного сохранения нет [ТР-006];
 * - при валидном вводе выполняется upsert singleton-строки `id=1`; `updated_at` обновляет
 *   репозиторий (`NotificationSettingsRepository.upsert`) [data-model §3, §4];
 * - сервис — единственный путь записи `NOTIFICATION_SETTINGS` [contracts §2].
 */
import type { FieldError } from '../domain/types.ts';
import type { NotificationSettings } from '../domain/notification-types.ts';
import type { NotificationSettingsRepository } from '../data/notification-settings-repository.ts';

/** Текст полевой ошибки формата времени T-34. [UI-спецификация §8] */
export const TIME_FORMAT_ERROR = 'Укажите время в формате ЧЧ:ММ';

/** Имя поля, к которому относится ошибка T-34. */
const TIME_FIELD = 'remindTime';

/** `remindTime` в формате `HH:MM`, часы `00`…`23`, минуты `00`…`59`. [contracts §2] */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Результат `save()`: сохранённые настройки либо ошибки полей. [contracts §2] */
export type SaveSettingsResult =
  | { ok: true; settings: NotificationSettings }
  | { ok: false; errors: FieldError[] };

/** Контракт прикладного сервиса настроек уведомлений. [contracts §2] */
export interface NotificationSettingsService {
  /** Текущие настройки; при отсутствии строки — значения по умолчанию (без записи). */
  get(): Promise<NotificationSettings>;
  /** Валидирует и записывает настройки (upsert singleton); невалидный ввод не пишется. */
  save(input: NotificationSettings): Promise<SaveSettingsResult>;
}

/** Строгое время `HH:MM` в диапазоне `00:00`…`23:59` (не строка — тоже невалидно). */
function isValidTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_RE.test(value);
}

/** Прикладной сервис настроек поверх `NotificationSettingsRepository`. */
export class LocalNotificationSettingsService implements NotificationSettingsService {
  private readonly settings: NotificationSettingsRepository;

  constructor(settings: NotificationSettingsRepository) {
    this.settings = settings;
  }

  async get(): Promise<NotificationSettings> {
    return this.settings.get();
  }

  async save(input: NotificationSettings): Promise<SaveSettingsResult> {
    if (!isValidTime(input.remindTime)) {
      return { ok: false, errors: [{ field: TIME_FIELD, message: TIME_FORMAT_ERROR }] };
    }
    await this.settings.upsert(input);
    return { ok: true, settings: input };
  }
}
