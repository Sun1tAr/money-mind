# Handoff: ИН-006 / implementation / ЗД-022

STATUS: READY_FOR_REVIEW  COMMIT: 7b23593 (impl), 106d44e (ИК-033)

## Выполнено
- `src/services/payment-opener.ts`: интерфейс `PaymentOpener` (`open`, `listInstalledApps`) + `LocalPaymentOpener` — диспетчер по `payment_method`.
- `tests/services/payment-opener.test.ts`: 16 unit-тестов с моком `ExternalNavigation` (F-02).
- `docs/tree.yaml`: `ИК-033` (parent ЗД-022, commit 7b23593).

## Решения
- **F-03** зафиксирован: action `android.intent.action.VIEW` + URI `bank://pay?requisite=<percent-encoded>`; неявный intent без `setPackage` + chooser (Q002); нет обработчика → `no-handler`. Согласовано с contracts §3/§7, architecture §6.3/§9.3, ADR-001.
- `not-configured` — способ не задан/недопустим или реквизит пуст. `ok`/`no-handler`/`denied` пробрасываются.
- Allow-list http(s) — единый источник нативный мост (DRY).
- Класс `LocalPaymentOpener` по конвенции проекта.

## Проверки
- 16/16; полный 219/220 (fail — `repositories.test.ts`, ЗД-023); tsc/eslint/build ok; покрытие `payment-opener.ts` 100%.

## Осталось
- Реальные внешние переходы — ручная проверка на устройстве (нет SDK).
- F-03: остаточный риск TM-N7 — за Security Champion; конкретная банковская схема — предмет новой ИН.

## Ограничения
- Запись только в разрешённые пути; чужие файлы/узлы не менялись.

## Для следующего шага
- Reviewer: diff `7b23593`, КП-016…019/022/023, формат банка (F-03).
