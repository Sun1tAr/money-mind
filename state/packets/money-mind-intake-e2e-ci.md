# Task Packet: НК intake (money-mind)

## Цель
Зарегистрировать входящую правку в накопителе (режим `intake`).

## Текст (дословно)
«CI не запускает Playwright e2e — регрессионная защита КП-004…007/010–012 (навигация, заголовки дней, тосты) только локально; добавить шаг e2e в CI.»

## Контекст
- Источник: reviewer (замечание G6 по ИН-003), чат, 2026-12-02.
- Активной ИН нет (run.json `idle`; ИН-003 archived). ИН-003 закрыта.
- Файлы-ориентиры: `.github/workflows/ci.yml` (job `quality`), `tests/ui/*.e2e.spec.ts`, `package.json` (`test:e2e`).

## Входы (читать только это)
- `projects/money-mind/state/accumulator.yaml`
- `projects/money-mind/docs/tree.yaml` (узлы ИН для related_initiative)

## Выход
- Запись НК-* в `state/accumulator.yaml` (`status: new`/`triaged` по тесту) с трактовкой и решением (`INCLUDE`/`NEW_INITIATIVE`/`ACCUMULATE`).
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/state/accumulator.yaml`

## Критерий приёмки шага
- Запись создана с корректным `kind`/`affects`/`related_initiative`/`status`; решение обосновано тестом AGENTS.md.
