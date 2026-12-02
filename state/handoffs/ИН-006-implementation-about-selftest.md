# Handoff: ИН-006 / implementation / самопроверка моста в «О приложении»

STATUS: READY_FOR_REVIEW  COMMIT: 7b33212 (код), aea0bd7 (ИК-045)

## Выполнено
- В «О приложении» (S1) — блок «Диагностика» с самопроверкой моста на устройстве (без adb/Chrome).
- `app.js`: `createNativeDiagnostics()` — вызовы `Capacitor.Plugins.ExternalNavigation.*` напрямую (сырой плагин); в `ctx.diagnostics`.
- `home.js`: `openAboutDialog(..., diagnostics)` — снимок среды + кнопки; try/catch.
- `home.css`: `mm-diag*`.

## Что показывает
- Снимок: `getPlatform()`, `isNativePlatform()`, наличие `ExternalNavigation`, имена `PluginHeaders`.
- Кнопки: «Проверить переход» (`openUrl('https://example.com')`), «Проверить список приложений» (`listInstalledApps`), «Проверить банки» (`listBanks`) — сырой JSON/ошибка.
- Web — «плагин недоступен (web)»; ошибка — текстом; реквизиты не попадают (TM-N3).

## Решения
- Диагностика идёт по `Capacitor.Plugins.*` (сырой плагин), чтобы отличить «мост есть, но не работает» от «моста нет».

## Проверки
- build ok; unit 265/265; e2e 99/99; lint/typecheck чисто; `docs/tree.yaml` валиден (ИК-045, parent ЗД-028).

## Осталось
- Ревью/G6; ручная проверка на устройстве (снять сырые ответы для ДФ-002/003/004).
