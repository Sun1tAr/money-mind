# Task Packet: ИН-006 / review (G6)

## Цель
Независимое ревью реализации ИН-006 против требований, критериев приёмки (КП-016…028) и UI-спецификации; вынести вердикт `approve` / `request_changes` по каждой ЗД. Найти дефекты, оценить контракты, безопасность и достаточность тестов.

## Контекст
- ИН-006, `active`, `risk: high`. Реализованы все 12 ЗД (ЗД-019…030); Handoff'ы — в `state/handoffs/ИН-006-implementation-ЗД-0*.md`.
- Диапазон реализации: `git diff 559291b..HEAD` (ветка `feature/in-006-sposoby-oplaty-kategorii`).
- Условия Delivery Lead (H4b): F-01…F-08 (см. `docs/arch/ИН-006/H4b.md`).

## Входы (читать только это)
- `docs/tree.yaml` — КП-016…028, ЗД-019…030, ИК-030…041, РШ-001…013
- `docs/arch/ИН-006/` — architecture.md, contracts.md, data-model.md, runtime.md, threat-model.md, adr/*
- `docs/ui/ИН-006/UI-спецификация.md`
- `state/handoffs/ИН-006-implementation-ЗД-019.md` … `-ЗД-030.md`
- diff `559291b..HEAD` (ветка feature/in-006-sposoby-oplaty-kategorii)
- `src/**`, `tests/**`, `android/**`, `.github/workflows/ci.yml`

## Бюджет
- Ревью: 1 независимый проход по diff, КП и Handoff.

## Выход
- `docs/reviews/ИН-006/<ЗД>.md` (или сводные по группам) с вердиктом `approve`/`request_changes`, найденными дефектами (id, severity, привязка к КП/ТР/ADR) и оценкой тестов.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага (G6)
- Все отчёты ревью содержат `approve` (без открытых `request_changes`); проверены КП-016…028, безопасность (threat-model), достаточность тестов.
