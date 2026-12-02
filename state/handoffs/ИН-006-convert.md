# Handoff: convert ГР-004 → ИН-006 (money-mind)

## Выполнено
- `docs/tree.yaml`: узел `ИН-006` (`status: planned`, `depends_on: [ИН-004, ИН-001]`, `source: [НК-010…НК-014]`, scope по 5 НК).
- `docs/initiatives/index.md`: строка ИН-006 и узел в mermaid.
- `state/accumulator.yaml`: НК-010…НК-014 → `converted`, `converted_to: ИН-006`; `groups[ГР-004]` → `approved`, `converted_to: ИН-006`.

## Решения
- Состав ИН-006 по H5 (`customer/decisions/ИН-006-H5.md`); НК-011/012/013 переназначены из ИН-005.
- `depends_on: [ИН-004, ИН-001]` (оба archived); `supersedes: []`.

## Проверки
- grep: ИН-006 в tree.yaml и index.md; `converted_to: ИН-006` у 5 НК и ГР-004; `new`/`grouped` не осталось.
- `gen-views --check` — НЕ подтверждён сабагентом (нет shell в рантайме); выполняет project-manager.

## Осталось
- `python3 scripts/gen-views.py projects/money-mind` + `--check` (main session).
- Разблокировка потока 1 (`understanding`) для ИН-006; открытые вопросы H5 — в интервью.

## Ограничения
- Запись только в `docs/tree.yaml`, `docs/initiatives/index.md`, `state/accumulator.yaml`; `run.json` не менялся; узлы требований не создавались.

## Для следующего шага
- `project-manager`: gen-views, коммит, затем старт ИН-006 (поток 1).
