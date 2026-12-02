# Handoff: ИН-006 / implementation / «О приложении»: версия сборки

STATUS: READY_FOR_REVIEW  COMMIT: 31fc92f (код+тесты+gradle), da54160 (ИК-044)

## Выполнено
- Кнопка «О приложении» (`home.js`, `[data-about]`) открывает диалог `dialog.mm-about` (`b4-modal`).
- Диалог: название + «Версия X (сборка Y)» из `App.getInfo()`; строка «Нативный мост: есть/нет» (по `ExternalNavigation` в `Capacitor.PluginHeaders`); fallback «версия недоступна (web)» без падения.
- `app.js`: `ctx.aboutBuild()` (try/catch вокруг `getInfo()`); точки инъекции `__MM_APP_INFO__`/`__MM_NATIVE_BRIDGE__`.
- `android/app/build.gradle`: `versionCode 1→2`, `versionName 0.5.0→0.5.1`.
- `docs/tree.yaml`: ИК-044 (parent ЗД-028).

## Решения
- Capacitor-зависимости остаются в `app.js`; `home.js` без них (через `ctx.aboutBuild`).
- Диалог динамический, удаляется по `close`; клик по фону/крестик/«Закрыть»/Esc.

## Проверки
- typecheck/lint/build ok; `npm test` 265; `npx playwright test tests/ui` 95 (2 новых).

## Осталось / ограничения
- Нет устройства: `App.getInfo()`/`PluginHeaders` проверены инъекцией, не на APK.
- `parent: ЗД-028` — допущение (отдельного ЗД нет).
- `gen-views` — сессия.
