# Task Packet: ИН-006 / decomposition / ревизия (ЗД-028)

## Цель
Привести узел ЗД-028 в `docs/tree.yaml` в соответствие с правкой G6 (ADR-006): режим «Банк» использует системный chooser ОС, HTML-лист `choose-sheet.js` удалён.

## Находка (от implementer G6-правки)
- `write_files` ЗД-028 содержит `src/ui/screens/choose-sheet.js` — файл удалён (`git rm`).
- `output_contract` ЗД-028 говорит «bank → CHOOSE» (HTML-лист), что устарело: теперь `bank → openBank` (системный chooser ОС, без HTML-листа).

## Входы (читать только это)
- `docs/tree.yaml` — узел ЗД-028 (и при необходимости ЗД-021/022 для согласованности формулировок)
- `docs/arch/ИН-006/adr/006-bank-transition-mechanism.md`

## Выход
- Обновлённый `docs/tree.yaml`: в `write_files` ЗД-028 удалить `src/ui/screens/choose-sheet.js`; `output_contract` ЗД-028 — «bank → системный chooser ОС (HTML-лист не используется)». Иные узлы/DAG не менять.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml` (только узел ЗД-028)

## Критерий приёмки шага
- Формулировки ЗД-028 согласованы с ADR-006; удалённый файл не фигурирует в `write_files`; DAG не изменён.
