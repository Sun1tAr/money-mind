# Handoff: ИН-006 / implementation / ДФ-002…ДФ-005

STATUS: BLOCKED (ДФ-002/003/004); ДФ-005 исправлен
COMMIT: 428e1c3 (ДФ-005), 63781bb (ИК-042)

## Диагноз ДФ-002/003/004 (4 гипотезы пакета — все чисты по коду)
1. Регистрация плагина корректна: `MainActivity` вызывает `registerPlugin(ExternalNavigationPlugin.class)` до `super.onCreate`; `@CapacitorPlugin(name="ExternalNavigation")`; JS `registerPlugin('ExternalNavigation')`; пакет = applicationId.
2. Вызов моста корректен, заглушки нет (`app.bundle.js` → `@capacitor/core.registerPlugin`; `__MM_NAVIGATION__` только читается).
3. `<queries>` узкий (`MAIN`/`LAUNCHER`, без `QUERY_ALL_PACKAGES`).
4. Подмены нет.
- Дополнительно (проверено вне пакета): `@PluginMethod` присутствует на `openUrl`/`launchApp`/`listInstalledApps`/`openBank`.

**Вывод:** код/регистрация корректны; сбой — рантайм/сборка: мост возвращает отказ → `denied`, `listInstalledApps` → `[]` (ДФ-002/004). Нужны данные с устройства (см. ниже). ДФ-003 — архитектурный: схема `bank://` не регистрируется банками (chooser без обработчика) → нужно решение/новая ИН.

**Нужны данные с устройства:** версия/сборка APK (из ИН-006?); `window.Capacitor.PluginHeaders` в WebView (chrome://inspect); `adb logcat -s Capacitor`; точный текст тоста (`denied` vs `no-handler`).

## ДФ-005 (исправлено)
- `src/ui/styles/form.css`: `.mm-inline .b4-select > .b4-input { height: var(--control-h-s); padding: 0; }`.
- `src/ui/screens/account-form.js`: удалена кнопка «Новая» и обработчик D3 (категории — на S5).
- Тесты: `tests/device/form-ui.test.ts` (новый), `account-form.e2e.spec.ts`, `categories.e2e.spec.ts`, `navigation.e2e.spec.ts`; `docs/tree.yaml` — ИК-042.

## Проверки
- unit 258, e2e 90, build ok, покрытие 98.82%.

## Осталось / ограничения
- Android SDK/устройства нет: Java не компилировался; внешние переходы — проверка заказчиком.
- Удаление «Новая» из формы меняет UI-спецификацию (S2/S3 → S5) — нужна синхронизация `solution-ui`.
