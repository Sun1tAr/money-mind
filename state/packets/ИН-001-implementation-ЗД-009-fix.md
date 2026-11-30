# Task Packet: ИН-001 / ЗД-009 (fix по ревью G6 — B-2, CI-часть)

## Роль
Исполняет `cicd` (зона записи: `.github/**`, `infra/**`, `docs/ci/**`, `customer/guides/**`).

## Цель
Устранить CI-часть замечания **B-2** из `docs/reviews/ИН-001/ЗД-008.md`: тестовые скрипты
используют `node --test --experimental-strip-types` (нужен Node ≥ 22.6), а CI фиксирует
`NODE_VERSION: "20"` → шаг тестов упадёт. Согласовать версию Node в CI.

## Входы (читать только это)
- `docs/reviews/ИН-001/ЗД-008.md` — B-2. `docs/reviews/ИН-001/ЗД-009.md` — F-1…F-5.
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `package.json` (`engines.node`).

## Бюджет
- 1 проход, ≤6 файлов, ≤500 строк; вне бюджета — `BLOCKED`.

## Выход
- `.github/workflows/ci.yml`: `NODE_VERSION` → `"22"` (или LTS ≥ 22.6), согласовано с `package.json`
  `engines.node` и `runtime.md §2`; при необходимости — установка Node через `actions/setup-node`.
- `docs/ci/pipeline.yaml`: версия Node приведена в соответствие.
- Handoff по форме skill `lean-context` с точным коммитом.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/docs/ci/**`.

## Критерий приёмки шага
- Версия Node в CI совместима со скриптами тестов (`--experimental-strip-types`); YAML валиден.
- Секретов в файлах нет (только имена).
