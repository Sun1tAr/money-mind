# Task Packet: ИН-006 / implementation / ЗД-020

## Цель
Реализовать ЗД-020 «Расширить типы и валидацию ИН-006» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-020, РШ-001, ТР/КП-021, КП-024, ИН-006
- `docs/arch/ИН-006/contracts.md` — §2, §4
- `docs/arch/ИН-006/data-model.md` — §3 (name_key)
- `docs/arch/ИН-006/H4b.md` — F-01, F-08
- `src/domain/types.ts`
- `src/domain/validation.ts`
- `tests/domain/` — существующая структура

## Контракт (из узла ЗД-020)
- Типы: `AppInfo {id, label, icon?}`, `OpenResult` (ok/not-configured/no-handler/denied), `CategoryView` (Category + accountCount).
- `Account.paymentValue` режима `app` — непрозрачная непустая строка (F-08); иначе `null`.
- Функция нормализации имени категории (trim + Unicode-lowercase) для уникальности по кириллице (F-01).
- Валидация: имя категории непустое ≤ 40 и уникально по нормализованному ключу; `paymentValue` для app — непустая непрозрачная; для bank — непустая; для link — только абсолютный http(s).
- test_refs: КП-021, КП-024.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (3) + ИК.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml` (parent ЗД-020, `commit`, `test_refs`); коммит(ы) `b4e(ИН-006/impl): ЗД-020 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/domain/types.ts`, `src/domain/validation.ts`, `tests/domain/validation.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-020).

## Критерий приёмки шага
- Тесты зелёные; КП-021 и КП-024 покрыты; контракт не изменён; существующие тесты не сломаны (кроме ожидаемо красного `tests/data/repositories.test.ts` — за ЗД-023).
