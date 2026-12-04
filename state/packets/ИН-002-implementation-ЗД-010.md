# Task Packet: ИН-002 / implementation / ЗД-010

## Цель
Реализовать **ЗД-010** — композиционный корень `src/ui/app.js`: сборка зависимостей (`NotificationSettingsService`, `NotificationScheduler`, `NotificationGateway`), `reschedule()` на старте/возврате, подписка `onAction` → открытие S1 и подсветка `targetAccountId` (с валидацией), холодный старт из `consumeLaunchAction`, регистрация маршрута `settings` (шестерёнка → S2) и `onSettingsChanged()`. Тесты e2e на поток уведомлений.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-010` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-010/016/018.
- `docs/arch/ИН-002/api/contracts.md` (§4–5), `docs/arch/ИН-002/architecture.md` (§композиция/потоки).
- `src/native/notification-gateway.ts` (ЗД-005, `createNotificationGateway`, `onAction`, `consumeLaunchAction`); `src/services/notification-scheduler.ts` (ЗД-007); `src/services/notification-settings-service.ts` (ЗД-006); `src/data/notification-settings-repository.ts` (ЗД-002).
- `src/ui/screens/home.js` (ЗД-008), `src/ui/screens/settings.js` (ЗД-009); текущий `src/ui/app.js`.

## Бюджет
- Файлов: ≤ 6, строк: ≤ 1000, 1 основной проход.

## Выход
- `src/ui/app.js` — композиция маршрутов/зависимостей/подписок.
- `tests/ui/notifications-flow.e2e.spec.ts`.
- Узел `ИК-*` под `ЗД-010` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-010 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/ui/app.js`, `projects/money-mind/tests/ui/notifications-flow.e2e.spec.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-010`.

## Критерий приёмки шага
- Тесты (unit + e2e)/`typecheck`/`lint`/`build` зелёные; КП-010/016/018 покрыты; `onAction`/холодный старт открывают S1 с подсветкой целевого счёта; маршрут `settings` работает; `reschedule()` на старте/возврате; существующие e2e (ИН-004/006) зелёные.
