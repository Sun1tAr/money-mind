# Task Packet: ИН-003 / solution_architecture (дельта — РШ-019 под решение владельца)

## Цель
По решению владельца (`customer/decisions/ИН-003-zd017-ds-scope.md`, «только копия приложения») привести РШ-019 и архитектурные документы в соответствие: правка `.b4-toast-region` (bottom→top) вносится только в рантайм-копию приложения `src/ui/ds/components.css`; общий источник `Brand/Design/start/components.css` не изменяется.

## Входы (читать только это)
- `projects/money-mind/customer/decisions/ИН-003-zd017-ds-scope.md`
- `projects/money-mind/docs/tree.yaml` — РШ-019 (и ТР-011/КП-011 — читать)
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §2/§9/§11
- `projects/money-mind/docs/arch/ИН-003/adr/002-toast-position-design-system.md`

## Бюджет
- Файлов: 4, строк: 500, проходов: 1.

## Выход
- РШ-019: `choice`/`rationale`/`alternatives`/`evidence` — правка только рантайм-копии; общий источник не меняется.
- `architecture.md` (§2/§9/§11) и `adr/002`: формулировки согласованы с решением (источник не изменяется; F1/R3 закрыты решением).
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/tree.yaml` (РШ-019)
- `projects/money-mind/docs/arch/ИН-003/architecture.md`, `adr/002-toast-position-design-system.md`

## Критерий приёмки шага
- РШ-019 и архитектура не требуют правки общего источника ДС; согласованы с ТР-011/КП-011 и решением владельца.
