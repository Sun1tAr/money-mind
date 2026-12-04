## Выполнено
- `createDeviceStorage` (`src/data/device-storage.ts`) расширена: возвращает `notificationSettings` над тем же соединением (единственная точка сборки).
- `src/ui/app.js`: `openDeviceStorage()` вызывает одну фабрику; дублирующая сборка (`createDeviceDb + migrate + SchemaVersion + Sqlite*Repository`) удалена.
- `tests/device/sqlite-driver.test.ts`: тест на `notificationSettings` в фабрике. Узел `ИК-058`. Коммиты `60343cc`, `540f7b6`.

## Решения
- `app.js` вызывает `createDeviceStorage()` без аргументов (дефолт `DEVICE_DATABASE`); контракты/данные не менялись; `createDeferredRepositories` без изменений.

## Проверки
- unit 364/0; typecheck/lint/build ok; e2e 122/122; покрытие overall 98.94 % (device-storage.ts 100 %).

## Осталось
- `gen-views` — за менеджером. Ревью ЗД-011 → повторный G6 → H6.

## Ограничения
- Нативный SQLite-плагин не запускался (проверено на `node:sqlite` за фейком). Секреты не читались.

## Для следующего шага
- Reviewer: diff `60343cc`/`540f7b6`, КП-006/007/015, `DTS-04-Issue-5.md`; проверить единственность точки сборки хранилища.

Изменённые файлы (заявленные):
- `projects/money-mind/src/data/device-storage.ts`, `src/ui/app.js`
- `projects/money-mind/tests/device/sqlite-driver.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-058)
