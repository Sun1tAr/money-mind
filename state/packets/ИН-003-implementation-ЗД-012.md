# Task Packet: ИН-003 / implementation / ЗД-012

## Цель
ЗД-012 (порядок в дне: доход выше расхода) — реализовать правило вторичной сортировки представления и покрыть КП-003.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-012, РШ-003, РШ-011, ТР-003/ТР-010, КП-003
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — раздел о списке/порядке S1
- `projects/money-mind/src/services/month-view-service.ts`, `tests/services/month-view-service.test.ts`
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §6

## Бюджет
- Файлов: 6, строк: 800, проходов: 1, планов: 1.

## Выход
- Код правила сортировки + тесты; узел ИК для ЗД-012; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-003 покрыт; порядок «доход выше расхода» в пределах дня; порядок дней по дате не нарушен; тесты/сборка зелёные.
