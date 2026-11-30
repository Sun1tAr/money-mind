# Task Packet: ИН-001 / decomposition

## Цель
Превратить решения (РШ) ИН-001 в ациклический DAG задач (ЗД) с контрактами, тестами,
`write_files`, `parallel_group` и `depends_on`; обеспечить покрытие всех КП.

## Входы (читать только это)
- `docs/tree.yaml` — РШ ui (`РШ-001`…`РШ-010`) и arch (`РШ-011`…`РШ-021`), ТР-001…ТР-011, КП-001…КП-015.
- `docs/ui/ИН-001/UI-спецификация.md` — принятый UI (экраны, состояния, компоненты).
- `docs/arch/ИН-001/architecture.md`, `api/contracts.md`, `data-model.md`, `runtime.md`.
- `docs/ci/pipeline.yaml` — если создан ролью `cicd` (иначе использовать `infra/compose.local.yaml`).

## Бюджет
- 1 проход, ≤12 файлов, ≤1800 строк. Вне бюджета — `BLOCKED`.

## Выход
- Узлы ЗД в `docs/tree.yaml` под РШ: `input_contract`, `output_contract`, `test_refs[]` (КП),
  `ui_refs[]`, `depends_on[]`, `write_files[]`, `parallel_group`.
- DAG ацикличен; каждое КП-001…КП-015 покрыто хотя бы одной ЗД.
- Представления `docs/views/ИН-001/Задачи.md`, `Трассировка.md` (через `gen-views.py`).
- Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/docs/tree.yaml` — только узлы ЗД.
- `projects/money-mind/docs/views/**` — через `python3 scripts/gen-views.py projects/money-mind`.

## Критерий приёмки шага
- Задача — один reviewable коммит (≤ ~400 строк).
- Параллельные ЗД: непересекающиеся `write_files`, без взаимных зависимостей, согласованные контракты; общие файлы/миграции — последовательные рёбра. Лимит: 1–2 по умолчанию, максимум 3.
- РШ и КП не изменяются; пробел в требованиях — `NEEDS_DECISION`, а не догадка.
