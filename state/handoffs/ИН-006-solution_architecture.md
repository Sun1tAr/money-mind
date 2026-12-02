# Handoff: ИН-006 / solution_architecture

STATUS: READY_FOR_G4B

## Выполнено
- `docs/arch/ИН-006/architecture.md` (C4 L1–L3, потоки, инварианты, трассировка ТР→РШ).
- `docs/arch/ИН-006/data-model.md` (delta v2→v3: D6/D7/D8, ER, миграция).
- `docs/arch/ИН-006/contracts.md` (`PaymentOpener`/`CategoryService`/нативный мост, permissions).
- `docs/arch/ИН-006/runtime.md` (шаг e2e в job quality, `<queries>`, миграция v3, PII-бэкап).
- `docs/arch/ИН-006/threat-model.md` (STRIDE, `risk: high`, контроли 1–5).
- `docs/arch/ИН-006/adr/001…005`.
- `docs/tree.yaml` — РШ `kind: arch` РШ-001…РШ-013 (parent ТР-015…027), у всех `ui_refs`.

## Решения
- РШ-001 единый `PaymentOpener`-диспетчер; РШ-002/003/004 link/app/bank; РШ-005/006 `PackageManager`+`<queries>`; РШ-007/008 deep link/intent банка (системный выбор); РШ-009/010/011 категории (`UNIQUE(name NOCASE)`, транзакция `category_id→NULL`+DELETE); РШ-012/013 e2e в CI.
- ADR-001…005 (диспетчер, системный выбор+package visibility, управление категориями, хранение реквизитов, e2e).

## Risk
- **`risk: high`** → **Security Champion обязателен** на H4b. Триггеры: ПДн впервые передаются во внешнее приложение (TM-N7); privacy-разрешение package visibility (TM-N8). `class: normal` не конфликтует.

## Проверки
- Mermaid; секреты не читались; трассировка ТР-015…027 → РШ-001…013 полная; сверка с `src/` и архивом ИН-004.
- `H4b.md` не создавался (решение Delivery Lead).

## Осталось
- `gen-views` (нет shell у агента) — выполняет сессия.
- H4b: Delivery Lead; при `risk: high` — подпись Security Champion.

## Ограничения
- Формат deep link/intent банка не стандартизован — допущение (`architecture.md §9`, `contracts.md §7`); деталь G5.
- Формат идентификатора приложения и сигнатуры — на G5.

## Для следующего шага
- Delivery Lead: `docs/arch/ИН-006/**`, РШ-001…013, `threat-model.md §5`.
