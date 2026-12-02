# Handoff: ИН-006 / implementation / ЗД-021

STATUS: READY_FOR_REVIEW  COMMIT: 53630cf (код), 6f43cea (ИК-032)

## Выполнено
- `ExternalNavigationPlugin.java`: `openUrl`, `launchApp(appId)`, `listInstalledApps()`, `openBank(value)` → `OpenResult`.
- `MainActivity.java`: `registerPlugin(...)`.
- `AndroidManifest.xml`: узкий `<queries>` (без `QUERY_ALL_PACKAGES`), `allowBackup=false`.
- `src/native/external-navigation.ts`: порт `ExternalNavigation` (мок-подмена, F-02) + `NativeExternalNavigation` + `createExternalNavigation()`.
- `tests/device/external-navigation.test.ts`: 18 тестов.
- `docs/tree.yaml`: `ИК-032` (parent ЗД-021, commit 53630cf).

## Решения
- Обёртка транслирует/нормализует; валидация и диспетчеризация — ЗД-022. Сбои: `open*`→`denied`, `listInstalledApps`→`[]`, неизвестный ответ→`no-handler`.
- F-08: id = имя пакета, запуск явным intent. F-04/TM-N8: без `QUERY_ALL_PACKAGES`. TM-N3: без логирования реквизитов.
- `openBank`: неявный `ACTION_VIEW` + `createChooser` без `setPackage` (формат action/URI — ЗД-022/F-03).

## Проверки
- Модуль 18/18; полный 203 pass, 1 fail (`repositories.test.ts` — ЗД-023); typecheck/lint ok; coverage `external-navigation.ts` 91.94%.

## Осталось
- ЗД-022: `PaymentOpener` (диспетчеризация, not-configured/no-handler, формат банка, мок моста).
- Ручная проверка intent/chooser на устройстве.

## Ограничения
- Android SDK/эмулятор недоступны: Java не компилировался, APK не собирался; проверены исходники и TS-обёртка.

## Для следующего шага
- Reviewer: diff `53630cf`, КП-017…020/022/023, threat-model §5.
