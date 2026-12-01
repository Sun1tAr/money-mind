# Task Packet: ИН-003 / implementation / ЗД-011

## Цель
Задача ЗД-011 (брендинг: launcher-иконка из утверждённого SVG) — сгенерировать/подключить ресурсы иконки и проверить КП-002.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-011, РШ-002, РШ-010, ТР-002, КП-002
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — раздел о брендинге
- `projects/money-mind/infra/scripts/gen-launcher-icons.sh`, `projects/money-mind/infra/assets/app-icon.svg`
- `projects/money-mind/android/app/src/main/res/**` — текущие mipmap/адаптивные ресурсы
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §8

## Бюджет
- Файлов: 6, строк: 800, проходов: 1, планов: 1.

## Выход
- Ресурсы launcher-иконки (mipmap/адаптивные) из утверждённого SVG; при недоступности `rsvg-convert`/Android SDK в среде — зафиксировать как допущение и выполнить доступную часть.
- Тесты/проверки по КП-002.
- Узел ИК для ЗД-011 в `docs/tree.yaml`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/android/app/src/main/res/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-002 покрыт; иконка подключена (или явно зафиксировано внешнее допущение); контракт не нарушен.
