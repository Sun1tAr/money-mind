# Task Packet: ИН-002 / implementation / ЗД-011

## Цель
Реализовать **ЗД-011** — устранить дублирование сборки хранилища устройства. Перенести репозиторий `notificationSettings` в единую фабрику `createDeviceStorage` (`src/data/device-storage.ts`, единое соединение), вернуть `src/ui/app.js` (`openDeviceStorage`) к вызову **одной** фабрики, убрать дублирующую сборку (`createDeviceDb + migrate + Sqlite*Repository` в `app.js`). Поведение сохранить. Покрыть тестом.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-011` (контракт), а также ЗД-002 (ИК-049), ЗД-010 (ИК-057), КП-006/007/015.
- `src/data/device-storage.ts` (существующая фабрика), `src/ui/app.js` (`openDeviceStorage`).
- `docs/arch/ИН-002/api/contracts.md` (§2/§4), `data-model.md` (§2).
- `tests/device/sqlite-driver.test.ts` (существующий харнесс).
- `DTS-04-Issue-5.md` (корень студии) — контекст.

## Бюджет
- Файлов: ≤ 5, строк: ≤ 700, 1 основной проход.

## Выход
- `src/data/device-storage.ts` — фабрика возвращает `notificationSettings` над единым соединением.
- `src/ui/app.js` — `openDeviceStorage()` вызывает единую фабрику; дублирующая сборка удалена.
- `tests/device/sqlite-driver.test.ts` — покрытие (настройки в единой фабрике).
- Узел `ИК-*` под `ЗД-011` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-011 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/data/device-storage.ts`, `projects/money-mind/src/ui/app.js`, `projects/money-mind/tests/device/sqlite-driver.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-011`.

## Критерий приёмки шага
- Тесты (unit + e2e)/`typecheck`/`lint`/`build` зелёные; сборка хранилища устройства — **единственная** (`createDeviceStorage`); `app.js` не содержит дублирующей сборки; поведение сохранено (КП-006/007/015); существующие e2e зелёные.
