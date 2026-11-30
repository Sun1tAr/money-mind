# Task Packet: ИН-001 / accumulator / triage (G7)

## Роль
Исполняет `accumulator`, режим `triage` (G7). Зона записи: `projects/money-mind/state/accumulator.yaml`.

## Цель
Триаж накопителя перед закрытием ИН-001: все `НК-*` с `related_initiative = ИН-001` перевести из
`status: new` в `triaged` или `dropped` (с `note`), чтобы выполнялось условие G7
`accumulator_triaged`.

## Входы (читать только это)
- `projects/money-mind/state/accumulator.yaml` — запись `НК-001` (enhancement/ui, related ИН-001,
  text: «нужно поменять иконку и название»).
- `projects/money-mind/docs/tree.yaml` — узлы ИН-001 (scope), для оценки связи.
- `projects/money-mind/archive/index.md` — сверка: не было ли такого раньше.

## Бюджет
- 1 проход, ≤4 файла, ≤500 строк.

## Выход
- `НК-001`: `status: triaged` (или `dropped`) с обоснованием в `note`; при необходимости —
  `group_id`/`affects`/`supersedes`. Запись сохраняется для будущей разрядки (H5), не удаляется.
- Handoff по форме (выполнено / решения / проверки / осталось).

## Запись
- `projects/money-mind/state/accumulator.yaml`. `git add/commit` не выполняет (коммит — за `project-manager`).

## Критерий приёмки шага
- В `state/accumulator.yaml` нет `НК-*` со `status: new` и `related_initiative: ИН-001`.
