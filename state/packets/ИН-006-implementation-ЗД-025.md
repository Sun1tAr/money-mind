# Task Packet: ИН-006 / implementation / ЗД-025

## Цель
Реализовать ЗД-025 «AccountService — payment_value режима „Приложение"» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-025, РШ-006, ТР/КП-021
- `docs/arch/ИН-006/data-model.md` — §3.2
- `src/services/account-service.ts`
- `src/domain/validation.ts` (ЗД-020)
- `src/data/account-repository.ts`
- `tests/services/account-service.test.ts`

## Контракт (из узла ЗД-025)
- `AccountService.create/update` сохраняют `paymentValue` режима `app` = непрозрачный идентификатор (не пустой) или `null` (не выбрано).
- На смене режима `payment_method`/`payment_value` пересчитываются.
- Невалидный идентификатор → `errors` без записи.
- При `type=in` способ оплаты очищается (наследие ИН-004).
- test_refs: КП-021.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (2) + ИК.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-025 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/services/account-service.ts`, `tests/services/account-service.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-025).

## Критерий приёмки шага
- Тесты зелёные; КП-021 покрыт (сохранение идентификатора при create/update); существующие тесты не сломаны.
