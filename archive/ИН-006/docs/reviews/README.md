---
type: review
initiative: ИН-006
title: 'Сводное ревью ИН-006 (G6): открытие способа оплаты, выбор приложения/банка, категории, e2e в CI'
author: reviewer
stage: G6
verdict: approve
commit: f810deb
range: 559291b..f810deb
cycles: 2
risk: high
revision: 'ADR-008 (справочник банков) @ 1f7c6a8 — см. `ЗД-020-022-028-031.md` (approve); стабилизация «О приложении» (ИК-044) @ 31fc92f — см. `ИК-044-about-version.md` (approve); самопроверка моста (ИК-045) @ 7b33212 — см. `ИК-045-about-selftest.md` (approve); правка ДФ-002/003, мост не thenable (ИК-046) @ 3847458 — см. `ИК-046-card-arrow.md` (approve); снятие отладки из «О приложении» (ИК-047) @ c4c3850 — см. `ИК-047-about-cleanup.md` (approve)'
---

# Сводное ревью ИН-006 (G6) — approve (цикл 2)

Ревью независимое, по diff `559291b..f810deb` (`f810deb`), КП-016…028,
`docs/ui/ИН-006/UI-спецификация.md`, `docs/arch/ИН-006/**` (ADR-006, contracts, architecture,
threat-model, runtime) и Handoff'ам реализации. Код не изменялся.

**Итоговый вердикт: `approve`.** Цикл 1 (`a702532`) дал `request_changes` по DEF-01/02 (Blocker),
DEF-03 (Major), DEF-04 (Minor), DEF-05 (Info). В цикле 2 все блокеры и замечания закрыты;
новых Blocker/Major нет.

## История циклов

| Цикл | Коммит | Вердикт | Что нашли |
|---|---|---|---|
| 1 | `a702532` | request_changes | DEF-01/02 Blocker, DEF-03 Major, DEF-04 Minor, DEF-05 Info |
| 2 | `f810deb` | **approve** | DEF-01/02/04/05 устранены; DEF-03 покрыт soft-исключением |
| 3 (ADR-008) | `1f7c6a8` | **approve** | Пересмотр Q002: встроенный справочник банков; DEF-03 закрыт (`1f7c6a8`); F-01/F-02 Minor, F-03/F-04 Info |

## Ревизия ADR-008 — справочник банков (цикл 3, approve)

Пересмотр Q002 (`ADR-008`, `status: accepted`) заменяет механизм режима «Банк»:
встроенный офлайн-справочник `assets/bank-directory.json`, собственный лист CHOOSE,
явный intent по пакету; `ADR-002/006/007` пересмотрены в этой части. Ревью diff
`95c1705..1f7c6a8` отражено в `ЗД-020-022-028-031.md`.

- **Вердикт: approve.** Blocker/Major нет; КП-019/022/023 проверены; ADR-008 соблюдён.
- Отклонение `src/ui/app.js:366-367` (владелец — ЗД-029) оценено как необходимое и минимальное:
  расширение контракта порта (`listBanks()`, `openBank(bankId,value)`); покрыто `navigation.e2e`.
- Замечания: **F-01** (Minor) — состояние «Загрузка» CHOOSE не реализовано (UI-спец §CHOOSE);
  **F-02** (Minor) — `<queries>`↔`bank-directory.json` не покрыты тестом соответствия;
  **F-03** (Info) — тост при `denied` для bank (унаследовано N-03); **F-04** (Info) —
  трассировка ИК-040 (ЗД-029) после правки `app.js`.
- Проверки: unit 265/0, e2e 93/0, покрытие строк 98.76 %, lint/typecheck чисто.
- ДФ-003 закрыт `1f7c6a8`; ДФ-002/004 — открыты (ждут данных с устройства).

## Стабилизация: «О приложении» — версия сборки (ИК-044, approve)

Диагностическая правка под ДФ-002/003/004: диалог «О приложении» (S1) показывает версию
сборки (`App.getInfo()`) и доступность нативного моста (`Capacitor.PluginHeaders`); fallback
«версия недоступна (web)» без падения. Ревью diff `31fc92f` (код) + `da54160` (ИК-044) —
`ИК-044-about-version.md`.

- **Вердикт: approve.** Blocker/Major нет; fallback проверен на web, e2e 95/0, unit 265/0,
  покрытие 98.76 %, lint/typecheck чисто. `parent: ЗД-028` уместен (`write_files` совпадают).
- Наблюдения Info: O-01 (контракт ЗД-028 не описывает диалог), O-02 (нативный путь — только
  инъекцией, на устройстве не подтверждён), O-03 (`package.json` 0.5.0 vs gradle 0.5.1).

## Стабилизация: «О приложении» — самопроверка моста (ИК-045, approve)

Продолжение диагностики ДФ-002/003/004: в диалоге «О приложении» (S1) появился блок
«Диагностика» — снимок среды (`getPlatform`/`isNativePlatform`/`PluginHeaders`) и кнопки,
вызывающие плагин `ExternalNavigation` напрямую (`Capacitor.Plugins.*`, минуя сервисный слой)
с показом «сырого» ответа/ошибки; в web — понятное сообщение без падения. Ревью diff
`7b33212` (код) + `aea0bd7` (ИК-045) — `ИК-045-about-selftest.md`.

- **Вердикт: approve.** Blocker/Major нет; fallback и ошибка плагина проверены в web,
  e2e 99/0, unit 265/0, покрытие 98.76 %, lint/typecheck чисто. Реквизиты не передаются и
  не логируются (TM-N3). `parent: ЗД-028` уместен (`write_files` совпадают).
- Наблюдения Info: O-01 (дублирование `errorText`), O-02 (нативный путь — только подменой),
  O-03 (трассировка ИК-045 держится на ЗД-028), O-04 (незакоммиченное `state/stability/ИН-006.yaml`).

## Стабилизация: корень ДФ-002/003 — мост не thenable (ИК-046, approve)

Корневая правка дефектов стабилизации ДФ-002/003: `importBridge`/`createExternalNavigation` (`async`)
возвращали прокси `registerPlugin` напрямую; у прокси `then` — обёртка метода плагина, поэтому
async-промис «усыновлял» его и **никогда не завершался** (`PaymentOpener.open` висел → стрелка на
карточке «молчала»). Введён `wrapBridge` (адаптер из обычных методов, без `then`); контракт порта
`ExternalNavigation` не изменён. Ревью diff `36dd70c..0ba3027` (`3847458` код/тесты + `0ba3027`
ИК-046) — `ИК-046-card-arrow.md`.

- **Вердикт: approve.** Blocker/Major нет; КП-017 (link) и КП-019/022/023 (bank) на пути моста
  проверены; прочие экраны целы. `parent: ЗД-021` уместен (`write_files` содержат
  `src/native/external-navigation.ts`). Механизм thenable подтверждён по исходнику `@capacitor/core`.
- Проверки: unit 268/0, e2e 100/0 (целевой сценарий ДФ-002/003 — pass), покрытие строк 98.95 %,
  lint/typecheck чисто.
- Наблюдения Info: O-01 (гвард `importBridge` — регрессия ловится поведенческим тестом), O-02
  (`wrapBridge` в экспортах модуля), O-03 (промежуточные коммиты `bc4c393`/`bfc413e`
  переопределены `3847458`).
- ДФ-002 закрывается этой правкой (`fix_commit: 3847458`); подтверждение на APK — за заказчиком.

## Стабилизация: снятие отладки из «О приложении» (ИК-047, approve)

Обратная сторона диагностики ДФ-002/003/004: после переноса проверки моста в ручную инструкцию
заказчика (`customer/guides/android-diagnostics.md`) и корневой правки `3847458` отладочный блок
«Диагностика» и строка «Нативный мост» удалены из диалога «О приложении» (S1) как лишние.
Диалог сохранён: название + версия/сборка (`App.getInfo()`), fallback «версия недоступна (web)»
без падения. Удалены мёртвый код (`createNativeDiagnostics`, `hasNativeNavigationBridge`,
`ctx.diagnostics`, `DIAG_LABELS`, `errorText`/`stringifyRaw`/`rawSummary`, `diagnosticsEnvMarkup`,
`runDiagnostic`) и стили `.mm-diag*`, `.mm-about__bridge`. Ревью diff `c4c3850` (код/тесты) +
`0d985b4` (ИК-047) — `ИК-047-about-cleanup.md`.

- **Вердикт: approve.** Blocker/Major нет; удаление полное, иных вызовов `ctx.diagnostics` в `src/`
  не осталось (`git grep` = 0); прочие экраны целы. `parent: ЗД-028` уместен (по прецеденту ИК-044/045).
- Проверки: unit 268/0, e2e (`tests/ui`) 96/0, c8-покрытие строк 98.95 % / ветвей 94.17 % (≥ 70 %), lint/typecheck/build чисто.
- Наблюдения Info: O-01 (обёртка `{ info }` в `aboutBuild` избыточна), O-02 (`src/ui/app.js` — владелец ЗД-029,
  не отражён в `write_files` ЗД-028), O-03 (узел ИК указывает только коммит кода), O-04 (`android-diagnostics.md`
  §124-125 предлагает снова сделать in-app индикатор; шаги гайда рабочей самодостаточны).

## Вердикты по ЗД (итог цикла 2)

| ЗД | Тема | Вердикт | Отчёт |
|---|---|---|---|
| ЗД-019 | Схема v3 `name_key`, миграция v2→v3 | approve | `ЗД-019-020.md` |
| ЗД-020 | Доменные типы и валидация | approve | `ЗД-019-020.md` |
| ЗД-021 | Нативный мост, `<queries>`, package visibility | **approve** | `ЗД-021-022.md` |
| ЗД-022 | `PaymentOpener`, формат deep link банка (F-03) | **approve** | `ЗД-021-022.md` |
| ЗД-023 | Репозитории `rename`/`remove`, счётчики | approve | `ЗД-023-025.md` |
| ЗД-024 | `CategoryService` rename/remove/listWithCounts | **approve** | `ЗД-023-025.md` |
| ЗД-025 | `AccountService` `payment_value` режима app | approve | `ЗД-023-025.md` |
| ЗД-026 | UI S5, D4, D5 | approve | `ЗД-026-029.md` |
| ЗД-027 | UI S2/S3 поле «Приложение», лист PICK | approve | `ЗД-026-029.md` |
| ЗД-028 | UI S1, кнопка-стрелка, системный chooser банка | **approve** | `ЗД-026-029.md` |
| ЗД-029 | Интеграция UI (app.js, роутер S5) | approve | `ЗД-026-029.md` |
| ЗД-030 | CI: шаг Playwright e2e | approve | `ЗД-030.md` |

> Ревизия ADR-008 (цикл 3): ЗД-021/ЗД-022 (механизм банка), ЗД-028 (CHOOSE) и новый ЗД-031
> пересмотрены и повторно приняты — см. `ЗД-020-022-028-031.md`.

## Дефекты цикла 1 — статус

| id | Severity | Суть | Статус | Evidence |
|---|---|---|---|---|
| **DEF-01** | Blocker (high) | Режим «Банк»: `open('bank')` выполнял переход и открывал «мёртвый» HTML-лист CHOOSE (`onSelect: () => {}`) | **закрыт** | `f7d1de5`: `home.js:474-490` — один `openPayment`, HTML-лист удалён; ADR-006 §6 |
| **DEF-02** | Blocker (high) | Формат `bank://…` + предпроверка `queryIntentActivities` → ложный `no-handler`; нерабочая схема | **закрыт** | `7259a33`: `openBank` без предпроверки, `createChooser`, `ClipData`, `ActivityNotFoundException`→`no-handler`; манифест без `ACTION_VIEW` |
| **DEF-03** | Major (medium) | Soft-контроль `FLAG_SECURE` не оформлен | **закрыт** (soft) | `customer/decisions/ИН-006-FLAG_SECURE-exception.md` — `status: approved`, подписи Security Champion + PO |
| **DEF-04** | Minor (low) | `CategoryService.create` без проверки уникальности | **закрыт** | `926a553`: `create` передаёт существующие имена (как `rename`); тест DEF-04 |
| **DEF-05** | Info | Лист CHOOSE заполнялся всеми launcher-приложениями | **закрыт** | `f7d1de5`: `choose-sheet.js` удалён, `listBankApps` удалён; CHOOSE = системный chooser ОС |

Blocker: 0. Major: 0. Блокирующих замечаний нет (наблюдение N-03 — Minor, не блокирует).
Проверка DEF-03: запись содержит `hitl: H4b`,
`status: approved`, дословный ответ заказчика, остаточный риск (средний), компенсирующие контроли,
срок пересмотра (2027-03-02), подписи Security Champion и PO — соответствует условию H4b F-05.

## Проверки (независимо, на `f810deb`)

- Unit: `npm test` — **256 passed / 0 fail**.
- E2E: `npm run test:e2e` (Playwright/Chromium) — **90 passed / 0 fail**.
- Покрытие: `npm run test:coverage` — **строк 98.82 %** (≥ 70 %), ветвей 94.1 %, функций 96.49 %.
- `npm run lint` (`eslint src tests`) — чисто. `npm run typecheck` (`tsc --noEmit`) — чисто.
- Java-плагин не компилировался, Android SDK/эмулятор недоступны: внешние intent'ы и системный
  chooser в автоматических тестах **не воспроизводятся** (F-02) — только инструктированная ручная
  проверка на устройстве. Это ограничение сохраняется (см. «Осталось»).

## Безопасность (threat-model ИН-006)

- F-04/TM-N8: `<queries>` узкий (только `ACTION_MAIN`/`CATEGORY_LAUNCHER` для листа PICK);
  `QUERY_ALL_PACKAGES` не запрашивается; `allowBackup="false"`, `usesCleartextTraffic="false"`;
  логирования реквизитов нет (проверено: `grep` по `src/` и тесты `TM-N3`). **OK.**
- Режим «Банк» не опирается на package visibility (ADR-006): scheme `bank` в `<queries>` не
  объявляется, предпроверка видимости отсутствует. **OK.**
- F-08: id приложения = имя пакета; запуск — явный intent (`getLaunchIntentForPackage`). **OK.**
- Секретов и новых high/critical результатов в diff нет (`559291b..f810deb`); новые зависимости
  не добавлены.
- **TM-N7 (перехват реквизита неявным intent'ом, средний).** Правка механизма (G6) изменила картину
  (нет предпроверки; реквизит дополнительно в `ClipData`/буфере) — `threat-model.md §3/§6/§7` прямо
  требует **переподтверждения** Security Champion на H4b/G6. Запись о переподтверждении в
  `customer/decisions/` **отсутствует** (soft-исключение покрывает только `FLAG_SECURE`). Не блокер
  кода (решение HITL), вынесено в «Осталось».

## Трассировка КП-016…028 → ЗД → тесты (цикл 2)

| КП | ЗД | Ключевой тест | Статус |
|---|---|---|---|
| КП-016 | 022, 028 | `payment-opener.test.ts` (диспетчер), `navigation.e2e` КП-016 | pass |
| КП-017 | 021, 022, 028 | `payment-opener.test.ts` link, `home.e2e` КП-017 | pass |
| КП-018 | 021, 022, 028 | `payment-opener.test.ts` app, `home.e2e` КП-018 | pass |
| КП-019 | 021, 022, 028 | `home.e2e` КП-019/КП-022 (chooser одним вызовом), `external-navigation.test.ts` DEF-02 | pass |
| КП-020 | 021, 022, 027 | `account-form.e2e` КП-020, `external-navigation.test.ts` | pass |
| КП-021 | 020, 025, 027 | `account-service.test.ts` КП-021, `account-form.e2e` КП-021 | pass |
| КП-022 | 021, 022 | `payment-opener.test.ts` F-03 (формат), `home.e2e` КП-019/022 | pass в web-моке; на устройстве — ручная проверка |
| КП-023 | 021, 022, 028 | `home.e2e` КП-023/DEF-01 (тост `no-handler`), `external-navigation.test.ts` DEF-02 | pass |
| КП-024 | 019, 020, 023, 024, 026, 029 | `migration-v3.test.ts`, `category-service.test.ts`, `categories.e2e` КП-024 | pass |
| КП-025 | 023, 024, 026 | `category-service.test.ts`, `repositories.test.ts`, `categories.e2e` КП-025 | pass |
| КП-026 | 023, 024, 026 | `category-service.test.ts`, `categories.e2e` КП-026 | pass |
| КП-027 | 030 | `ci.yml` job quality (шаг e2e) | pass |
| КП-028 | 029, 030 | `navigation.e2e` КП-028 | pass |

> Ревизия ADR-008 (цикл 3): актуальные тесты КП-019/КП-022/КП-023 — `ЗД-020-022-028-031.md`
> (CHOOSE из справочника, `choose`/`openBank(bankId,value)`, пусто/«нет в списке»), а не
> системный chooser ОС.

## Условия H4b (F-01…F-08)

| id | Статус |
|---|---|
| F-01 уникальность кириллицей | закрыто (`CATEGORY.name_key` + `ux_category_key`, дедупликация в миграции) |
| F-02 мок моста | закрыто (порт `ExternalNavigation` + моки; внешние intent — ручная проверка) |
| F-03 формат deep link банка | **закрыто по существу**: `ACTION_VIEW` + `bank://pay?requisite=` + chooser без предпроверки (ADR-006) |
| F-04 контроли безопасности | закрыто (`<queries>`, `allowBackup=false`, без логов) |
| F-05 soft `FLAG_SECURE` | **закрыто** soft-исключением с подписями |
| F-06 единый владелец транзакции | закрыто (`CategoryRepository.remove`) |
| F-07 миграция с дублями | закрыто (`migration-v3.test.ts`, атомарность) |
| F-08 id = имя пакета | закрыто |

## Наблюдения (не блокируют, цикл 2)

- **N-01 (Info, трассировка).** `f7d1de5` (ИК-039/ЗД-028) изменил `tests/ui/navigation.e2e.spec.ts`,
  который входит в `write_files` ЗД-029; узел ИК-040 по-прежнему указывает на `1ff38e3`. Поведение и
  тесты корректны; при желании уточнить привязку ИК-040. Отмечено и в handoff implementer.
- **N-02 (Info, комментарии).** Устаревшие упоминания CHOOSE как листа приложения остались в
  комментариях `src/ui/app.js:24,450` и в `ui_refs: sheet:choose-bank` узла ЗД-028. На поведение не
  влияет (CHOOSE = системный chooser, ADR-006).
- **N-03 (Minor, UX-текст, не блокирует).** `home.js:481-485`: для `method === 'bank'` любой неуспех,
  кроме `not-configured`, показывает тост «Реквизит скопирован…». Тост точен для
  `no-handler` (`ActivityNotFoundException`, реквизит уже в буфере), но может быть неточен для
  `denied` (сбой JS-моста — `NativeExternalNavigation.open` → `denied`, буфер мог не заполниться).
  Состояние `denied` для банка в UI-спецификации не задано; рекомендуется либо уточнить текст для
  `denied`, либо развести причины. Целостность и устойчивость (приложение не падает) не нарушены.

## Осталось (для сессии, вне роли reviewer)

1. **TM-N7:** переподтверждение остаточного риска Security Champion на H4b/G6 (`threat-model.md
   §3/§6/§7`) — записи в `customer/decisions/` нет.
2. **ADR-006** имеет `status: proposed` — требуется принятие на H4b (Delivery Lead).
3. Сформировать evidence-бандл G6 `state/evidence/ИН-006/<commit>/g6.yaml` и machine-вердикт
   `scripts/gate-verify.py G6` (в `state/gates/ИН-006/` файла G6 нет).
4. Ручная проверка внешних переходов на устройстве (F-02): chooser банка, `no-handler`, вставка из
   буфера — только инструктированно, в автотестах не воспроизводится.

## Примечания по диапазону ревью

- ЗД-030 (CI e2e) реализован коммитом `1d8cc68`, который является предком базы `559291b` (работа G5).
  В diff `559291b..f810deb` `.github/workflows/ci.yml` не попадает; проверен чтением на HEAD и
  прогоном e2e. Не дефект.
- Архитектурные документы (`adr/006`, `contracts`, `architecture`, `threat-model`, `runtime`) и
  UI-спецификация синхронизированы правками `9833c74`, `c16a16e`; узел ЗД-028 приведён к ADR-006
  (`f810deb`).
