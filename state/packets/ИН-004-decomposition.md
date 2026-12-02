# Task Packet: ИН-004 / decomposition (G5)

## Роль и режим

`decomposition`: превратить решения (РШ ui + arch) ИН-004 в ациклический DAG задач (ЗД) с
контрактами, `write_files`, `parallel_group` и тестовыми ссылками.

## Цель

Построить ЗД ИН-004 под дерево требований (БЦ/СЦ/ТР/КП) и РШ (РШ-001…017), с учётом
подтверждённой архитектуры:
- модель v2: `CONFIRMATION.actual_amount_minor`, сущность `CATEGORY`, `ACCOUNT.category_id`,
  `payment_method`/`payment_value`; миграция v1→v2 (транзакционная, аддитивная);
- UI ИН-004: подтверждение с суммой, категории+фильтр, способы оплаты (режим «Банк»),
  скрытие у доходов, стрелка перехода;
- **вне scope ИН-004 (не декомпозировать):** F1 rename/remove категории, `UNIQUE(name)`,
  `ON DELETE SET NULL`; F2 запуск приложения банка (→ ИН-005);
- security-контроли (hard): `allowBackup=false`, запрет логирования реквизитов, allow-list
  `http(s)`, транзакционная миграция — как требования к соответствующим ЗД;
- уточнения к G6 (F3 backfill `link→payment_value`, F4 единственный путь записи `CONFIRMATION`).

## Входы (читать только это)

- `docs/tree.yaml` — узлы ИН-004 (БЦ/СЦ/ТР/КП/РШ).
- `docs/arch/ИН-004/` — architecture, data-model, api/contracts, threat-model, runtime, ADR×4.
- `docs/ui/ИН-004/UI-спецификация.md` — подтверждённый UI.
- `docs/initiatives/ИН-004/ТЗ.md` — согласованное ТЗ.
- `customer/approvals/ИН-004-H4b.md` — принятие архитектуры и контроли.

## Бюджет

- Файлов: 10, строк: 1500, проходов: 1.

## Выход

- `docs/tree.yaml` — ЗД ИН-004: DAG (`depends_on`), `input_contract`/`output_contract`,
  `write_files`, `parallel_group`, `test_refs`; покрытие всех КП.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- `docs/tree.yaml` — только узлы ИН-004

## Критерий приёмки шага (G5)

- DAG ацикличен; у каждой ЗД есть контракты, `test_refs`, `write_files`, `parallel_group`;
  все КП покрыты; параллельные задачи не пересекаются по `write_files`.
- F1/F2 не декомпозируются; security-контроли назначены на конкретные ЗД.

## Ограничения

- Архитектуру/UI/ТЗ не менять; `run.json` и Handoff других шагов не читать. Секреты не читать.
