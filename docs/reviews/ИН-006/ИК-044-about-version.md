---
type: review
initiative: ИН-006
title: 'Ревью правки «О приложении» (ИК-044/ЗД-028): версия сборки + доступность нативного моста'
author: reviewer
stage: G6
verdict: approve
commit: 31fc92f
range: e5c24d7..da54160
cycles: 1
risk: high
---

# Ревью правки «О приложении» (ИК-044) — approve

**DECISION: approve.** Блокеров и мажоров нет. Правка минимальна, fallback (web/e2e)
корректен, падений нет, прочие экраны не затронуты. `parent: ЗД-028` у ИК-044 —
уместен (обоснование ниже). Замечаний уровня Blocker/Major — 0; три наблюдения Info.

## Предмет

Диагностическая правка под открытые дефекты стабилизации ДФ-002/003/004
(`state/stability/ИН-006.yaml`): по нажатию кнопки «О приложении» на S1 открывается
диалог с названием, версией/номером сборки (`@capacitor/app` `App.getInfo()`) и
строкой доступности нативного моста `ExternalNavigation` (по `Capacitor.PluginHeaders`).
Заказчик снимает в диалоге версию APK и признак моста прямо на устройстве —
именно те данные, что требуются для ДФ-002/004.

Проверяются коммиты:

- `31fc92f` — код/тесты/gradle (5 файлов, +178/−3);
- `da54160` — узел `ИК-044` в `docs/tree.yaml` (`parent: ЗД-028`, commit `31fc92f`).

`5d793aa` (СЕССИЯ: `views/`, handoff, `log.md`) — вне предмета ревью кода.

## Существо правки

- `src/ui/app.js:393-427` — `readAppInfo()` (try/catch вокруг `CapacitorApp.getInfo()`,
  валидация непустого `version`), `hasNativeNavigationBridge()` (поиск
  `header.name === 'ExternalNavigation'` в `Capacitor.PluginHeaders`), экспорт
  `aboutBuild()`; `ctx.aboutBuild` добавлен в композицию (`app.js:516`).
- `src/ui/screens/home.js:339-377` — `openAboutDialog({info, bridge})`: тот же
  компонент `b4-modal`, что у листа CHOOSE/подтверждений; версия «Версия X (сборка Y)»
  либо fallback «версия недоступна (web)»; строка «Нативный мост: есть/нет»; закрытие
  крестиком/фоном/«Закрыть»/Esc, удаление диалога по `close`.
- `src/ui/screens/home.js:387` — атрибут `data-about` на существующей кнопке
  (иконка/подписи сохранены); обработчик `home.js:711-719` — первая ветвь делегата,
  `preventDefault`, `aboutBuild()` в try/catch с безопасным значением по умолчанию.
- `src/ui/styles/home.css:274-287` — три класса на токенах ДС.
- `android/app/build.gradle:19-20` — статический bump `versionCode 1→2`,
  `versionName 0.5.0→0.5.1`.

## Проверки (независимо, на `31fc92f`)

- **Fallback (web).** Тест «на web показывается fallback версии и отсутствие моста»
  (без инъекций) — **pass**: `AppWeb.getInfo()` бросает `unimplemented('Not implemented on web.')`
  (`node_modules/@capacitor/app/dist/esm/web.js`), `readAppInfo()` ловит → `info=null` →
  «версия недоступна (web)», «Нативный мост: нет».
- **Нативный сценарий (инъекция).** Тест «на устройстве показываются версия, номер сборки
  и наличие моста» — **pass**: инъекцией `__MM_APP_INFO__`/`__MM_NATIVE_BRIDGE__`
  проверены ветви раннего возврата `readAppInfo`/`hasNativeNavigationBridge` и рендера.
- **E2E:** `npx playwright test tests/ui` — **95 passed / 0 fail** (2 новых, регрессий нет;
  тест «S1 загружается без ошибок в консоли» зелёный, `pageErrors=[]`).
- **Unit:** `npm test` — **265 passed / 0 fail**. **Lint:** `eslint src tests` — чисто.
  **Typecheck:** `tsc --noEmit` — exit 0.
- **Покрытие:** `npm run test:coverage` — строк **98.76 %** (≥ 70 %); `src/ui/app.js` и
  `screens/home.js` в unit-охват c8 не входят (покрываются e2e), процент не снижен.
- **Минимальность:** затронуты только S1/композиция/gradle/тесты; других экранов и
  контрактов не касается. Секретов в diff нет; информация про версию/мост — нечувствительна,
  `escapeHtml` применён к `name`/`version`/`build`.
- **Узел ИК-044:** `commit: 31fc92f` (код), `test_refs: [tests/ui/home.e2e.spec.ts]`,
  `sbom_ref: null`; `gen-views` дал ребро `ЗД-028 → ИК-044` (`docs/views/ИН-006/Трассировка.md:159`).

## Оценка `parent: ЗД-028`

Уместен. `write_files` ЗД-028 (`docs/tree.yaml:909-912`) — ровно
`src/ui/screens/home.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`: это
основные файлы правки ИК-044. Кнопка «О приложении» живёт в разметке S1
(`home.js`, `ui_refs: screen:home`), владелец S1-UI — ЗД-028. Отдельного ЗД под
диагностику стабилизации нет; привязка диагностической правки к ЗД-владельцу S1-экрана
по совпадению `write_files` — корректная (реализатор это отметил как допущение).

## Замечания

| id | Severity | Файл:строка | Правило | Суть и последствие |
|---|---|---|---|---|
| O-01 | Info | `docs/tree.yaml:895-901` (ЗД-028); ИК-044 | `pipeline-artifacts` (трассировка) | `output_contract`/`ui_refs` ЗД-028 описывают стрелку оплаты и лист CHOOSE, но не диалог «О приложении»; трассировка ИК-044 держится на совпадении `write_files`, а не на контракте. Для диагностической правки без отдельного ЗД приемлемо; уточнять не требуется. |
| O-02 | Info | `src/ui/app.js:393-421` | design-tests (реальность подмен) | Ветви `App.getInfo()` success и обхода `Capacitor.PluginHeaders` в CI не исполняются: тест на устройстве идёт через инъекцию `__MM_*`. Реальный плагин/мост на устройстве автотестами не подтверждается — это и есть назначение правки (заказчик читает значение в диалоге на APK); совпадает с открытыми ДФ-002/004. Не блокирует. |
| O-03 | Info | `android/app/build.gradle:20` ↔ `package.json:3` | согласованность версий | `versionName 0.5.1` в gradle, `package.json` — `0.5.0`. Диалог показывает нативную версию сборки (`App.getInfo()`), на рантайм `package.json.version` не влияет. Наблюдение, вне предмета правки. |

Блокеров: 0. Мажоров: 0. Открытых `request_changes` нет.

## Трассировка

| КП | ЗД | Ключевая проверка | Статус |
|---|---|---|---|
| ДФ-002/003/004 (диагностика) | ЗД-028 → ИК-044 | `home.e2e` «О приложении» (fallback и инъекция), unit/e2e зелёные | pass (web); значение на APK читает заказчик |

## Осталось (для сессии, вне роли reviewer)

1. Данные с устройства по ДФ-002/004 (версия APK, `PluginHeaders`, `logcat`) — заказчик
   снимает теперь и через диалог «О приложении».
2. `gen-views.py` / `views/` и handoff — уже обновлены коммитом `5d793aa`.
3. Слияние `feature/in-006-sposoby-oplaty-kategorii` в `main` — за человеком.
