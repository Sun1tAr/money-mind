# Task Packet: ИН-003 / decomposition (дельта — ЗД-017 write_files)

## Цель
По решению владельца (`customer/decisions/ИН-003-zd017-ds-scope.md`): убрать из `ЗД-017` путь общего источника ДС `Brand/Design/start/components.css` (вне зоны implementer). `ЗД-017` правит только рантайм-копию `src/ui/ds/components.css` (+ тест).

## Входы (читать только это)
- `projects/money-mind/customer/decisions/ИН-003-zd017-ds-scope.md`
- `projects/money-mind/docs/tree.yaml` — узел ЗД-017 (и РШ-019, ТР-011/КП-011 — читать)

## Бюджет
- Файлов: 3, строк: 250, проходов: 1.

## Выход
- `ЗД-017`: `write_files` = `src/ui/ds/components.css`, `tests/**` (тест); удалён `Brand/**`; контракт/`test_refs` согласованы с решением.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/tree.yaml` (узел ЗД-017)

## Критерий приёмки шага
- ЗД-017 пишет только в зону implementer; views перегенерированы; DAG ацикличен.
