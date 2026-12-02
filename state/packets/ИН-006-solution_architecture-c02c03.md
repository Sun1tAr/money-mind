# Task Packet: ИН-006 / solution_architecture / правка C-02, C-03

## Цель
Закрыть замечания Delivery Lead после G6: C-02 (статус ADR) и C-03 (дрейф формулировок уникальности имени категории). Содержание архитектуры не менять.

## Находки (из `docs/arch/ИН-006/H4b.md`)
- **C-02:** `adr/006`, `adr/001`, `adr/002` в статусе `proposed` → выставить `accepted` (заказчик принял ADR-006 на H4b-r2).
- **C-03:** текстовый дрейф: реализация и `data-model` используют `CATEGORY.name_key` + `ux_category_key`, а `architecture.md §6.4/§7/§8`, `contracts.md §1`, `threat-model.md` (T1), `runtime.md §6` ещё пишут `UNIQUE(name NOCASE)` / `ux_category_name`. Привести к `name_key` + `ux_category_key`.

## Входы (читать только это)
- `docs/arch/ИН-006/adr/001-payment-open-dispatch.md`, `adr/002-system-app-selection.md`, `adr/006-bank-transition-mechanism.md`
- `docs/arch/ИН-006/architecture.md`, `contracts.md`, `threat-model.md`, `runtime.md`, `data-model.md`
- `docs/tree.yaml` — ТР-023, КП-024, РШ-009/010

## Бюджет
- Файлов: 8, строк: 800, проходов: 1.

## Выход
- Обновлённые ADR (статус `accepted`) и формулировки уникальности (`name_key` + `ux_category_key`) в architecture/contracts/threat-model/runtime.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/arch/ИН-006/**`

## Критерий приёмки шага
- ADR-001/002/006 — `accepted`; формулировки уникальности согласованы с `data-model`/реализацией (`name_key`+`ux_category_key`); механизм и решения не изменены.
