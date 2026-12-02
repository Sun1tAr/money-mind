# Task Packet: ИН-006 / decomposition / ревизия (ЗД-019 write_files)

## Цель
Устранить пробел декомпозиции, выявленный на реализации ЗД-019: зеркальные тесты, ломающиеся от смены схемы v2→v3, не закреплены ни за одной ЗД.

## Находка (от implementer ЗД-019)
Смена `schema_version` v2→v3 неизбежно ломает 5 тестов в 3 файлах, не входящих в `write_files` ЗД-019:
- `tests/data/schema-diff.test.ts` — ожидает `SCHEMA_VERSION===2`, версии `[1,2]`, состав колонок `CATEGORY` без `name_key`. **Не входит ни в одну ЗД ИН-006.**
- `tests/device/sqlite-driver.test.ts` — версии `[1,2]`. **Не входит ни в одну ЗД ИН-006.**
- `tests/data/repositories.test.ts` — версии `[1,2]`. Уже в `write_files` **ЗД-023** (pg-2) — закрывается там.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-019…030 ИН-006
- `tests/data/schema-diff.test.ts`, `tests/device/sqlite-driver.test.ts` (только для понимания, что именно зеркалит схему)

## Выход
- Обновлённый `docs/tree.yaml`: `write_files` ЗД-019 дополнен `tests/data/schema-diff.test.ts` и `tests/device/sqlite-driver.test.ts` (обновление зеркальных проверок до v3 — часть ЗД-019). При необходимости — уточняющий `test_refs`/комментарий. `tests/data/repositories.test.ts` остаётся у ЗД-023.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml` (только `write_files`/связанные поля ЗД-019; иные узлы не менять)

## Критерий приёмки шага
- Оба зеркальных теста закреплены за ЗД-019; пересечений `write_files` внутри `parallel_group` не возникло; DAG не изменён.
