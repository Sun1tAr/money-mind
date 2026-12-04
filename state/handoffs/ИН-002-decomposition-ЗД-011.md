## Выполнено
- Добавлен узел `ЗД-011` (`parent: РШ-010`, `depends_on: [ЗД-010]`, `pg-7`): перенести `notificationSettings` в единую фабрику `createDeviceStorage` (единое соединение), вернуть `app.js` к одной фабрике, убрать дубль.
- `write_files: [src/data/device-storage.ts, src/ui/app.js, tests/device/sqlite-driver.test.ts]`; `test_refs: [КП-006, КП-007, КП-015]`.
- `gen-views.py` → OK, 97 узлов.

## Решения
- Родитель — РШ-010 (единое хранилище настроек); тест — существующий `tests/device/sqlite-driver.test.ts` (там уже тестируется `createDeviceStorage`).

## Проверки
- DAG ацикличен (ЗД-011 → ЗД-010); `pg-7` уникальна; непокрытых КП нет.

## Осталось
- G5 (перепроверка) и реализация ЗД-011 (`implementer`) → узел ИК-058 → повторные G6/H6.

## Ограничения
- Запись только в `docs/tree.yaml` (ЗД-011) и `docs/views/ИН-002/*`.

## Для следующего шага
- `implementer`: `src/data/device-storage.ts`, `src/ui/app.js`, `tests/device/sqlite-driver.test.ts`.

Изменённые файлы (заявленные):
- `projects/money-mind/docs/tree.yaml` (ЗД-011)
- `projects/money-mind/docs/views/ИН-002/*`, `archive/index.md`
