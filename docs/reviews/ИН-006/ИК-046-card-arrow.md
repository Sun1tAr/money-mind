---
type: review
initiative: ИН-006
title: 'Ревью правки ДФ-002/003 (ИК-046/ЗД-021): мост ExternalNavigation не thenable — стрелка карточки'
author: reviewer
stage: G6
verdict: approve
commit: 3847458
range: 36dd70c..0ba3027
cycles: 1
risk: high
---

# Ревью правки ДФ-002/003 (ИК-046) — approve

**DECISION: approve.** Блокеров и мажоров нет. Корневая причина ДФ-002/003 устранена в
`src/native/external-navigation.ts` (`wrapBridge`), контракт порта `ExternalNavigation` не изменён,
адаптер не является «thenable», async-цепочка завершается. E2E реально проходит путь моста на
реальной композиции (нажатие стрелки → тост для «Ссылки», лист CHOOSE для «Банка»), прочие экраны
целы. `parent: ЗД-021` у ИК-046 — уместен. Замечаний уровня Blocker/Major — 0; три наблюдения Info.

## Предмет

Дефекты стабилизации **ДФ-002** («Ссылка»: нажатие стрелки «перейти к оплате» не даёт перехода) и
**ДФ-003** («Банк»: лист CHOOSE не открывается) — `state/stability/ИН-006.yaml`. На APK 0.5.51
нативный мост исправен (самопроверка «Проверить банки» вернула 4 банка), но стрелка на карточке
«молчала». Причина — платформо-независимая: `registerPlugin` возвращает **прокси**, у которого
`then` (как любое свойство) — обёртка метода плагина. `importBridge`/`createExternalNavigation`
(`async`) возвращали этот прокси напрямую; промис «усыновлял» его и вызывал `proxy.then(resolve,
reject)`, колбэки не вызывались → промис зависал навсегда → `PaymentOpener.open` не завершался.

Проверяются коммиты (диапазон `36dd70c..0ba3027`, HEAD `fd00ae3`):

- `3847458` — корневая правка и тесты (4 файла, +105/−35): `src/native/external-navigation.ts`,
  `src/ui/app.js`, `tests/device/external-navigation.test.ts`, `tests/ui/navigation.e2e.spec.ts`;
- `0ba3027` — узел `ИК-046` в `docs/tree.yaml` (`parent: ЗД-021`, commit `3847458`);
- промежуточные `bc4c393`/`bfc413e` (обходной путь в `app.js` + предварительный узел ИК-046)
  **переопределены** `3847458`: финальный `app.js` вернулся к `createLazyNavigation(createExternalNavigation)`.

## Существо правки

- `src/native/external-navigation.ts:188-196` — новый `wrapBridge(plugin)`: возвращает **обычный
  объект** с пятью методами порта (`openUrl`, `launchApp`, `listBanks`, `openBank`, `listInstalledApps`),
  каждый — тонкий проброс к `plugin.<method>`. Свойства `then` у объекта нет → при резолве промиса
  ассимиляция не запускается.
- `src/native/external-navigation.ts:202-207` — `importBridge()` теперь `return
  wrapBridge(registerPlugin<…>('ExternalNavigation'))`. `createExternalNavigation` возвращает
  `NativeExternalNavigation` (не thenable); docstring обновлён (`§214`).
- Контракт порта `ExternalNavigation` (`§31-49`) и `ExternalNavigationBridge` (`§56-62`)
  **не изменены**; сигнатуры 5 операций прежние.
- `src/ui/app.js` — удалён промежуточный `loadNavigationBridge` (обход в UI), импорт вернулся к
  `{ Capacitor }`; `selectNavigation()` → `createLazyNavigation(createExternalNavigation)` (`§372-377`).

## Проверки (независимо, на `fd00ae3`)

- **Unit:** `npm test` — **268 passed / 0 fail**. В т.ч. 3 новых из `3847458`:
  `wrapBridge` отдаёт адаптер без `then` (`'then' in wrapped === false`, методы проброшены);
  `createExternalNavigation` с адаптером завершается (`Promise.race` с таймаутом 1 с);
  гвард `importBridge` оборачивает прокси (`assert.match` исходника).
- **E2E:** `npm run test:e2e -- tests/ui/navigation.e2e.spec.ts` — прогнан весь `tests/ui`:
  **100 passed / 0 fail** (прочие экраны S1–S5, account-form, categories, toast — целы).
  Целевой сценарий `ДФ-002/ДФ-003: нажатие стрелки на карточке…` — **1 passed**.
- **Покрытие:** `npm run test:coverage` — строк **98.95 %**, ветвей 94.17 %, функций 97.52 % (≥ 70 %).
- **Lint:** `eslint src tests` — чисто. **Typecheck:** `tsc --noEmit` — чисто.
- **Механизм thenable — подтверждён по исходнику зависимости.** `node_modules/@capacitor/core`
  (dist/index.cjs.js:241-256): `new Proxy({}, { get: (_, prop) => createPluginMethodWrapper(prop) })`
  — для любого свойства, включая `then`, возвращается обёртка-функция. Возврат такого прокси из
  `async` действительно даёт вечный `pending`. Диагностика «О приложении» работала, т.к. шла через
  `Capacitor.Plugins.*` (прямой вызов метода, без возврата прокси из async).
- **E2E — реальный путь моста, без подмены.** Новый тест использует `openHome` (без
  `__MM_NAVIGATION__`), т.е. композицию с настоящим `createExternalNavigation`; в web плагина нет →
  `openUrl` → `{ok:false,reason:'denied'}` (промис завершается, а не висит) → тост «Не удалось
  открыть способ оплаты» (`home.js:806`); «Банк» → пустой справочник → лист CHOOSE с «Список
  банков недоступен» (`home.js:284`). Оба текста существуют в разметке. `pageErrors=[]`.
- **Один класс дефекта.** `grep` по `src/`: прокси `registerPlugin` возвращается только из
  `importBridge`; другого возврата нативного прокси из `async` нет. Правка закрывает класс.
- **Безопасность.** Секретов в diff нет; новых зависимостей нет; реквизиты не логируются
  (`console.*` в обёртке отсутствует — `TM-N3`); поведение `denied`/`no-handler` устойчиво.

## Минимальность и целостность

Diff локализован: одна точка устранения (адаптер) + упрощение `app.js` + тесты. Публичная граница
порта не расширена по поведению. Промежуточные обходные коммиты не оставляют следов в финальном
состоянии `app.js`. ИК-046 `commit: 3847458`, `test_refs: [tests/device/external-navigation.test.ts,
tests/ui/navigation.e2e.spec.ts]` — согласованы с содержимым коммита.

## Оценка `parent: ЗД-021`

Уместен. `write_files` ЗД-021 (`docs/tree.yaml:771-776`) включают `src/native/external-navigation.ts`
и `tests/device/external-navigation.test.ts` — именно там корневая правка. Диф также затрагивает
`src/ui/app.js` (владелец ЗД-029) и `tests/ui/navigation.e2e.spec.ts`, но узел ИК имеет одного
родителя; выбран владелец устраняемого файла — корректно (как ИК-044/045 для ЗД-028). Содержательный
обход `app.js` удалён, так что вторичный владелец ЗД-029 не затронут по существу.

## Замечания

| id | Severity | Файл:строка | Правило | Суть и последствие |
|---|---|---|---|---|
| O-01 | Info | `tests/device/external-navigation.test.ts:149-155` | design-tests (сила проверки) | Гвард `importBridge оборачивает прокси` — `assert.match` исходника по `/return wrapBridge\(registerPlugin/`, а не поведенческая проверка (`importBridge` не экспортирован). Регрессию ловит поведенческий тест `wrapBridge`/`createExternalNavigation` (симуляция прокси) и e2e на реальной композиции, поэтому гвард достаточен как страховка. Не блокирует. |
| O-02 | Info | `src/native/external-navigation.ts:188` | контракт/инкапсуляция | `wrapBridge` добавлен в публичные экспорты модуля (нужен тестам). Интерфейс порта `ExternalNavigation` не изменён — расширение модульной поверхности без изменения контракта. При желании можно не экспортировать и проверять только через `createExternalNavigation`. Не блокирует. |
| O-03 | Info | diff `3847458`; `docs/tree.yaml:1111-1118` | pipeline-artifacts (трассировка) | ИК-046 указывает только на `3847458`; промежуточные `bc4c393`/`bfc413e` (обход в `app.js`) в дереве не отражены — верно, т.к. переопределены. Публичного КП у правки нет: узел держится на ЗД-021 (ДФ-002/003). Для дефектной правки стабилизации приемлемо. |

Блокеров: 0. Мажоров: 0. Открытых `request_changes` нет.

## Трассировка

| КП / дефект | ЗД | Ключевая проверка | Статус |
|---|---|---|---|
| ДФ-002 (КП-017, link) | ЗД-021 → ИК-046 | `navigation.e2e` новый сценарий: порт не висит, тост для «Ссылки» | pass (web); реальный переход — ручная проверка на APK |
| ДФ-003 (КП-019/022/023, bank) | ЗД-021 → ИК-046 | `navigation.e2e` новый сценарий: лист CHOOSE открывается, пустое состояние | pass (web); открытие банка — ручная проверка на APK |

## Осталось (для сессии, вне роли reviewer)

1. Подтверждение на устройстве после сборки: нажатие стрелки на карточке → реальный плагин
   (браузер для «Ссылки», лист CHOOSE и переход по пакету для «Банка»). В автотестах внешние
   intent'ы не воспроизводятся (F-02) — только инструктированная ручная проверка.
2. Зачесть ДФ-002 как закрытый (`fix_commit: 3847458`, `closed_by`) в `state/stability/ИН-006.yaml` —
   действие H7, не reviewer. ДФ-003 уже `fixed` (`1f7c6a8`); корневая причина стрелки закрыта здесь.
3. `gen-views.py` / `views/ИН-006/Трассировка.md` синхронизированы коммитом `fd00ae3`.
4. Слияние `feature/in-006-sposoby-oplaty-kategorii` в `main` — за человеком.
