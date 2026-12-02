# Handoff: ИН-006 / implementation / убрать отладочный блок из «О приложении»

STATUS: READY_FOR_REVIEW  COMMIT: c4c3850 (код), 0d985b4 (ИК-047)

## Выполнено
- «О приложении» оставлен с названием (`Money Mind`) и версией/сборкой из `App.getInfo()` («Версия X (сборка Y)»); fallback «версия недоступна (web)».
- Удалён блок «Диагностика» (кнопки, снимок среды, сырой вывод) и строка «Нативный мост».
- Удалён мёртвый код (`createNativeDiagnostics`, `hasNativeNavigationBridge`, `ctx.diagnostics`, `DIAG_LABELS`, `errorText`/`stringifyRaw`/`rawSummary`, `diagnosticsEnvMarkup`, `runDiagnostic`; `aboutBuild` → `{ info }`) и стили `.mm-diag*`, `.mm-about__bridge`.
- Тесты: диагностические e2e удалены; тест версии сохранён + негативная проверка отсутствия `.mm-diag`/`[data-about-bridge]`.
- `docs/tree.yaml`: ИК-047 (parent ЗД-028, commit c4c3850).

## Проверки
- lint/typecheck ok; unit 268/268; e2e 96/96.

## Осталось
- `gen-views` — сессия; ревью (G6).
