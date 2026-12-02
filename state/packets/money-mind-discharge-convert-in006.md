# Task Packet: разрядка накопителя / convert (money-mind)

## Цель
По утверждённому H5 создать ИН-006 `planned` в дереве и индексе; перевести записи НК-010…НК-014 в `converted`; зафиксировать группу ГР-004 как `approved`.

## Контекст
- H5 approve: `customer/decisions/ИН-006-H5.md` (PO, 2026-12-02). Состав — группа ГР-004: НК-010, НК-011, НК-012, НК-013, НК-014.
- Название ИН-006: «Способы оплаты: открытие по стрелке, выбор приложения и банка; управление категориями; e2e в CI».
- `depends_on: [ИН-004, ИН-001]` (оба archived).
- НК-011/НК-012/НК-013 переназначаются из ИН-005 в ИН-006 (решение PO).

## Входы (читать только это)
- `state/accumulator.yaml` — записи НК-010…НК-014, группа ГР-004
- `docs/tree.yaml` — узлы ИН-001…ИН-005 (образец структуры ИН)
- `docs/initiatives/index.md` — таблица и mermaid
- `customer/decisions/ИН-006-H5.md`

## Выход
- Узел `ИН-006` в `docs/tree.yaml`: `type: ИН`, `title`, `status: planned`, `depends_on: [ИН-004, ИН-001]`, `supersedes: []`, `source: [НК-010, НК-011, НК-012, НК-013, НК-014]`, `project_hypothesis`, `class: normal`, `stakeholders: [заказчик]`, `scope: {in, out}`, `out_of_scope: []`.
- Строка ИН-006 в `docs/initiatives/index.md` и в mermaid-диаграмме связей.
- `state/accumulator.yaml`: НК-010…НК-014 → `status: converted`, `converted_to: ИН-006`; `groups[ГР-004].status: approved`, `converted_to: ИН-006`.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml`, `docs/initiatives/index.md`, `state/accumulator.yaml`

## Критерий приёмки шага
- ИН-006 присутствует в `tree.yaml` (`planned`) и в `index.md`; все 5 НК `converted` с `converted_to: ИН-006`; `new`/`grouped` не осталось; связи и mermaid согласованы.
