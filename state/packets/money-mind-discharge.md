# Task Packet: money-mind / discharge / accumulator (режим `group`)

## Цель
Подготовить разрядку накопителя к H5: сгруппировать `triaged`-записи НК-001…НК-009 по общности результата и предложить будущие ИН (черновые title, `source: [НК-...]`, `depends_on`) — без создания ИН (создание только после H5 approve).

## Входы (читать только это)
- `projects/money-mind/state/accumulator.yaml` — все `items`, `groups` (ГР-002, ГР-003, ГР-004 + НК-001 без группы)
- `projects/money-mind/archive/index.md` — сверка «не было ли уже такого» (supersedes / dropped)
- `projects/money-mind/docs/tree.yaml` — узлы ИН-001 `archived`, ИН-002 `planned`
- `projects/money-mind/docs/initiatives/index.md`

## Бюджет
- Файлов: 4, строк: 900, проходов исследования: 1, планов: 1.
- Вне бюджета — BLOCKED с вопросом, без чтения остального проекта.

## Выход
- Обновлённые `groups[].status`/`proposed_initiative` и note в `state/accumulator.yaml` (для каждой группы — предлагаемая будущая ИН: рабочее название, `source` из НК, зависимости между группами/ИН).
- Точный перечень для H5: сколько новых ИН предлагается, какие НК в каждой, порядок/зависимости, открытые вопросы для PO (например, теги vs категории — НК-003).
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/state/accumulator.yaml` (только `groups` и `items.status/group_id/note`).
- Новые ИН **не** создавать: `tree.yaml` / `docs/initiatives/index.md` не править (convert — после H5).

## Критерий приёмки шага
- Каждая `triaged`-запись отнесена к группе или мотивированно оставлена без группы (`group_id: null`).
- Для каждой группы определён результат и предлагаемое имя будущей ИН; сверка с архивом выполнена.
- Список готов к постановке H5 (PO); ИН не созданы.
