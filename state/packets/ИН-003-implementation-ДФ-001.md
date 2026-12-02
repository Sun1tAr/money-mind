# Task Packet: ИН-003 / implementation / ДФ-001 (fix CI audit)

## Цель
Устранить дефект ДФ-001: CI-шаг `npm audit --audit-level=high` падает (2 high: `tar` через `@capacitor/cli`). Сделать `npm audit --audit-level=high` зелёным без ломающих изменений, не ухудшив поставку.

## Входы (читать только это)
- `projects/money-mind/state/stability/ИН-003.yaml` — ДФ-001
- `projects/money-mind/package.json`, `package-lock.json`
- `projects/money-mind/.github/workflows/ci.yml` (шаг audit)
- Вывод `npm audit --audit-level=high` (в ДФ-001)

## Бюджет
- Файлов: 4, строк: 300, проходов: 1.

## Выход
- `npm audit --audit-level=high` → exit 0 (без `--force`/ломающих мажоров, если возможно; иначе — обосновать и вынести решение).
- `npm test`/`lint`/`typecheck`/`build` зелёные; поставка не ухудшена.
- Handoff с фактическим `npm audit --audit-level=high` и `npm audit --omit=dev`.

## Запись
- `projects/money-mind/package.json`, `projects/money-mind/package-lock.json` (при необходимости).

## Критерий приёмки шага
- `npm audit --audit-level=high` = 0 (exit 0); тесты/сборка зелёные; прод-аудит = 0.
