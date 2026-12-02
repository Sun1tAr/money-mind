---
type: review
initiative: ИН-006
title: 'Ревью правки (ИК-047/ЗД-028): снятие отладочного блока «Диагностика» и строки «Нативный мост» из «О приложении»'
author: reviewer
stage: G6
verdict: approve
commit: c4c3850
range: c4c3850..0d985b4
cycles: 1
risk: high
---

# Ревью правки ИК-047 (снятие отладки из «О приложении») — approve

**DECISION: approve.** Блокеров и мажоров нет. Отладочный блок «Диагностика» и строка
«Нативный мост» удалены полностью; диалог «О приложении» (S1) сохранён (название + версия/сборка,
fallback «версия недоступна (web)»), мёртвый код и стили убраны, иных вызовов `ctx.diagnostics`
в `src/` не осталось, прочие экраны целы. `parent: ЗД-028` у ИК-047 — уместен. Замечаний уровня
Blocker/Major — 0; четыре наблюдения Info.

## Предмет

Правка обратной стороны диагностики ДФ-002/003/004: на APK проверка моста перешла на ручную
инструкцию заказчика (`customer/guides/android-diagnostics.md`, Chrome console + `adb`) и корневую
причину закрыл `3847458` (ИК-046). Встроенный в диалог отладочный инструмент стал лишним и удалён.
Проверяются коммиты:

- `c4c3850` — код и тесты (4 файла, +31/−414): `src/ui/app.js`, `src/ui/screens/home.js`,
  `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`;
- `0d985b4` — узел `ИК-047` в `docs/tree.yaml` (`parent: ЗД-028`, commit `c4c3850`).

## Существо правки

- `src/ui/screens/home.js:336-374` — `openAboutDialog({ info })` без `bridge`/`diagnostics`: удалены
  `<p class="mm-about__bridge" data-about-bridge>` («Нативный мост: …») и `<section class="mm-diag">`
  (заголовок, снимок среды, три кнопки `data-diag`, `<pre data-diag-output>`). Обработчик клика
  сведён к закрытию диалога (`home.js:363-365`); версия/сборка (`versionLine`) без изменений.
- `src/ui/screens/home.js:711-718` — в `mountHome` из `ctx.aboutBuild()` берётся только `info`;
  `openAboutDialog({ info })`; `ctx.diagnostics` не передаётся.
- `src/ui/app.js` — удалены `hasNativeNavigationBridge()` и `createNativeDiagnostics()`; `aboutBuild`
  (`app.js:409-411`) возвращает `{ info: await readAppInfo() }`; из композиции `createApp` убраны
  `const diagnostics` и ключ `diagnostics` контекста.
- `src/ui/styles/home.css:275` — раздел «О приложении» оставлен (`.mm-about__name/__version`);
  удалены `.mm-about__bridge` и весь блок `.mm-diag*`.
- `tests/ui/home.e2e.spec.ts:511-549` — удалены 4 диагностических e2e и харнесс `installRawPlugin`;
  тест версии сохранён и дополнен негативными проверками: `.mm-diag` → count 0,
  `[data-about-bridge]` → count 0; из инъекции убран `__MM_NATIVE_BRIDGE__`.

## Проверки (независимо, на `c4c3850`, HEAD `0d985b4`)

- **Unit:** `npm test` — **268 passed / 0 fail**.
- **E2E:** `npx playwright test tests/ui` (Chromium) — **96 passed / 0 fail**; прочие экраны S1–S5,
  account-form, categories, toast — целы. `home.e2e.spec.ts` — 31 passed / 0 fail, в т.ч. целевые
  «на web показывается fallback версии» и «на устройстве показываются версия и номер сборки».
- **Покрытие:** `npm run test:coverage` (c8) — строк **98.95 %**, ветвей 94.17 %, функций 97.52 % (≥ 70 %).
- **Lint:** `eslint src tests` — чисто. **Typecheck:** `tsc --noEmit` — чисто. **Build:**
  `npm run build` — `src/ui/app.bundle.js` собран, ошибок нет.
- **Отсутствие мёртвых ссылок.** `git grep` по `src/`: `diagnostics`, `createNativeDiagnostics`,
  `mm-diag`, `__MM_NATIVE_BRIDGE__`, `data-about-bridge` — **0 совпадений**. Остаточные упоминания
  `diagnostics` — только в `tests/ui/home.e2e.spec.ts:546-547` (негативные проверки отсутствия),
  исторических docs/handoffs/state и в имени гайда/архитектурного файла; в исполняемом коде вызовов
  `ctx.diagnostics` нет.
- **Контракты/тексты.** Тексты диалога (название «Money Mind», «Версия … (сборка …)», fallback
  «версия недоступна (web)») сохранены; убраны только отладочные строки. Публичный контракт
  `aboutBuild` сужен по объекту ответа внутренним кодом экрана — наружу не экспортируется как стабильный API.
- **Безопасность.** Секретов в diff нет; новых зависимостей нет; реквизиты не логируются.
  Удаление отладочного блока уменьшает поверхность (прямой вызов `Capacitor.Plugins.*` из UI убран) — `TM-N3` не затронут.

## Оценка `parent: ЗД-028`

Уместен по прецеденту ИК-044/045 (тот же диалог «О приложении», `parent: ЗД-028`). Изменённые
`src/ui/screens/home.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts` входят в `write_files`
ЗД-028 (`docs/tree.yaml:909-912`). Диф также затрагивает `src/ui/app.js` (владелец ЗД-029); узел ИК
имеет одного родителя, выбран владелец экрана — корректно и согласовано с предыдущими правками
стабилизации.

## Замечания

| id | Severity | Файл:строка | Правило | Суть и последствие |
|---|---|---|---|---|
| O-01 | Info | `src/ui/app.js:409-411` | сопровождаемость | `aboutBuild()` возвращает обёртку `{ info }`, хотя потребитель (`home.js:712-713`) использует только `info`. Обёртка — след прежнего контракта (`{ info, bridge }`); при желании можно вернуть `readAppInfo()` напрямую. Внутренний API, не блокирует. |
| O-02 | Info | `docs/tree.yaml:1119-1125`; `src/ui/app.js` | pipeline-artifacts (трассировка) | ИК-047 держится на `parent: ЗД-028`, но `write_files` ЗД-028 не включают `src/ui/app.js` (владелец ЗД-029). Как и у ИК-044/045, вторичный владелец формально не отражён; содержательных последствий нет. |
| O-03 | Info | `docs/tree.yaml:1121` | pipeline-artifacts (трассировка) | Узел ИК-047 указывает `commit: c4c3850` (код) и не ссылается на `0d985b4` (коммит узла) — обычная практика для этого проекта (ср. ИК-046). Не замечание. |
| O-04 | Info | `customer/guides/android-diagnostics.md:124-125` | customer-guides | Гайд предлагает «если понадобится — сделать сборку с индикатором доступности моста прямо в приложении»; удаляемый блок как раз и был такой индикатор. Шаги гайда (Chrome console + `adb`) остаются рабочими и самодостаточными, поэтому расхождения с текущим UI нет; предложение снова «не реализовано». Действий не требует. |

Блокеров: 0. Мажоров: 0. Открытых `request_changes` нет.

## Трассировка

| КП / дефект | ЗД | Ключевая проверка | Статус |
|---|---|---|---|
| Диалог «О приложении» S1 (версия/сборка, fallback) | ЗД-028 → ИК-047 | `home.e2e`: web-fallback + device-версия; негатив `.mm-diag`/`[data-about-bridge]` = 0 | pass |
| ДФ-002/003/004 (мост) | ЗД-021/ЗД-029 → ИК-046 | корневая причина закрыта `3847458`; отладочный блок снят как лишний | вне предмета этой правки |

## Осталось (для сессии, вне роли reviewer)

1. Подтверждение на устройстве после сборки — по `customer/guides/android-diagnostics.md`, вне ревью кода.
2. Слияние `feature/in-006-sposoby-oplaty-kategorii` в `main` — за человеком.
3. Обновить строку `revision` и раздел стабилизации в `docs/reviews/ИН-006/README.md` (сделано в этом шаге).
