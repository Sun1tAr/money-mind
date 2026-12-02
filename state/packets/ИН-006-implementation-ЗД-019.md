# Task Packet: ИН-006 / implementation / ЗД-019

## Цель
Реализовать ЗД-019 «Данные схемы v3: уникальность имён категорий (кириллица) и миграция v2→v3» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-019, РШ-009, ТР/КП-024, ИН-006
- `docs/arch/ИН-006/data-model.md` — §2–§4, §6 (delta v2→v3, D6/D7/D8)
- `docs/arch/ИН-006/architecture.md` — инварианты, миграция
- `docs/arch/ИН-006/H4b.md` — F-01, F-07
- `src/data/schema.ts`
- `src/data/migrations.ts`
- `tests/` — существующая структура (data-тесты как образец)

## Контракт (из узла ЗД-019)
- input: схема v2 (CATEGORY без уникального ключа, `schema_version=2`).
- output: `schema_version=3`; нормализованный ключ `CATEGORY.name_key` (trim + Unicode-lowercase) + `UNIQUE`-индекс `ux_category_key`; миграция v2→v3 идемпотентна и транзакционна: дедупликация дублей имён (числовой суффикс, данные и ссылки сохраняются), backfill `name_key`, создание индекса, `schema_version=3`; при ошибке — сохранение `schema_version=2` (F-07).
- test_refs: КП-024.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (3) + ИК; вне бюджета — `BLOCKED` с вопросом.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml` (parent ЗД-019, `commit`, `test_refs`); коммит `b4e(ИН-006/impl): ЗД-019 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/data/schema.ts`, `src/data/migrations.ts`, `tests/data/migration-v3.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-019).

## Критерий приёмки шага
- Тесты зелёные (включая миграцию с дублями имён «Дом»/«дом»); КП-024 покрыт; контракт не изменён; существующие тесты не сломаны.
