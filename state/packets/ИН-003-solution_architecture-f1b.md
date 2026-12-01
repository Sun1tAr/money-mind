# Task Packet: ИН-003 / solution_architecture (правка 2 — ADR-002 + РШ для ТР-011)

## Цель
Закрыть остаток после F1:
1. Привести `docs/arch/ИН-003/adr/002-toast-position-design-system.md` в соответствие с `architecture.md §9` — правка позиции тостов **в периметре ИН-003** (ТР-011/КП-011), владелец задачи — G5.
2. Завести узел `РШ kind: arch` для ТР-011 в `docs/tree.yaml` (решение: правка `.b4-toast-region` bottom→top в общем источнике `Brand/Design/start/components.css`), чтобы `decomposition` мог вывести задачу. Заполнить `choice`, `rationale`, `alternatives`, `ui_refs`, `evidence`.

## Входы (читать только это)
- `projects/money-mind/docs/arch/ИН-003/adr/002-toast-position-design-system.md`
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §2/§9/§11
- `projects/money-mind/docs/arch/ИН-003/H4b.md` — F1/R3
- `projects/money-mind/docs/tree.yaml` — ТР-011/КП-011 и существующие РШ (только ИН-003)

## Бюджет
- Файлов: 4, строк: 500, проходов: 1.

## Выход
- Обновлённый `adr/002` (формулировка «в периметре ИН-003»).
- Новый узел `РШ kind: arch` для ТР-011 в `docs/tree.yaml`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/arch/ИН-003/adr/002-toast-position-design-system.md`
- `projects/money-mind/docs/tree.yaml` (РШ для ТР-011)

## Критерий приёмки шага
- ADR-002 непротиворечив с architecture.md §9; у ТР-011 есть РШ `kind: arch` с заполненными полями.
