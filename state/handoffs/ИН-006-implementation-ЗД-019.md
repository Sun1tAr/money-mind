# Handoff: ИН-006 / implementation / ЗД-019

STATUS: READY_FOR_REVIEW  COMMIT: 7d21602 (код+тесты), ab8649c (ИК-030)

## Выполнено
- `src/data/schema.ts`: `SCHEMA_VERSION=3`; `ALTER_CATEGORY_ADD_NAME_KEY`, `CREATE_CATEGORY_KEY_INDEX` (`ux_category_key`), `SCHEMA_V3`.
- `src/data/migrations.ts`: `Migration.apply`; миграция v3 (ALTER ADD `name_key` → дедупликация → backfill → `ux_category_key`) в транзакции.
- `tests/data/migration-v3.test.ts` (6): F-01 нормализация+индекс, дедупликация «Дом»/«дом»/«ДОМ», отказ дубликата, backfill trim, идемпотентность, с нуля, откат (F-07).
- `tests/data/schema-diff.test.ts`, `tests/device/sqlite-driver.test.ts`: обновлены до v3.
- `docs/tree.yaml`: `ИК-030` (parent ЗД-019, commit 7d21602, test_refs [КП-024]).

## Решения
- Дедупликация — числовой суффикс (по канону ЗД-019/data-model §6/F-07).
- Нормализация локально в `migrations.ts` (доменная — ЗД-020).
- Два коммита: код/тесты → ИК.

## Проверки
- `migration-v3.test.ts` 6/6; полный `tests/**` 181, 180 pass, 1 fail (`repositories.test.ts` — за ЗД-023, не трогал); `tsc --noEmit` ok; eslint ok.

## Покрытие
- КП-024 — на уровне данных; полный UI-сценарий — ЗД-023/024/026.

## Осталось
- `tests/data/repositories.test.ts` красный до ЗД-023.
- `gen-views` — сессия.

## Ограничения
- `docs/views/**`, `run.json`, packets не трогал.

## Для следующего шага
- Reviewer (G6): diff `7d21602`+`ab8649c`, КП-024.
