# Task Packet: ИН-002 / decomposition / добавить ЗД-011

## Цель
Добавить задачу **ЗД-011** в дерево ИН-002: устранить **дублирование сборки хранилища устройства**. Перенести репозиторий `notificationSettings` в единую фабрику `createDeviceStorage` (`src/data/device-storage.ts`, единое соединение), вернуть `src/ui/app.js` (`openDeviceStorage`) к вызову **одной** фабрики, убрать дублирующую сборку; покрыть тестом.

## Входы (читать только это)
- `customer/approvals/ИН-002-H6.md` — требование заказчика (ЗД-011).
- `DTS-04-Issue-5.md` (корень студии) — описание проблемы и фикса.
- `docs/tree.yaml` — узлы ИН-002: ЗД-010 (ИК-057), ЗД-002 (ИК-049), связанные КП-006/007/015.
- `src/data/device-storage.ts`, `src/ui/app.js` — текущее дублирование.
- `docs/arch/ИН-002/api/contracts.md`, `data-model.md` — контракты хранилища.

## Бюджет
- Файлов: ≤ 4, строк: ≤ 400, 1 проход.

## Выход
- Узел `ЗД-011` в `docs/tree.yaml`: `input_contract`, `output_contract`, `write_files` (обязательно `src/data/device-storage.ts` и `src/ui/app.js`), `test_refs`, `parallel_group` (`pg-7`), `depends_on: [ЗД-010]`.
- Обновлённые `docs/views/ИН-002/*` через `python3 scripts/gen-views.py projects/money-mind`.
- Handoff.

## Разрешённая запись
- `projects/money-mind/docs/tree.yaml` — только узел `ЗД-011` ИН-002.
- `projects/money-mind/docs/views/ИН-002/*`.

## Критерий приёмки шага
- ЗД-011 описывает перенос `notificationSettings` в `createDeviceStorage` и удаление дубля в `app.js`; `write_files` включают оба файла; DAG ацикличен; КП трассируемы; чужие узлы не затронуты.
