---
type: review
initiative: ИН-006
title: 'Ревью правки «О приложении» (ИК-045/ЗД-028): самопроверка нативного моста'
author: reviewer
stage: G6
verdict: approve
commit: 7b33212
range: 7b33212..aea0bd7
cycles: 1
risk: high
---

# Ревью правки «О приложении» (ИК-045) — approve

**DECISION: approve.** Блокеров и мажоров нет. Правка минимальна, fallback (web) не
падает, ошибки плагина показываются текстом, реквизиты не передаются и не логируются
(TM-N3), прочие экраны целы. `parent: ЗД-028` у ИК-045 — уместен (та же привязка, что у
ИК-044: совпадение `write_files`). Замечаний уровня Blocker/Major — 0; четыре наблюдения Info.

## Предмет

Диагностическая правка под открытые дефекты стабилизации ДФ-002/003/004
(`state/stability/ИН-006.yaml`): в диалоге «О приложении» (S1) появляется блок
«Диагностика», который прямо на устройстве (без `adb`/`chrome://inspect`) показывает
снимок среды (`Capacitor.getPlatform()`, `isNativePlatform()`, `PluginHeaders`) и даёт
кнопки, вызывающие плагин `ExternalNavigation` напрямую — через `Capacitor.Plugins.*`,
минуя сервисный слой (`navigation`/`PaymentOpener`) — с показом «сырого» ответа/ошибки.
Дополняет видимую диагностику из `docs/arch/ИН-006/mobile-bridge-diagnostics.md §3/§5`.

Проверяются коммиты:

- `7b33212` — код/тесты/стили (4 файла, +370/−3): `src/ui/app.js`, `src/ui/screens/home.js`,
  `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`;
- `aea0bd7` — узел `ИК-045` в `docs/tree.yaml` (`parent: ЗД-028`, commit `7b33212`).

## Существо правки

- `src/ui/app.js:427-499` — экспорт `createNativeDiagnostics()`: `rawPlugin()`
  (`Capacitor.Plugins.ExternalNavigation` под `try`), `environment()`
  (`getPlatform`/`isNativePlatform`/`PluginHeaders` под `try`, без падения в web),
  `call(action)` — возвращает данные, а не исключение: нет плагина → `{ok:false,error}`,
  нет метода → `{ok:false,error}`, сбой вызова → `{ok:false, error: errorText(error)}`;
  `openUrl` — с тестовым `https://example.com`, не с реквизитом. Локальный `errorText()`.
- `src/ui/app.js:577,597` — `const diagnostics = createNativeDiagnostics()` в композиции
  `createApp`; `ctx.diagnostics` передан в контекст.
- `src/ui/screens/home.js:329-411` — `DIAG_LABELS`, локальные `errorText`/`stringifyRaw`
  (JSON или строка, усечение до 800 символов), `rawSummary` («N шт · »), `diagnosticsEnvMarkup`
  (`escapeHtml` для `platform` и имён плагинов), `runDiagnostic` (метка, «…выполняется…»,
  результат/ошибка текстом в `output.textContent`).
- `src/ui/screens/home.js:428-484` — `openAboutDialog({info,bridge,diagnostics})`: секция
  `mm-diag` (`aria-labelledby`), три кнопки `data-diag`, `<pre data-diag-output aria-live="polite">`;
  делегат клика сначала обрабатывает `[data-diag]` (`preventDefault` → `await runDiagnostic`),
  иначе — прежнее закрытие по фону/`[data-close]`.
- `src/ui/screens/home.js:831` — `openAboutDialog({ ...about, diagnostics: ctx.diagnostics })`.
- `src/ui/styles/home.css:288-315` — классы `mm-diag*` на токенах ДС.

## Проверки (независимо, на `7b33212`)

- **E2E (home):** `npx playwright test tests/ui/home.e2e.spec.ts` — **35 passed / 0 fail**;
  в т.ч. 4 новых: среда+сообщение без моста (web), вызов плагина и «сырой» ответ,
  текстовая ошибка без падения, имена `PluginHeaders`. Консольных ошибок нет (`pageErrors=[]`).
- **E2E (все UI):** `npx playwright test tests/ui` — **99 passed / 0 fail**: регрессий других
  экранов (S2–S5, account-form, categories) нет.
- **Unit:** `npm test` — **265 passed / 0 fail**. **Покрытие:** `npm run test:coverage` —
  строк **98.76 %** (≥ 70 %). **Lint:** `eslint src tests` — exit 0. **Typecheck:**
  `tsc --noEmit` — exit 0. **Build:** `node src/build/build.mjs` — ok.
- **TM-N3 (реквизиты в логах).** В diff нет `console.*`/логирования; `openUrl` вызывается с
  `https://example.com`; списки `listInstalledApps`/`listBanks` не содержат платёжных
  реквизитов. Вывод — `textContent` (не `innerHTML`), XSS нет. **OK.**
- **Fallback/устойчивость.** `environment()` и `call()` обёрнуты в `try`; в web-моке
  (`pageErrors=[]`) приложение и диалог остаются рабочими; `runDiagnostic` ловит и падение
  самого `diagnostics`. **OK.**
- **Минимальность.** Затронуты только S1-диалог, композиция `app.js`, стили и e2e; контракты
  и другие экраны не менялись. Секретов в diff нет.

## Оценка `parent: ЗД-028`

Уместен. `write_files` ЗД-028 (`docs/tree.yaml`) — `src/ui/screens/home.js`,
`src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`; кнопка «О приложении» живёт в разметке
S1 (`ui_refs: screen:home`), владелец S1-UI — ЗД-028. Отдельного ЗД под диагностику
стабилизации нет; привязка по совпадению `write_files` — корректная (как и у ИК-044).

## Замечания

| id | Severity | Файл:строка | Правило | Суть и последствие |
|---|---|---|---|---|
| O-01 | Info | `src/ui/app.js:437`, `src/ui/screens/home.js:333` | сопровождаемость | Локальный `errorText()` продублирован в двух модулях. На поведение не влияет; при желании вынести в общий утиль. Не блокирует. |
| O-02 | Info | `src/ui/app.js:427-499`; тесты `home.e2e` | design-tests (реальность подмен) | Реальные `Capacitor.Plugins.ExternalNavigation` и нативные ответы в CI не исполняются: тест подменяет плагин через `addInitScript`. Это и есть назначение правки — заказчик снимает значение в диалоге на APK; совпадает с ИК-044 O-02 и открытыми ДФ-002/004. |
| O-03 | Info | `docs/tree.yaml:1104-1110` (ИК-045) | pipeline-artifacts (трассировка) | `commit: 7b33212` и `test_refs: [tests/ui/home.e2e.spec.ts]`; отдельного КП у диагностической правки нет — узел держится на ЗД-028, как ИК-044. Для диагностики без нового ЗД приемлемо. |
| O-04 | Info | рабочее дерево | процесс | На момент ревью `git status` показывает незакоммиченное изменение `state/stability/ИН-006.yaml` (вне diff). Сессии стоит решить, коммитить/откатить; на предмет ревью не влияет. |

Блокеров: 0. Мажоров: 0. Открытых `request_changes` нет.

## Трассировка

| КП / дефект | ЗД | Ключевая проверка | Статус |
|---|---|---|---|
| ДФ-002/003/004 (диагностика моста) | ЗД-028 → ИК-045 | `home.e2e` «Диагностика» (среда, прямой вызов плагина, ошибка текстом, `PluginHeaders`), unit/e2e зелёные | pass (web); значение на APK читает заказчик |

## Осталось (для сессии, вне роли reviewer)

1. Данные с устройства по ДФ-002/004 (наличие `ExternalNavigation` в `PluginHeaders`, «сырой»
   ответ `openUrl`/`listBanks`, `logcat`) — заказчик снимает теперь и через блок «Диагностика».
2. `gen-views.py` / `views/` после узла ИК-045 — если ещё не перегенерированы.
3. Слияние `feature/in-006-sposoby-oplaty-kategorii` в `main` — за человеком.
