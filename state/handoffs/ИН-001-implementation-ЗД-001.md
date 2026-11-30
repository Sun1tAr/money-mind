# Handoff: ИН-001 / implementation / ЗД-001

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-001  **TESTS:** added 19 / passed 19  **BUILD:** n/a (тулчейн проекта ещё не создан)  **COVERAGE:** 100% lines (validation.ts), 93.75% branches
**COMMIT:** 023feb6 (impl) + 34cf2e7 (запись ИК-001)
**CHANGED:** `src/domain/types.ts`, `src/domain/validation.ts`, `tests/domain/validation.test.ts`, `docs/tree.yaml`

## Выполнено
- `src/domain/types.ts` — `AccountType`, `Account`, `Confirmation`, `Occurrence`, `FieldError`, `AppError` по `api/contracts.md §2, §5, §6`.
- `src/domain/validation.ts` — `validate(input: unknown): FieldError[]` по `api/contracts.md §3`; принимает «сырые» значения формы (число или числовая строка).
- `tests/domain/validation.test.ts` — 19 тестов КП-010: позитив, негатив, границы (`0`, `32`, пусто/пробел, не-http ссылка, 1/31, 80/81).
- Узел `ИК-001` (`parent: ЗД-001`, `commit: 023feb6`, `test_refs`, `sbom_ref: null`) добавлен в `docs/tree.yaml`.
- Коммиты в `feature/in-001-scheta-i-glavnyy-ekran`.

## Решения
- Все правила §3 с заданными текстами: `title` непустое ≤ 80 → T-55; `amountMinor` целое ≥ 0 → T-56; `planDay`/`dueDay` 1..31 → T-57; `link` пусто ИЛИ абсолютный `http(s)` (allow-list схем закрывает TM-I4: `javascript:`, `data:`, `ftp:`, относительные — отклоняются).
- Ошибка `link` не блокирует прочие поля; все ошибки собираются сразу, порядок полей стабилен; введённые значения не мутируются.
- `type` сообщений не порождает (§3 «—»); `description` — по §3 «—» (лимит ≤ 300 — атрибут `maxlength` формы).
- `FieldError.field` — доменное имя (camelCase); маппинг на `name` инпутов — за UI-слоем (ЗД-007).
- Инструментовка без внешних зависимостей: Node ≥ 22.18 (нативный type-stripping) + встроенный `node:test`. Корневой `package.json`/`tsconfig` не создавались (зона записи `src/**`, `tests/**`; корневой манифест — ЗД-008).

## Проверки
- Unit: **19 passed, 0 failed** (`node --test --experimental-test-coverage tests/domain/validation.test.ts`).
- Покрытие: **100 % строк / 93.75 % ветвей / 100 % функций** (порог ≥ 70 %).
- Typecheck: **ok** (`tsc --noEmit --strict`, типы из временной папки; зависимости в репозиторий не добавлялись).
- Lint/сборка: не запускались — тулчейн проекта ещё не создан.

## Осталось
- Перегенерировать представления `gen-views.py` (вне зоны записи роли) — за сессией.
- `sbom_ref = null`: SBOM формирует CI/ЗД-009.
- `run.json.tasks["ЗД-001"].commit` — за сессией.

## Ограничения
- Публичный контракт и КП не менялись; архитектура/UI не затронуты; секреты не читались. За пределы `src/**`, `tests/**`, `docs/tree.yaml` запись не выходила.

## Для следующего шага
- Reviewer: diff коммитов `023feb6`, `34cf2e7`, КП-010, `api/contracts.md §3`. Спорное для независимой оценки — трактовка «—» для `type`/`description` и текст T-55 для нарушения ≤ 80.
