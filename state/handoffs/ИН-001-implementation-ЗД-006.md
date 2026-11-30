# Handoff: ИН-001 / implementation / ЗД-006

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-006  **TESTS:** added 13 e2e, passed 13/13 (реальный браузер) + регрессия 70/70  **BUILD:** ok (browser, Node 22.20)
**COVERAGE:** not_measured (сквозные e2e; покрытие `src/ui` не измерялось)
**COMMIT:** 47c1cf5 (код+тесты), ed3bb5b (узел ИК-006)
**CHANGED:** `src/ui/index.html`, `src/ui/app.js`, `src/ui/screens/home.js`, `src/ui/styles/app.css`, `src/ui/styles/home.css`, `src/ui/ds/{tokens.css,components.css,ds.js,assets/icons.svg}`, `tests/ui/home.e2e.spec.ts`, `docs/tree.yaml`

## Выполнено
- Каркас web-UI (`index.html`, `app.js`): роутер S1..S4 (`#/`, `#/new`, `#/edit/:id`, `#/done`), точка `#app`, композиция сервисов, браузерное in-memory хранилище по контрактам §4. Экраны S2..S4 регистрируются `createApp(...).register(...)` — зона ЗД-007.
- Экран S1 (`screens/home.js`): список карточек по возрастанию `planDay`; карточка (название, сумма со знаком, гиперссылка при наличии, круглая кнопка подтверждения); цвет по типу/состоянию; метки «Оплачено»/«Получено»; кнопка «Отобразить подтверждённые» со счётчиком; состояния загрузка/пусто/ошибка/всё подтверждено; тост. Данные — через реальные `MonthViewService.build` и `ConfirmationService.confirm`.
- Стили (`app.css`, `home.css`) — только токены/классы ДС B⁴e Старт.
- E2E (`tests/ui/home.e2e.spec.ts`, Playwright/Chromium): КП-001…КП-009 (13 тестов) + состояния S1 + консоль без ошибок. Прогон по HTTP.
- Узел `ИК-006` (parent `ЗД-006`, commit `47c1cf5`).

## Решения
- Проверка в реальном браузере без подмены DOM: статический сервер в тесте (Node `http`) отдаёт модули проекта, снимая типы с `.ts` через `node:module.stripTypeScriptTypes`; UI использует настоящие `src/services/*.ts`.
- Хранилище: до ЗД-008 — браузерное in-memory, реализующее контракты §4 (идемпотентный upsert, каскад). Точки подстановки `window.__MM_REPOSITORIES__`, `__MM_SEED__`, `__MM_NOW__`. «Ошибка» проверена отказывающим репозиторием на границе контракта.
- ДС скопирована из `Brand/Design/start/` в `src/ui/ds/` (4 файла). Внешний Google Fonts убран (инвариант «0 сетевых операций»).
- Новых зависимостей в репозиторий не вносил; `@playwright/test` — транзиентно. Секреты не читались; `git push` не выполнялся.

## Проверки
- `npx playwright test tests/ui/home.e2e.spec.ts` — 13 passed (реальный Chromium).
- `node --test` (весь проект) — 70 passed, 0 failed.
- `docs/tree.yaml` парсится, `ИК-006` присутствует. `git status` — чисто.

## Осталось
- ЗД-008/009: сборка web-части (`npm run build`, `@playwright/test` как devDependency, скрипт `test:e2e`), `webDir`/DS-раздача. Покрытие `src/ui` не измерялось — при требовании G6 нужен инструмент покрытия фронтенда.

## Ограничения
- Контракт §4/§5, КП, UI-спецификация, архитектура не менялись. Период/данные в тесте фиксированы (`2026-11`) для детерминизма.

## Для следующего шага
- Reviewer: diff `47c1cf5`, КП-001…КП-009, `UI-спецификация §3–§5`, `api/contracts.md §5`.
