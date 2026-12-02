# Task Packet: ИН-003 / implementation / ЗД-013

## Цель
ЗД-013 (заголовок дня над группой карточек) — реализовать заголовок «<число> <месяц словом>» над каждой дневной группой и покрыть КП-010 (+КП-003).

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-013, РШ-018, ТР-010, КП-010/КП-003
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §3/§4/§5 (U-09), §13
- `projects/money-mind/src/ui/screens/home.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §6

## Бюджет
- Файлов: 6, строк: 900, проходов: 1, планов: 1.

## Выход
- Заголовок дня над каждой группой; скрытие при отсутствии видимых карточек; тесты e2e; узел ИК; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-010 (и КП-003) покрыты; формат «5 ноября»; тесты/сборка зелёные; `home.js` не конфликтует (ЗД-018 идёт после по depends_on).
