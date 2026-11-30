# Handoff: ИН-001 / implementation / fix ДФ-001, ДФ-002 (H6-r1)

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-006 / ИК-006 — fix ДФ-001, ДФ-002  **TESTS:** added 1 (e2e), passed 22/22  **BUILD:** ok  **COVERAGE:** not_measured
**COMMIT:** 3c0b11e (fix), a4ab9bb (узел ИК-006)
**CHANGED:** `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`, `docs/tree.yaml`

## ДФ-001 / ДФ-002 → что изменено
- **Корневая причина (одна):** контейнер `[data-block="list"]` не имел вертикальных промежутков; в прототипе было `display:grid;gap:12px` (`prototype/index.html:147`), в реализации ЗД-006 потеряно.
- Измерено в браузере **до**: `.mm-month → .mm-cards` = 0 px (ДФ-002), `.mm-cards → кнопка «Отобразить подтверждённые»` = 0 px (ДФ-001); app-bar → `.mm-month` = 16 px (не дефект).
- Правка `src/ui/styles/home.css`: `[data-block="list"] { display: grid; gap: var(--space-3); }`. После: 12 px / 12 px.
- Только вёрстка S1; смысл/поведение/контракт не менялись.

## Выполнено
- CSS-правка вертикального шага на токене ДС (`--space-3`).
- `tests/ui/home.e2e.spec.ts`: регрессионный e2e (порог ≥ 8 px, реальный браузер).
- `docs/tree.yaml`: `ИК-006` → `commit: 3c0b11e`.

## Решения
- CSS-only: nginx монтирует `src/ui` read-only, CSS грузится отдельными файлами — правка жива без пересборки.
- Значение — токен `--space-3` (12 px).

## Проверки
- `docker compose -f infra/compose.local.yaml up -d web` → ok, `http://localhost:8081/` (контейнер оставлен запущенным).
- Замеры Playwright/Chromium: 0/0 → 12/12 px. `npm run test:e2e` → 22 passed.
- `npm run lint` ok; `typecheck` ok; `build` ok; `gen-views.py --check` → OK (76 узлов).

## Осталось
- Повторная локальная приёмка — `ИН-001-H6-r2.md` (вне роли).
- Уточнение UI-спецификации §7 (раскладка списка) не внесено: `docs/ui/**` вне зоны записи `implementer` → при необходимости роль `solution-ui`.

## Ограничения
- Контракт/КП/UI-смысл/архитектура не менялись; секреты не читались; `git push` не выполнялся.
- Покрытие не измерялось (правка — CSS).

## Для следующего шага
- Reviewer: diff `3c0b11e`. Сессия: H6-r2 на `http://localhost:8081/`.
