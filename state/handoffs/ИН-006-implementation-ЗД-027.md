# Handoff: ИН-006 / implementation / ЗД-027

STATUS: READY_FOR_REVIEW  COMMIT: bb8d4d1 (impl), e246fc8 (ИК-038)

## Выполнено
- `tests/ui/account-form.e2e.spec.ts` (+4): КП-020 (список из `listInstalledApps`, выбор обновляет поле; пустое состояние + «Повторить»; «Отмена») и КП-021 (выбор сохраняется и предзаполняется при переоткрытии S3). Мок `PaymentOpener` на границе порта (F-02).
- `src/ui/screens/pick-sheet.js` (новый): лист PICK (`b4-modal mm-sheet`), список (иконка+имя+отметка), пустое состояние, a11y, закрытие.
- `src/ui/screens/account-form.js`: поле «Приложение» (`mm-app-display`, «Не выбрано» + «Выбрать»), скрытый `paymentValueApp`; `collect()` берёт `paymentValue` для app; резолв имени при переоткрытии S3.
- `src/ui/styles/form.css`: `.mm-app-display`, `.mm-sheet`, `.mm-applist*` (токены ДС).
- `docs/tree.yaml`: `ИК-038` (parent ЗД-027, test_refs КП-020/021).

## Решения
- id приложения в скрытом `paymentValueApp` → `AccountService` (ЗД-025); имя резолвится через `listInstalledApps`, при недоступности остаётся id.
- Текст пустого поля — «Не выбрано»; контекст-ключ `ctx.paymentOpener`.

## Проверки
- `npm run test:e2e` 78/78; `npm test` 250/250; build/lint/typecheck ok.

## Осталось
- Интеграция `ctx.paymentOpener`, CSS, маршрут PICK — ЗД-029.
- Внешние intent — ручная проверка на устройстве.

## Ограничения
- `app.js`/`index.html`/чужие узлы не тронуты; секреты не читались.

## Для следующего шага
- Reviewer: diff `bb8d4d1`/`e246fc8`, КП-020/021.
