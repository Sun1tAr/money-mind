# Handoff: ИН-006 / implementation / карточка — стрелка (ДФ-002/003)

STATUS: READY_FOR_REVIEW  COMMIT: 3847458 (root fix + tests), 0ba3027 (ИК-046)

## Причина (найдена)
`importBridge`/`createExternalNavigation` (async) возвращали **прокси Capacitor** напрямую. Прокси резолвит `then` в обёртку метода плагина → async-промис «усыновлял» прокси и **никогда не завершался** → вся цепочка стрелки (`openPayment` → `navigation.openUrl` → `createExternalNavigation`) висела: ни перехода, ни CHOOSE, ни тоста. Диагностика работала, т.к. шла через `Capacitor.Plugins.*` (мимо ассимиляции). Платформо-независимый дефект.

## Исправление
- `src/native/external-navigation.ts`: `wrapBridge(plugin)` → обычный объект с методами порта, **без `then`**; `importBridge()` = `wrapBridge(registerPlugin('ExternalNavigation'))`. Контракт порта не изменён.
- `src/ui/app.js`: упрощён (возврат к `createLazyNavigation(createExternalNavigation)`).
- Тесты: `tests/device/external-navigation.test.ts` (+3: адаптер без `then`; завершение `createExternalNavigation`; гвард обёртки) и `tests/ui/navigation.e2e.spec.ts` (нажатие стрелки на реальной композиции: «Ссылка»→тост, «Банк»→CHOOSE).
- `docs/tree.yaml`: ИК-046 (parent ЗД-021, commit 3847458).

## Проверки
- unit 268/268; e2e 100/100; lint/typecheck чисто; coverage 98.95%/94.17%.

## Осталось
- Подтверждение на устройстве (после сборки): стрелка → реальный плагин (браузер / CHOOSE / приложение).
- Промежуточные коммиты `bc4c393`/`bfc413e` переопределены `3847458`.
