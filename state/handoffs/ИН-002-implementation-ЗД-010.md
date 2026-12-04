## Выполнено
- `src/ui/app.js` — композиция: `LocalNotificationSettingsService`, `LocalNotificationScheduler`, `createNotificationGateway`; стабильный фасад `scheduler`; `reschedule()` на старте/`visibilitychange`/Capacitor `resume`; `onAction` → S1 с подсветкой `targetAccountId` (валидация существования, TM-E1); холодный старт `consumeLaunchAction()`; маршрут `settings` (окно поверх S1, `back()`); `onSettingsChanged()` после сохранения; хранилище с `notificationSettings` (memory + device).
- `tests/ui/notifications-flow.e2e.spec.ts` — 6 e2e. Узел `ИК-057`. Коммиты `d69721e`, `50be247`.

## Решения
- Фасад `scheduler` (стабильные методы до готовности адаптера) — `home.js` не меняется. `settings` — обёртка (get/save + `onSettingsChanged`).

## Проверки
- `build`/`typecheck`/`lint` ok; unit 363/363; e2e 122/122 (включая ИН-004/006).

## Осталось / ограничения
- `gen-views` — за менеджером. Нативная доставка Android — H6.
- follow-up (не блокер): `src/data/device-storage.ts` не расширен репозиторием `notificationSettings` → `app.js` собирает устройство сам (две точки сборки). Рекомендуется отдельная ЗД.

## Для следующего шага
- Reviewer (G6): сводное ревью всех ЗД ИН-002.

Изменённые файлы (заявленные):
- `projects/money-mind/src/ui/app.js`
- `projects/money-mind/tests/ui/notifications-flow.e2e.spec.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-057)
