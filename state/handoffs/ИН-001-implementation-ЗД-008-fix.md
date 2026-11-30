# Handoff: ИН-001 / implementation / ЗД-008 (fix по ревью G6)

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-008 (fix)  **TESTS:** added 3, passed 87/87 (+21 e2e)  **BUILD:** ok  **COVERAGE:** 99.24%
**COMMIT:** a0e4cd9 (код), f89225d (узел ИК-008)
**CHANGED:** `src/ui/app.js`, `src/data/device-storage.ts` (new), `src/data/sqlite-device-driver.ts`, `src/build/build.mjs`, `tests/device/sqlite-driver.test.ts`, `package.json`, `package-lock.json`, `patches/@capacitor+cli+6.2.4.patch` (new), `android/.gitignore`, `docs/tree.yaml` (ИК-008)

## Закрытие замечаний
- **B-1 (blocker) — закрыто.** `app.js`: `bootstrap()` через `selectRepositories()` определяет среду (`Capacitor.isNativePlatform()`). На устройстве — `openDeviceStorage()` → `createDeviceStorage()` → `createDeviceDb()` + `Sqlite*Repository` + `migrate()`; в браузере/тестах — прежний путь (`window.__MM_REPOSITORIES__` → in-memory). Ленивая инициализация (`createDeferredRepositories`): монтирование сразу, первый запрос открывает БД; при сбое — состояние «Ошибка» (T-15..T-17) с рабочей «Повторить» (сброс промиса). Контракт §4 не изменён. Соединение закрывается по `pagehide`.
- **B-2 — закрыто.** `package.json`: `engines.node` → `>=22.6` (согласовано с CI `NODE_VERSION: "22"`).
- **B-3 — закрыто.** `android/.gitignore`: `keystore.properties`, `*.jks`, `*.keystore`.
- **B-4 — закрыто.** В `createDeviceDb()` добавлен подменяемый `loadModule` (DI-шов); тесты: аргументы `createConnection(..., 'no-encryption', version, false)` + `open()` + рабочий `Db` поверх реального `node:sqlite`; интеграция `createDeviceStorage` — данные сохраняются между «запусками».
- **F-5 — закрыто.** `overrides: { "tar": "^7.5.24" }` + `patch-package` для interop `@capacitor/cli@6`. `npm audit`: 0 high/critical (7 moderate, dev-only); `--omit=dev` = 0; `npx cap sync android` ok.

## Решения
- Native-ветку не блокирует открытие БД: ленивый прокси репозиториев сохраняет синхронную композицию `createApp` и даёт корректный retry.
- `build.mjs`: esbuild подменяет `node:crypto` на `crypto.randomUUID` (WebView); репозитории ЗД-002 не изменялись.
- F-5: чистый override `tar@7` ломает `@capacitor/cli@6` → добавлен `patch-package` (MIT). Апгрейд `@capacitor/cli@7` отклонён (Gradle под JDK 21, проект на JDK 17).

## Проверки
- `npm test` 87/87; `typecheck` ok; `lint` ok; `test:coverage` 99.24 % lines; `test:e2e` 21/21; `npx cap sync android` ok; `npm audit` 0 high/critical, `--omit=dev` 0.

## Осталось / ограничения
- Реальный путь плагина Capacitor SQLite на устройстве локально не запускался (нет SDK/эмулятора) — фабрика/сборка покрыты через DI поверх `node:sqlite`; проверка на устройстве — в CI/APK (ЗД-009).
- Native-ветка `bootstrap()` не воспроизводится в Playwright (`@capacitor/core` перезаписывает `window.Capacitor`).
- Рекомендация `decomposition`: расширить `write_files` ЗД-008 (`src/ui/app.js`, `src/data/device-storage.ts`, `src/build/build.mjs`, `android/.gitignore`, `patches/`).
- Новая dev-зависимость `patch-package@^8` (MIT) — обоснована устранением high/critical.

## Для следующего шага
- Reviewer: diff `a0e4cd9`, повторная проверка B-1 (ТР-008/КП-011) и `npm audit`; затем G6-перепроверка.
