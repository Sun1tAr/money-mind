# Handoff: ИН-006 / solution_architecture / диагностика моста в APK (ДФ-002/003/004)

STATUS: READY_FOR_G4B (диагностический шаг)  ADR: 0  RISK: high

## Первопричина (обоснованно)
На устройстве запущен APK, **не содержащий кода ИН-006** — а не «у WebView нет доступа к системе». Evidence:
- `android/app/src/main/assets/public/app.bundle.js` не содержит `ExternalNavigation`/`openBank`/`listInstalledApps`; `src/ui/app.bundle.js` — содержит.
- `android/.../capacitor.config.json` = «Счета» (до ИН-003) → ассеты не пересобирались `cap sync`.
- `@capacitor/app` отсутствует в `capacitor.plugins.json`/gradle (добавляет `cap sync`).
- CI job `apk` заблокирован падением `quality` (ДФ-001) → свежий APK не выпускался.

Отклонены: регистрация плагина (корректна), `SecureWebViewClient`, `<queries>`, «WebView без доступа».

## Правка
Логику плагина не трогать. Починить сборку/поставку: `npm run build` → `npx cap sync android` → `gradlew assembleRelease`; разблокировать `apk`; опубликовать свежий APK. Официальные `@capacitor/browser`/`@capacitor/app` не заменяют локальный мост (контроли TM-N7/N8).

## Диагностика для заказчика
Debug-штамп «О сборке» (commit/дата/версия), `Capacitor.isNativePlatform()`, `PluginHeaders` (есть ли `ExternalNavigation`); консоль: `Capacitor.Plugins.ExternalNavigation.listInstalledApps()`; признак старого APK — `"ExternalNavigation" plugin is not implemented on android`; `adb logcat -s Capacitor`. В UI различать `denied`/`no-handler`/`not-configured`.

## Архитектура/TM
Изменений нет (дефект поставки). TM-N7/N13 действуют в присутствии моста; рекомендована пометка в threat-model/runtime.

## implementer / cicd
implementer: build-штамп, различение `reason` в тостах, самопроверка моста; логику плагина не менять.
cicd: порядок build→cap sync→assembleRelease; пост-проверка артефакта; инкремент versionCode/versionName; публикация.

## Ограничения
- WebView/устройство не поднимались (нет Android SDK) — выводы по артефактам сборки.
- Создан `docs/arch/ИН-006/mobile-bridge-diagnostics.md`.
