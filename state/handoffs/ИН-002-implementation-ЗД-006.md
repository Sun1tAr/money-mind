## Выполнено
- `src/services/notification-settings-service.ts` — `get()` (дефолты без записи) и `save()` с валидацией `HH:MM` (ошибка T-34 без записи); единственный путь записи настроек.
- `tests/services/notification-settings-service.test.ts` — 9 интеграционных тестов (реальный SQLite). Узел `ИК-053`. Коммиты `6d8cb60`, `40008be`.

## Решения
- Тесты интеграционные (сервис → реальный репозиторий); валидируется только `remindTime`; текст T-34 дословно из UI §8.

## Проверки
- `npm test` 344/0; `typecheck`/`lint` чисто; покрытие файла 100%.

## Осталось
- `gen-views` — за менеджером. `npm run build`/e2e — вне задачи.

## Ограничения
- Контракт/UI/архитектура не менялись; секреты не читались.

## Для следующего шага
- Reviewer: diff `6d8cb60`, КП-006/007/015. ЗД-009 использует сервис и текст `TIME_FORMAT_ERROR`.

Изменённые файлы (заявленные):
- `projects/money-mind/src/services/notification-settings-service.ts`
- `projects/money-mind/tests/services/notification-settings-service.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-053)
