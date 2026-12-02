# Task Packet: ИН-003 / decomposition (дельта — заголовок S1)

## Цель
Добавить задачу под ТР-012/КП-012 (заголовок верхней панели S1 = «Money Mind», файл `src/ui/screens/home.js`). Учесть, что `home.js` уже пишет ЗД-013 (дневные заголовки): либо отдельная ЗД с `depends_on: [ЗД-013]`, либо расширение ЗД-013 — так, чтобы не было двух параллельных ЗД с общим `write_files`.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — ИН-003: ТР-012/КП-012, ЗД-010…ЗД-017, РШ (особенно РШ-003/011 по home.js)
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §5 (U-01), §11
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §6 (рендер S1)

## Бюджет
- Файлов: 4, строк: 500, проходов: 1.

## Выход
- Новая ЗД (или расширение ЗД-013) под КП-012 с контрактами, `write_files` (`src/ui/screens/home.js`, тест), `parallel_group`, `depends_on`. DAG ацикличен; параллельные не пересекаются по `write_files`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/tree.yaml` (ЗД ИН-003)

## Критерий приёмки шага
- КП-012 покрыт ЗД; нет параллельной записи в `home.js`; DAG ацикличен; views перегенерированы.
