# Task Packet: ИН-003 / implementation / ЗД-016

## Цель
ЗД-016 (гарантия неизменности модели данных) — подтвердить/обеспечить, что модель `ACCOUNT`/`CONFIRMATION` и `schema_version` не изменились, и покрыть КП-009.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-016, РШ-017, ТР-009, КП-009
- `projects/money-mind/docs/arch/ИН-003/data-model.md`, `architecture.md` §6
- `projects/money-mind/src/data/**` (schema/migrations), `tests/data/**`

## Бюджет
- Файлов: 6, строк: 700, проходов: 1, планов: 1.

## Выход
- Тест/проверка неизменности схемы (schema diff пуст, `schema_version` = 1) по КП-009; узел ИК; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-009 покрыт; доказано отсутствие изменений модели данных/миграций; тесты зелёные.
