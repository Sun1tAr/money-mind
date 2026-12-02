# Task Packet: ИН-006 / solution_architecture

## Цель
Спроектировать архитектуру ИН-006 (поток 2, гейт G4b) под подтверждённый UI: компоненты, интерфейсы, модель данных, ADR, STRIDE, runtime; завести решения РШ (`kind: arch`) с `ui_refs`. `H4b.md` не создавать — это решение Delivery Lead.

## Контекст
- ИН-006 «Способы оплаты: открытие по стрелке, выбор приложения и банка; управление категориями; e2e в CI», `active`. UI принят (H4a, G4a pass). Требования: БЦ-006…010, СЦ-006…010, ТР-015…027, КП-016…028.
- Направления: открытие способа оплаты по стрелке (ссылка→браузер, приложение→приложение, банк→выбор банковских приложений); выбор приложения (package visibility); управление категориями (переименование/удаление); deep link/intent в приложение банка; e2e-шаг в CI.
- Ответы заказчика: Q001 — доступные системе приложения; Q002 — системный выбор приложения банка (без своего справочника); Q003 — удаление категории: счета «Без категории», с подтверждением.
- Приложение — локальное (без сервера), Capacitor-обёртка, данные в локальном хранилище (ИН-001/ИН-004). Способы оплаты введены в ИН-004.

## Входы (читать только это)
- `docs/initiatives/ИН-006/ТЗ.md`
- `docs/initiatives/ИН-006/readers.md`
- `docs/tree.yaml` — узлы ИН-006 (БЦ/СЦ/ТР/КП)
- `docs/ui/ИН-006/UI-спецификация.md`
- `customer/decisions/ИН-006-Q-answers.md`
- `src/domain/types.ts`
- `src/data/schema.ts`
- `src/data/migrations.ts`
- `archive/ИН-004/docs/arch/adr/003-payment-method-field.md`
- `archive/ИН-004/docs/arch/data-model.md`

## Бюджет
- Файлов: 10, строк: 1500, проходов: 1, планов: 1. Вне бюджета — `BLOCKED` с вопросом.

## Выход
- `docs/arch/ИН-006/architecture.md`, `data-model.md`, `contracts.md`, `runtime.md`, `threat-model.md` (STRIDE), `adr/*.md`.
- РШ (`kind: arch`) с `ui_refs` в `docs/tree.yaml` (parent — соответствующие ТР ИН-006).
- Handoff по форме `lean-context` §3.

## Запись
- `docs/arch/ИН-006/**`, `docs/tree.yaml` (только узлы РШ `kind: arch` для ИН-006).

## Критерий приёмки шага (G4b)
- `docs/arch/ИН-006/` заполнен; есть ADR и STRIDE; у РШ заполнены `ui_refs`; при `risk: high` отмечена необходимость Security Champion. `H4b.md` пишет Delivery Lead, не эта роль.
