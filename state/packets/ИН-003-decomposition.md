# Task Packet: ИН-003 / decomposition

## Цель
Превратить решения ИН-003 (РШ) в ациклический DAG задач ЗД с контрактами, `write_files`, `test_refs`, `parallel_group`, `depends_on` — покрыть все КП ИН-003 (КП-001…КП-011).

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ИН-003: ТР-001…ТР-011, КП-001…КП-011, РШ-001…РШ-019 (только ИН-003)
- `projects/money-mind/docs/arch/ИН-003/architecture.md`, `runtime.md` — дельта поставки
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md`
- `projects/money-mind/docs/ui/ИН-003/prototype/` — перечень файлов (для ориентации write_files, но реализация — в `src/**`, не в docs/)
- `projects/money-mind/docs/arch/ИН-003/H4b.md` — F1/F4 (условия и допущения к G5)

## Бюджет
- Файлов: 8, строк: 1400, проходов: 1, планов: 1.

## Выход
- Узлы ЗД в `docs/tree.yaml`: `parent` на РШ, `input_contract`, `output_contract`, `test_refs[]`, `write_files[]`, `parallel_group`, `depends_on[]`.
- DAG ацикличен; все КП-001…КП-011 покрыты (`test_refs`); параллельные ЗД не пересекаются по `write_files`; лимит 1–2 (макс 3).
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/tree.yaml` (узлы ЗД ИН-003)

## Критерий приёмки шага
- DAG ацикличен; контракты и `write_files` заполнены; все КП покрыты; параллельные группы непротиворечивы; F1 (тосты/ДС) и F4 (допущения) учтены.
