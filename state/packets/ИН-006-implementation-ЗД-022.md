# Task Packet: ИН-006 / implementation / ЗД-022

## Цель
Реализовать ЗД-022 «PaymentOpener — диспетчер способа оплаты по типу» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-022, РШ-001, ТР/КП-016…019, КП-022, КП-023
- `docs/arch/ИН-006/contracts.md` — §3
- `docs/arch/ИН-006/H4b.md` — F-02, F-03
- `docs/arch/ИН-006/threat-model.md` — TM-N4 (allow-list http(s))
- `src/native/external-navigation.ts` — порт `ExternalNavigation` (ЗД-021)
- `src/domain/types.ts` — `OpenResult`, `AppInfo` (ЗД-020)
- `src/domain/validation.ts`

## Контракт (из узла ЗД-022)
- `PaymentOpener.open(method, value)`: `link` → `openUrl` абсолютный http(s); `app` → `launchApp` по идентификатору (явный intent); `bank` → `openBank` (неявный intent + chooser).
- `OpenResult`: `ok`, `not-configured` (способ не задан или пустое значение), `no-handler`.
- `listInstalledApps(): AppInfo[]` для листа PICK.
- Диспетчеризация строго по `payment_method` (КП-016); ветки `not-configured`/`no-handler` — unit-тестами с моком моста (F-02); внешние переходы — ручной проверкой.
- **F-03:** зафиксировать формат deep link/intent банка (action/URI) в рамках этой задачи.
- test_refs: КП-016…019, КП-022, КП-023.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (2) + ИК.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-022 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/services/payment-opener.ts`, `tests/services/payment-opener.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-022).

## Критерий приёмки шага
- Unit-тесты с моком моста зелёные; все ветки (`ok`/`not-configured`/`no-handler`) покрыты; формат deep link/intent банка зафиксирован (F-03); КП-016…019/022/023 покрыты; существующие тесты не сломаны (кроме ожидаемого `repositories.test.ts` — ЗД-023).
