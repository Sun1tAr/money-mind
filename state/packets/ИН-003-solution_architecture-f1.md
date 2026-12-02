# Task Packet: ИН-003 / solution_architecture (правка — F1/§2-§9)

## Цель
Устранить противоречие в `docs/arch/ИН-003/architecture.md`: §2 включает правку позиции тостов в изменения ИН-003, а §9/§11 объявляют её вне периметра ИН-003. После дельты `requirements` (ТР-011/КП-011) правка — в периметре ИН-003. Привести формулировку §9 (и связанные) в соответствие.

## Входы (читать только это)
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §2, §9, §11
- `projects/money-mind/docs/arch/ИН-003/adr/002-toast-position-design-system.md`
- `projects/money-mind/docs/arch/ИН-003/H4b.md` — F1, R3
- `projects/money-mind/docs/tree.yaml` — ТР-011/КП-011 (только этот фрагмент)

## Бюджет
- Файлов: 4, строк: 400, проходов: 1.

## Выход
- `docs/arch/ИН-003/architecture.md`: согласованная формулировка — правка `.b4-toast-region` (bottom→top) в общий источник `Brand/Design/start/components.css` входит в периметр ИН-003 (покрыта ТР-011/КП-011), владелец задачи — на G5.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/arch/ИН-003/architecture.md`

## Критерий приёмки шага
- §2/§9/§11 непротиворечивы; правка тостов отнесена к периметру ИН-003; ссылка на ТР-011/КП-011.
