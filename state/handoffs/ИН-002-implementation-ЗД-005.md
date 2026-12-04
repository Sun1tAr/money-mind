## Выполнено
- `src/native/notification-gateway.ts` — порт `NotificationGateway` (checkPermission/requestPermission/ensureChannel/listPending/schedule/cancel/onAction/consumeLaunchAction); точный будильник `allowWhileIdle`, детерминированный `id` (FNV-1a из `key`), деградация при отказе разрешения; `targetAccountId` валидируется.
- `package.json` — `@capacitor/local-notifications ^6.1.3`; `package-lock.json` — синхронизация.
- `android/app/src/main/AndroidManifest.xml` — 4 разрешения.
- `tests/device/notification-gateway.test.ts` — 21 тест. Узел `ИК-052`. Коммиты `5bc673d`, `1bdf1a0`.
- `.github/workflows/ci.yml` не менялся (шаг `cap sync android` и guard уже есть).

## Решения
- Точность/деградация — по `adr/005`; `publicBody` — через `extra.publicBody`; урезанное представление на заблокированном экране требует минимальной нативной адаптации (`setPublicVersion`) — подтверждение на H6 (`adr/004`, F2).

## Проверки
- `node --test` 21/21; `npm test` 335/335; `typecheck`/`lint`/`build` ok; линовое покрытие 98.84%; `check-notifications-controls.sh` → «ИТОГ: … на месте».

## Отклонение от write-scope (принято)
- `package-lock.json` изменён как обязательное следствие добавления зависимости (иначе `npm ci` в CI падает).

## Осталось
- Реальная доставка/точность/локскрин — H6 (КП-016…018). Нативная адаптация `setPublicVersion` — H6.

## Ограничения
- Платформенный рантайм локально не воспроизводится.

## Для следующего шага
- ЗД-007 использует `createNotificationGateway()` (динамический импорт, `wrapBridge`) и в unit-тестах — фейковый gateway.

Изменённые файлы (заявленные):
- `projects/money-mind/src/native/notification-gateway.ts`
- `projects/money-mind/tests/device/notification-gateway.test.ts`
- `projects/money-mind/package.json`, `package-lock.json`
- `projects/money-mind/android/app/src/main/AndroidManifest.xml`
- `projects/money-mind/docs/tree.yaml` (ИК-052)
