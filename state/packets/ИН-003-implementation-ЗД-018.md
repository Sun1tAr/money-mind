# Task Packet: ИН-003 / implementation / ЗД-018

## Цель
ЗД-018 (заголовок верхней панели S1 = «Money Mind») — реализовать и покрыть КП-012. Выполняется после ЗД-013 (тот же `home.js`).

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-018, РШ-001, ТР-012, КП-012
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §5 (U-01), §11
- `projects/money-mind/src/ui/screens/home.js`, `tests/ui/home.e2e.spec.ts`
- `projects/money-mind/customer/approvals/ИН-003-H4a-r2.md` (замечание 3)

## Бюджет
- Файлов: 5, строк: 700, проходов: 1, планов: 1.

## Выход
- Заголовок верхней панели S1 = «Money Mind»; тесты по КП-012; узел ИК; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-012 покрыт; прежний «Счета <месяц>» не отображается; тесты/сборка зелёные; дневные заголовки (ЗД-013) не сломаны.
