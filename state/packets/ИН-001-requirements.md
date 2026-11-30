# Task Packet: ИН-001 / requirements

## Цель
Развернуть согласованное ТЗ ИН-001 в дерево требований: бизнес-цели (БЦ), сценарии (СЦ),
требования (ТР) с НФТ и security, критерии приёмки (КП, Gherkin, executable) — в `docs/tree.yaml`
под инициативой ИН-001; подготовить полную трассировку ТЗ → ТР → КП.

## Входы (читать только это)
- `docs/initiatives/ИН-001/ТЗ.md` — согласованное ТЗ (H2 approved).
- `docs/initiatives/ИН-001/readers.md` — обратный перевод (H3 approved), подтверждённые смыслы и добавления.
- `docs/tree.yaml` — только узел `ИН-001` (title, scope.in/out, class, stakeholders).
- `customer/decisions/ИН-001-H2a-answers.md` — ответы Q001..Q004.
- `customer/decisions/project-cicd-requirement.md` — CI-требование (трассировать на `cicd`/G5).

## Бюджет
- Файлов: 5, строк: 900, проходов исследования: 1, планов: 1.
- Вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- Узлы в `docs/tree.yaml` под `parent` ИН-001: БЦ (с `metric`, `evidence`), СЦ (`actor`, `flow[]`,
  `evidence`), ТР (`text`, `nfr[]`, `security{assets,controls}`, `evidence`), КП (`dsl` Gherkin,
  `executable: true`). Id `<КОД>-<NNN>` сквозной по проекту; схема `b4e/tree@2`; все схемы — Mermaid.
- Трассировка: каждое ТЗ-требование покрыто ТР и КП; CI-требование — отдельный узел (ТР/КП или
  отнесено к `cicd`/G5), НЕ входит в продуктовый `scope.in` ИН-001.
- НФТ (Android, локальное хранение без сервера) и security-контекст отражены.
- Handoff по форме раздела 3 skill `lean-context`.

## Запись
- `projects/money-mind/docs/tree.yaml` — только узлы под `ИН-001` (не менять узел ИН-002 и чужие узлы).
- Представления генерирует `project-manager` (`scripts/gen-views.py`); вручную `docs/views/**` не писать.

## Критерий приёмки шага
- У каждого ТР есть хотя бы один КП; КП записаны в Gherkin и `executable: true`.
- У БЦ есть измеримая `metric`; у СЦ — actor и flow; evidence проставлен.
- Дерево валидно по `b4e/tree@2`; DAG трассировки не разорван.
