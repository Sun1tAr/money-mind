# Task Packet: ИН-002 / accumulator / triage (G7)

## Цель
Триаж накопителя на G7 по ИН-002 и фиксация отложенных находок ревью.

## Действия
1. Триаж: убедиться, что нет НК с `related_initiative = ИН-002` в статусе `new` (ожидается: НК по ИН-002 нет; все НК — `converted`).
2. Intake + triage двух отложенных находок ревью G6 ИН-002 (не блокеры):
   - **F-1 (ЗД-005):** урезанное представление уведомления на **заблокированном экране** (`publicBody`/`setPublicVersion`) не реализовано нативно — область будущей ИН.
   - **ЗД-011:** не покрыта ветка `database ?? DEVICE_DATABASE` (тест всегда передаёт `{database}`).
   Каждой — запись `НК-*` (`kind: enhancement`/`bug`, `affects`, `related_initiative: ИН-002`), затем статус `triaged` (не `new`).

## Входы (читать только это)
- `state/accumulator.yaml`; `docs/reviews/ИН-002/ЗД-005.md`, `ЗД-011.md`; `DTS-04-Issue-5.md`.
- Skill `accumulator`, `triage-changes`.

## Бюджет
≤ 4 файла, ≤ 400 строк, 1 проход.

## Выход
- Обновлённый `state/accumulator.yaml` (новые НК — `triaged`; нет `new` по ИН-002). Handoff.

## Разрешённая запись
- `projects/money-mind/state/accumulator.yaml`.

## Критерий приёмки шага
- Нет НК с `related_initiative=ИН-002` в статусе `new`; отложенные находки зафиксированы (`triaged`) либо обоснованно отклонены (`dropped` с `note`).
