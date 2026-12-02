# Task Packet: ИН-003 / implementation / ЗД-010

## Цель
Задача ЗД-010 (брендинг: имя приложения «Money Mind») — реализовать имя приложения и проверить КП-001.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-010, РШ-001, РШ-009, ТР-001/ТР-002, КП-001
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — раздел о брендинге
- `projects/money-mind/capacitor.config.ts` — текущее имя
- `projects/money-mind/android/app/src/main/res/values/strings.xml` — `app_name`/label
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §8 (брендинг)

## Бюджет
- Файлов: 6, строк: 800, проходов: 1, планов: 1.

## Выход
- Изменения имени приложения («Money Mind») в оболочке.
- Тесты/проверки по КП-001.
- Узел ИК для ЗД-010 в `docs/tree.yaml`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/capacitor.config.ts`, `projects/money-mind/android/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-001 покрыт; имя «Money Mind» задано; тесты/сборка зелёные; контракт не нарушен.
