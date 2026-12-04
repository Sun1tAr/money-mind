## Выполнено
- `src/data/schema.ts` — схема v4: singleton `NOTIFICATION_SETTINGS` (CHECK id=1, форматы, режимы), `INSERT OR IGNORE` дефолт 12:00/two_dates/0.
- `src/data/migrations.ts` — миграция v3→v4 в единой транзакции.
- `src/data/notification-settings-repository.ts` — `get()`/`upsert()` singleton.
- 14 тестов (КП-006/007/015). Узел `ИК-049` под `ЗД-002`. Коммиты `b5b0529` (impl), `6dd4036` (ИК-049).

## Решения
- Дефолтная строка — декларативно (`INSERT OR IGNORE`); репозиторий тонкий, валидация `HH:MM`/T-34 — за `NotificationSettingsService` (ЗД-006).

## Проверки
- `typecheck`/`lint` ok; `npm test` 288/288; миграция проверена на v3-seed и на откате.

## Отклонение от write-scope (принято с фиксацией)
- Для зелёных тестов обновлены 4 существующих теста (bump версии схемы): `tests/data/schema-diff.test.ts`, `migration-v3.test.ts`, `repositories.test.ts`, `tests/device/sqlite-driver.test.ts`. Прецедент — коммит `7d21602` (ИН-006/ЗД-019). Итого 9 файлов вместо ≤8. Пробел декомпозиции: эти тесты не были в `write_files` при bump схемы.

## Осталось
- `gen-views` после ИК — за менеджером. Расширение `schema-diff.test.ts` дефолтной строкой — опционально.

## Ограничения
- Секреты не читались; новых зависимостей нет; контракты/UI/архитектура не менялись.

## Для следующего шага
- ЗД-006 опирается на `SqliteNotificationSettingsRepository`; сервис обязан отклонять T-34 до записи.

Изменённые файлы (заявленные):
- `projects/money-mind/docs/tree.yaml` (ИК-049)
- `projects/money-mind/src/data/{schema.ts,migrations.ts,notification-settings-repository.ts}`
- `projects/money-mind/tests/data/{migration-v4.test.ts,notification-settings-repository.test.ts,schema-diff.test.ts,migration-v3.test.ts,repositories.test.ts}`
- `projects/money-mind/tests/device/sqlite-driver.test.ts`
