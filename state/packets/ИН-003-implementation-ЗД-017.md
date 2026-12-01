# Task Packet: ИН-003 / implementation / ЗД-017

## Цель
ЗД-017 (позиция тостов сверху) — внести правку `.b4-toast-region` (`bottom → top`) **только** в рантайм-копию приложения и покрыть КП-011.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-017, РШ-019, ТР-011, КП-011
- `projects/money-mind/customer/decisions/ИН-003-zd017-ds-scope.md` — решение владельца
- `projects/money-mind/src/ui/ds/components.css` — `.b4-toast-region`
- `projects/money-mind/tests/ui/toast.e2e.spec.ts` (создать при необходимости)
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §10/§11

## Бюджет
- Файлов: 5, строк: 600, проходов: 1, планов: 1.

## Выход
- `.b4-toast-region` в `src/ui/ds/components.css`: `bottom → top` (правое выравнивание и анимация сохранить).
- Тест(ы) по КП-011 (включая сценарий «общий источник ДС не изменён» — только чтение).
- Узел ИК для ЗД-017; Handoff.

## Запись
- `projects/money-mind/src/ui/ds/components.css`, `projects/money-mind/tests/ui/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-011 покрыт; тост выходит сверху; общий источник `Brand/Design/start/components.css` не изменён; тесты/сборка зелёные.
