# Диагностика нативного моста в APK (ДФ-002 / ДФ-003 / ДФ-004)

Роль: `solution-architecture`. Источник: Task Packet
`state/packets/ИН-006-solution_architecture-df002-004-diagnosis.md`, входы пакета,
`state/stability/ИН-006.yaml`, `docs/ci/pipeline.yaml`.

Статус: диагноз и план. Код, манифест и gradle не менялись.

## 1. Первопричина

Основная первопричина — **на устройстве запущен APK, не содержащий кода ИН-006** (моста и
его JS-вызовов), а не «у WebView нет доступа к системе». WebView и не должен иметь доступа к
ОС: переходы выполняет нативный плагин `ExternalNavigationPlugin`, а его регистрация
корректна. Отказ — в сборке/поставке.

Обоснование по фактам дерева:

1. Упакованный web-бандл стар. `android/app/src/main/assets/public/app.bundle.js` **не
   содержит** `ExternalNavigation`, `openBank`, `listInstalledApps` (grep — 0 совпадений),
   тогда как текущий источник `src/ui/app.bundle.js` их содержит (18 совпадений). Тот же
   файл, что попадает в APK, — версия до ИН-006.
2. Сгенерированный конфиг стар. `android/app/src/main/assets/capacitor.config.json` содержит
   `"appName": "Счета"`, а `capacitor.config.ts` — `'Money Mind'` (брендинг ИН-003). Локальные
   артефакты `android/.../assets` не пересобирались `cap sync` с эпохи до ИН-003.
3. Нативный npm-плагин `@capacitor/app` (нужен для `backButton`/`exitApp`, ТР-004..ТР-007)
   есть в `package.json`, но отсутствует в `android/app/src/main/assets/capacitor.plugins.json`,
   `android/capacitor.settings.gradle`, `android/app/capacitor.build.gradle` — там только
   `@capacitor-community/sqlite`. Это ровно то, что добавляет `npx cap sync android`.
4. Поставка ИН-006 не выпустила APK: job `apk` в `docs/ci/pipeline.yaml` имеет
   `needs: [quality]`, а `quality` падал на шаге `e2e` (ДФ-001). Пока quality красный, новый
   APK не собирается/не публикуется — заказчик тестировал предыдущий релиз.
   Это согласуется с note в `state/stability/ИН-006.yaml` ДФ-002/ДФ-004.

Проверенные и отклонённые гипотезы:

- Регистрация плагина — корректна. `BridgeActivity.registerPlugin(Class)` публичный
  (`node_modules/@capacitor/android/.../BridgeActivity.java:54`), вызывает
  `bridgeBuilder.addPlugin(plugin)` до `load()` в `super.onCreate()` — порядок из
  `MainActivity.onCreate` верный, плагин попадает в Builder.
- `@CapacitorPlugin(name="ExternalNavigation")` и `@PluginMethod` — на месте; имена совпадают
  с `registerPlugin('ExternalNavigation')` в `src/native/external-navigation.ts`.
- `SecureWebViewClient` (allow-list http(s)) не влияет на plugin-вызовы: они идут через
  `startActivity`, а не через `shouldOverrideUrlLoading`.
- Package visibility (`<queries>`) не объясняет отказ режима «Ссылка»: `openUrl` — неявный
  `ACTION_VIEW`, он не требует видимости; `<action MAIN>/<category LAUNCHER>` даёт видимость
  лаунчер-приложений для PICK.
- WebView в Capacitor изолирован по дизайну — это не дефект и не причина.

## 2. Правка

Не менять логику плагина (она корректна). Исправить сборку/поставку:

1. `npm run build` — пересобрать `src/ui/app.bundle.js`.
2. `npx cap sync android` — скопировать `webDir (src/ui)` в `android/app/src/main/assets/public`,
   перегенерировать `capacitor.config.json`/`capacitor.plugins.json`, подключить
   `@capacitor/app` в `capacitor.settings.gradle`/`capacitor.build.gradle`.
3. `./gradlew assembleRelease` (или CI) — собрать APK заново.
4. Убедиться, что job `apk` больше не заблокирован `quality` (ДФ-001 закрыт), и опубликовать
   свежий APK заказчику.

Замена локального моста на официальные плагины — **не рекомендуется**:
`@capacitor/browser` закрывает только открытие URL и не даёт требуемых TM-N7/TM-N8 контролей
(явный intent по пакету банка, без chooser, узкий `<queries>`, `ClipData`, без логирования
реквизитов). `@capacitor/app` уже используется и должен просто попасть в сборку через
`cap sync`. Локальный плагин оставить.

## 3. Видимая диагностика для заказчика

В приложении (скрытый экран «О сборке»/debug, только чтение):

- Build-штамп: версия + git-commit/дата (инъекция в сборку) — чтобы отличить новый APK от
  старого. Сейчас `versionName`/`versionCode` в `android/app/build.gradle` фиксированы —
  их нужно инкрементировать.
- `Capacitor.isNativePlatform()`, `Capacitor.getPlatform()`.
- `window.Capacitor.PluginHeaders?.map(h => h.name)` — есть ли `ExternalNavigation` и `App`.
- Самопроверка: вызвать `ExternalNavigation.listInstalledApps()` и `listBanks()`, показать
  число и «сырой» JSON; показать «сырой» `OpenResult` (`ok`/`reason`) тестового вызова.

В консоли (`chrome://inspect` через `adb`):

- `console.log(window.Capacitor.PluginHeaders)`.
- `window.Capacitor.Plugins.ExternalNavigation.listInstalledApps()`.
- Отличительный признак отсутствия моста в APK: ошибка вида
  `"ExternalNavigation" plugin is not implemented on android`.
- `adb logcat -s Capacitor` — ошибки загрузки плагинов.

В UI различать отказы: `denied` (мост недостижим — как раз старый APK) vs `no-handler`
(нет приложения) vs `not-configured` (способ не задан). Проверить, что экраны не скрывают
`reason` за общим тостом.

## 4. Влияние на архитектуру/контракты/TM-N7/N13

- Архитектура и контракты (`ExternalNavigation`, `PaymentOpener`, `OpenResult`) — без
  изменений. Это дефект поставки, а не дизайна.
- TM-N7 (явный intent по пакету, без chooser) и TM-N13 (справочник из `assets/`, устойчивость)
  остаются в силе; их защитный эффект действует только когда плагин присутствует в APK.
  Рекомендуется пометка в `threat-model.md`/`runtime.md`: контроли проверяются в собранном
  артефакте (наличие моста в APK).
- `bank-directory.json` присутствует в `android/app/src/main/assets/` и не входит в
  gitignore сборочных артефактов — путь TM-N13 не затронут.

## 5. Действия implementer / cicd

implementer:

- Ввести build-штамп (commit/дата/версия), видимый в UI, и различать `reason` отказа в тостах.
- Добавить лёгкую самопроверку моста (`PluginHeaders` + вызов методов) для устройства.
- Логику плагина не менять.

cicd:

- Гарантировать порядок `npm run build → npx cap sync android → gradlew assembleRelease`
  (в `pipeline.yaml` он уже есть; проверить, что исполняется в том же раннере).
- Добавить пост-сборки проверку артефакта: в APK `assets/public/app.bundle.js` содержит
  `ExternalNavigation`, а `capacitor.plugins.json` содержит `@capacitor/app`; иначе — падение
  сборки (защита от поставки устаревших ассетов).
- Инкрементировать `versionCode`/`versionName` на релиз.
- Снять блокировку job `apk` (после ДФ-001) и опубликовать свежий APK со ссылкой заказчику.
