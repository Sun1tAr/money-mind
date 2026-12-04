# Task Packet: ИН-002 / decomposition

## Цель
Декомпозировать решения ИН-002 (РШ `kind: arch` РШ-009…016 и РШ `kind: ui`) в ациклический DAG задач (ЗД) с контрактами, `write_files`, `test_refs`, `parallel_group` и `depends_on`. Покрыть все КП. Учесть условия H4b (F1 — числовой горизонт планирования; F5 — зависимость `@capacitor/local-notifications`).

## Входы (читать только это)
- `docs/tree.yaml` — только узлы ИН-002 (БЦ/СЦ/ТР/КП/РШ arch+ui).
- `docs/arch/ИН-002/architecture.md`, `api/contracts.md`, `data-model.md`, `runtime.md`, `H4b.md` (§7 F1–F5).
- `docs/ui/ИН-002/UI-спецификация.md`.
- `docs/initiatives/ИН-002/ТЗ.md` — §3, §5.

Не читать остальной проект, накопитель, `run.json`.

## Бюджет
- Файлов: ≤ 8, строк: ≤ 1500, проходов исследования: 1, планов: 1.
- Вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- Узлы ЗД (`input_contract`, `output_contract`, `test_refs[]`, `write_files[]`, `parallel_group`, `depends_on[]`) под РШ ИН-002 в `docs/tree.yaml`.
- Обновлённые `docs/views/ИН-002/*` через `python3 scripts/gen-views.py projects/money-mind`.
- Handoff: DAG ацикличен, покрытие КП, `parallel_group`, независимость задач.

## Разрешённая запись
- `projects/money-mind/docs/tree.yaml` — только узлы ЗД ИН-002.
- `projects/money-mind/docs/views/ИН-002/*`.

## Критерий приёмки шага
- DAG ацикличен; все КП ИН-002 покрыты ЗД; у каждой ЗД есть `input_contract`, `output_contract`, `test_refs`, `write_files`, `parallel_group`.
- Параллельные группы не пересекаются по `write_files`; лимит параллельности 1–3.
