# Task Packet: money-mind / discharge / accumulator (режим `convert`)

## Цель
H5 approve получен. Выполнить convert: создать три новые ИН `planned` из групп ГР-001/002/003 и перевести соответствующие НК в `converted`.

## Входы (читать только это)
- `projects/money-mind/state/accumulator.yaml` — `groups` (ГР-001/002/003) и `items` (НК-001…НК-009, `triaged`)
- `projects/money-mind/docs/tree.yaml` — текущие узлы (ИН-001 `archived`, ИН-002 `planned`)
- `projects/money-mind/docs/initiatives/index.md` — таблица ИН и граф связей

## Решение PO (H5-r3, дословно)
«Утвердить 3 ИН». Группы утверждены как есть: ГР-001 косметика, ГР-002 модификация, ГР-003 значительное.

## Преобразование
| Группа | Новая ИН | title | source | depends_on |
|---|---|---|---|---|
| ГР-001 | ИН-003 | Косметические правки: брендинг, подписи, порядок и навигация | [НК-001, НК-004, НК-005, НК-008] | [ИН-001] |
| ГР-002 | ИН-004 | Модификация функционала: подтверждение с суммой, теги, способы оплаты | [НК-002, НК-003, НК-006, НК-007] | [ИН-001] |
| ГР-003 | ИН-005 | Значительное изменение: связь доходов и расходов | [НК-009] | [ИН-001] |

- Каждый узел ИН: `type: ИН`, `status: planned`, `depends_on`, `supersedes: []`, `class: normal`, `stakeholders: [заказчик]`, `project_hypothesis` (из note группы), `scope.in/out`.
- Каждая НК: `status: converted`, `converted_to: <ИН-…>`.
- `groups[].status` → `converted` (или `approved` по схеме) с указанием `proposed_initiative`.

## Бюджет
- Файлов: 3, строк: 700, проходов: 1.

## Выход
- Обновлённые `docs/tree.yaml`, `docs/initiatives/index.md`, `state/accumulator.yaml`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/tree.yaml` (только узлы ИН-003/004/005).
- `projects/money-mind/docs/initiatives/index.md` (строки ИН-003/004/005 + граф).
- `projects/money-mind/state/accumulator.yaml` (items.status/converted_to, groups.status).

## Критерий приёмки шага
- В `tree.yaml` три новых узла ИН-003/004/005 (`planned`, `depends_on: [ИН-001]`, `source` из НК), без детей и ЗД.
- Все 9 НК `converted` с корректным `converted_to`; группы отмечены.
- `docs/initiatives/index.md` согласован с `tree.yaml`.
