# Handoff: ИН-006 / solution_architecture / правка C-02, C-03

STATUS: READY_FOR_G4B

## Выполнено
- C-02: `adr/001`, `adr/002`, `adr/006` — frontmatter `status: proposed` → `accepted`.
- C-03: формулировки уникальности приведены к `CATEGORY.name_key` + `ux_category_key` в `architecture.md` (§6.4/§6.6/§7/§8/§9), `contracts.md §1`, `threat-model.md §3`, `runtime.md §6`; дополнительно выровнены `data-model.md` и `adr/003` (несли тот же дрейф).

## Решения
- Целевой механизм — как в реализации (`name_key` + `ux_category_key`); `COLLATE NOCASE` — только как пояснение (не годится для кириллицы, F-01). Статусы ADR-003/004/005 не менялись (вне C-02).

## Проверки
- grep по `docs/arch/ИН-006/**`: `ux_category_name`=0, `UNIQUE(name`=0, `name NOCASE`=0. ADR001/002/006 — accepted.

## Осталось
- Остаточный дрейф вне arch/allowlist: `docs/tree.yaml` (РШ-009 rationale), `docs/views/ИН-006/Решения.md`, `docs/initiatives/ИН-006/ТЗ.md` (стр.45), `docs/ui/ИН-006/UI-спецификация.md` (стр.334) — вне C-03-scope/allowlist.
- ADR-003/004/005 остаются `proposed` (вне C-02).

## Ограничения
- Писал только `docs/arch/ИН-006/**`; механизм/решения не менялись.
