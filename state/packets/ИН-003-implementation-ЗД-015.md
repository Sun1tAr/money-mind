# Task Packet: ИН-003 / implementation / ЗД-015

## Цель
ЗД-015 (подписи дат от типа счёта) — реализовать «…поступления» для доходов и покрыть КП-008. Поля `plan_day`/`due_day` не переименовываются.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-015, РШ-008, РШ-016, ТР-008, КП-008
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — раздел о формах S2/S3, подписи дат
- `projects/money-mind/src/ui/screens/account-form.js`, `tests/ui/account-form.e2e.spec.ts`
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §7

## Бюджет
- Файлов: 5, строк: 700, проходов: 1, планов: 1.

## Выход
- Подписи обоих полей даты зависят от типа: для дохода «Планируемая дата поступления» и «Крайняя дата поступления»; для расхода — «…оплаты». Поля/`id` не переименовываются.
- Тесты по КП-008; узел ИК; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-008 покрыт; подписи переключаются по типу; `id`/`for` сохранены; тесты/сборка зелёные.
