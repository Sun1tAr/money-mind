# Task Packet: ИН-006 / solution_architecture / диагностика нативного моста в APK (ДФ-002/003/004)

## Цель
Разобрать, почему в собранном APK не работают внешние переходы и список приложений (ДФ-002: ссылка→браузер; ДФ-003: банк→приложение; ДФ-004: выбор приложения). Проверить гипотезу «WebView не имеет доступа к системе → нативный мост не активен». Предложить: (а) наиболее вероятную первопричину, (б) конкретную правку, (в) видимую диагностику для заказчика. Реализацию/правку не делать.

## Факты
- Плагин `com.b4e.moneymind.ExternalNavigationPlugin` (`@CapacitorPlugin(name="ExternalNavigation")`, `@PluginMethod` на всех методах), регистрация в `MainActivity.onCreate` до `super.onCreate`, `<queries>` узкий, JS `registerPlugin('ExternalNavigation')` — по коду согласовано (проверено implementer/reviewer).
- На устройстве переходы не срабатывают (ДФ-002/003/004). Android SDK в среде нет; on-device проверка недоступна.
- Возможные причины: несоответствие версии Capacitor/плагина; плагин не скомпилирован/не в APK; не вызвана `npx cap sync android`; неверный `webDir`/scheme; JS-мост не внедрён; `import('@capacitor/core')` не резолвится; перехват WebView `SecureWebViewClient`.

## Входы (читать только это)
- `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `MainActivity.java`, `android/app/src/main/AndroidManifest.xml`
- `android/app/src/main/assets/bank-directory.json`
- `android/app/build.gradle`, `android/app/capacitor.build.gradle`, `android/capacitor.settings.gradle`, `android/settings.gradle`, `android/build.gradle`
- `capacitor.config.ts`, `package.json` (версии `@capacitor/*`)
- `src/native/external-navigation.ts`, `src/services/payment-opener.ts`, `src/ui/app.js`
- `docs/arch/ИН-006/architecture.md`, `runtime.md`
- `state/stability/ИН-006.yaml` (ДФ-002/003/004)

## Что ответить/предложить
1. Наиболее вероятная первопричина(ы) с обоснованием (по коду/конфигу Capacitor и структуре android-проекта).
2. Конкретная правка(и) — что и где менять, чтобы мост заработал (напр., `@capacitor/browser`/`@capacitor/app` вместо/вместе с локальным плагином; корректный `registerPlugin`; `npx cap sync`; scheme; регистрация плагина).
3. Видимая диагностика для заказчика (что показывать в приложении/консоли, чтобы понять, активен ли плагин и какой отказ).
4. Нужно ли менять архитектуру/контракты; влияние на TM-N7/N13.
5. Что делать `implementer`/`cicd`.

## Выход
- Ответ в Handoff; при необходимости — точечная правка `docs/arch/ИН-006/**`.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/arch/ИН-006/**`

## Критерий приёмки шага
- Дан обоснованный диагноз и конкретный план правки + диагностика; без догадок «наугад».
