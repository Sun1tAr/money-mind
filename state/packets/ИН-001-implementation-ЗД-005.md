# Task Packet: ИН-001 / implementation / ЗД-005

## Цель
Реализовать `ConfirmationService` (ЗД-005, РШ-013): идемпотентное подтверждение периода по TDD;
покрыть КП-004, КП-005.

## Контекст
Тулчейн как в ЗД-001/ЗД-002 (Node ≥ 22.18, `node:test`). Репозиторий подтверждений реализован
(ЗД-002). Последняя задача группы `pg-services`.

## Входы (читать только это)
- `docs/tree.yaml` — узлы `ЗД-005`, `ЗД-002`, `РШ-013`, `ТР-003`, `КП-004`, `КП-005`.
- `docs/arch/ИН-001/api/contracts.md` — §5 (`ConfirmationService.confirm`), §4 (`ConfirmationRepository`).
- `docs/arch/ИН-001/data-model.md` — §3 (CONFIRMATION), §6 (инварианты).
- `src/data/confirmation-repository.ts`, `src/domain/types.ts`.

## Бюджет
- 1 проход, ≤10 файлов, ≤1200 строк; вне бюджета — `BLOCKED`.

## Выход
- `src/services/confirmation-service.ts` — `confirm(accountId, period)` идемпотентен: upsert по
  `(accountId, period)`, повторный вызов обновляет `confirmedAt`, не создаёт дубль и не падает.
- `tests/services/confirmation-service.test.ts` — КП-004/005 (в т.ч. повторное нажатие; независимость периодов).
- Узел ИК (parent `ЗД-005`) в `docs/tree.yaml`.
- Коммит `b4e(ИН-001/impl): ЗД-005 …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/src/services/confirmation-service.ts`, `projects/money-mind/tests/services/confirmation-service.test.ts`
- `projects/money-mind/docs/tree.yaml` — только узел ИК под `ЗД-005`.
- Коммить **только свои файлы** (`git add` по явным путям).

## Критерий приёмки шага
- Тесты зелёные; КП-004/005 покрыты; идемпотентность доказана (повтор не создаёт дубль); контракт `§4/§5` соблюдён; КП/РШ не менялись.
