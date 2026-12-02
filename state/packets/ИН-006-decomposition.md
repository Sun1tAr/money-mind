# Task Packet: ИН-006 / decomposition

## Цель
Превратить решения ИН-006 (РШ-001…013) в ациклический DAG задач (ЗД) с контрактами, `test_refs`, `write_files`, `parallel_group`, `depends_on` (поток 3, гейт G5).

## Контекст
- ИН-006, `active`. UI принят (H4a), архитектура принята (H4b, `risk: high`). РШ `kind: arch` РШ-001…013; ТР-015…027; КП-016…028.
- Направления: открытие способа оплаты (диспетчер `PaymentOpener`), link/app/bank, package visibility + список приложений, deep link/intent банка, управление категориями (уникальность имён, удаление), e2e в CI.
- **Условия Delivery Lead (H4b) — учесть в контрактах/`test_refs`:** F-01 (уникальность имён категорий для кириллицы: `COLLATE NOCASE` не работает — рабочий механизм + тест); F-02 (стратегия проверки внешних переходов: мок нативного моста); F-08 (форма идентификатора приложения — до G5, нужна для обязательного контроля «явный intent»); F-06 (единый владелец транзакции удаления); F-07 (тест миграции дедупликации имён). F-03 (формат deep link/intent банка) — до G6, заложить `test_refs`.

## Входы (читать только это)
- `docs/tree.yaml` — ИН-006, ТР-015…027, КП-016…028, РШ-001…013
- `docs/arch/ИН-006/architecture.md`
- `docs/arch/ИН-006/contracts.md`
- `docs/arch/ИН-006/data-model.md`
- `docs/arch/ИН-006/runtime.md`
- `docs/arch/ИН-006/H4b.md`
- `docs/ui/ИН-006/UI-спецификация.md`
- `docs/initiatives/ИН-006/ТЗ.md`
- `src/services/category-service.ts`, `src/data/schema.ts`, `src/domain/types.ts`
- `tests/` — существующая структура тестов (обзор)

## Бюджет
- Файлов: 10, строк: 1500, проходов: 1, планов: 1. Вне бюджета — `BLOCKED` с вопросом.

## Выход
- Узлы ЗД в `docs/tree.yaml` (parent — РШ ИН-006) с полями: `input_contract`, `output_contract`, `test_refs[]`, `write_files[]`, `parallel_group`, `depends_on[]`.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml` (только узлы ЗД для ИН-006)

## Критерий приёмки шага (G5)
- DAG ацикличен; все КП-016…028 покрыты ЗД; у каждой ЗД заполнены контракты, `test_refs`, `write_files`, `parallel_group`; параллельные ЗД не пересекаются по `write_files`; лимит 1–3.
