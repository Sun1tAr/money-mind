# Handoff: ИН-001 / implementation / ЗД-008

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-008  **TESTS:** added 14 device (84 unit total, all pass; 21 e2e pass)  **BUILD:** ok (web); APK not built locally (нет Android SDK)  **COVERAGE:** 98.26%
**COMMIT:** 44d811e (impl), 75c5154 (узел ИК-008)
**CHANGED:** `capacitor.config.ts`, `package.json`, `package-lock.json`, `tsconfig.json`, `src/build/build.mjs`, `src/data/sqlite-device-driver.ts`, `src/ui/index.html`, `src/ui/.gitignore`, `tests/device/sqlite-driver.test.ts`, `android/**`, `docs/tree.yaml`

## Выполнено
- `capacitor.config.ts`: `appId com.b4e.moneymind`, `appName «Счета»`, `webDir: 'src/ui'`, `androidScheme='https'`, без mixed content (офлайн, только локальные ассеты).
- `src/data/sqlite-device-driver.ts` — `SqliteDeviceDriver implements Db` поверх `@capacitor-community/sqlite` (Capacitor 6): трансляция результатов, управление транзакцией, `SAVEPOINT` для вложенных, фабрика `createDeviceDb()` с ленивым импортом плагина.
- `tests/device/sqlite-driver.test.ts` — 14 тестов (контракт `Db` на реальном движке + интеграция `migrate`+репозитории+`MonthViewService`).
- `package.json`/`package-lock.json`/`tsconfig.json` — скрипты `build`/`test`/`test:e2e`/`typecheck`/`lint`/`test:coverage`; Capacitor 6, `@capacitor-community/sqlite`, esbuild/c8/eslint/playwright/typescript.
- `src/build/build.mjs` + `src/ui/index.html` + `src/ui/.gitignore` — `npm run build` бандлит `app.js` в `app.bundle.js` (WebView исполняет только JS).
- `android/**` — сгенерирован `npx cap add android` (AGP 8.2.1, Gradle 8.2.1, compile/target 34, minSdk 22, Java 17), настроены `build.gradle` (release-подпись из `keystore.properties` GitHub Secrets) и `AndroidManifest.xml` (**`allowBackup="false"`**, `usesCleartextTraffic="false"`, INTERNET убран).
- Узел `ИК-008` (parent `ЗД-008`).

## Решения
- Драйвер не меняет контракт `Db` (ЗД-002) — drop-in. Нативный плагин подключается динамически.
- Android-проект — через канонический `npx cap add android`, не рукописный.
- Добавлена зависимость `esbuild` (MIT) для бандлинга web-UI под WebView.

## Проверки
- `npm test` → 84 passed / 0 failed (в т.ч. 14 device).
- `npm run test:e2e` (Playwright/Chromium) → 21 passed.
- `npm run typecheck` → ok; `npm run lint` → ok; `npm run build` → `app.bundle.js` (~50 КБ).
- `npm run test:coverage` → 98.26 % линий; `coverage/coverage-summary.json` сформирован.
- `npx cap add/sync android` → ok; `gradlew --version` → Gradle 8.2.1, JVM 17.

## Осталось / Ограничения (факты)
- **Реальная сборка APK в этой среде невозможна**: нет Android SDK (`ANDROID_HOME` пуст, `sdkmanager` отсутствует); `:app:assembleRelease` падает на «SDK location not found». Проект конфигурируется, AGP резолвится. `assembleRelease` выполняется в CI (ЗД-009). APK здесь не собран и как выполненное не выдаётся.
- Нативная интеграция плагина на устройстве не воспроизведена (нет устройства/эмулятора); драйвер подтверждён на границе `SQLiteDeviceConnection`.
- Правки вне literal `write_files` (`src/ui/index.html`, `src/build/build.mjs`, `src/ui/.gitignore`) — в пределах расширенной зоны `src/**`, необходимы для исполнимого web-слоя.
- Внимание сессии: (1) eslint задан в `package.json` (v8), `src/ui/ds/` исключён; (2) шаблонные `Example*Test.java` имеют пакет `com.getcapacitor.myapp` (на assembleRelease не влияет); (3) views не обновлялись (вне зоны роли).

## Для следующего шага
- Reviewer: diff `44d811e`, `75c5154` — КП-001/004/011, контракт `Db`, `android/app/{build.gradle,AndroidManifest.xml}`, `webDir=src/ui`, `allowBackup=false`.
