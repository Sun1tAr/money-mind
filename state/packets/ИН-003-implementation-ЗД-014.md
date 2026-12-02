# Task Packet: ИН-003 / implementation / ЗД-014

## Цель
ЗД-014 (системная кнопка «назад» на всех экранах) — реализовать единый обработчик «назад» (Capacitor `backButton`) и покрыть КП-004…КП-007.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ЗД-014, РШ-012..015, ТР-004..007, КП-004..007
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — раздел о навигации/«назад»
- `projects/money-mind/docs/arch/ИН-003/adr/001-back-button-capacitor.md`, `architecture.md` §5
- `projects/money-mind/src/ui/app.js`, `src/ui/screens/*` (навигация/история)
- `projects/money-mind/package.json` (нужна ли `@capacitor/app`)
- `projects/money-mind/tests/ui/**`

## Бюджет
- Файлов: 8, строк: 1100, проходов: 1, планов: 1.

## Выход
- Единый обработчик системной «назад»: S2/S3→S1, S4→S1, D1→закрытие диалога, S1→остаёмся в приложении; `exitApp` не вызывается. Подключение `@capacitor/app` (если требуется).
- Тесты по КП-004…КП-007; узел ИК; Handoff.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/package.json`, `projects/money-mind/package-lock.json`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-004…КП-007 покрыты; поведение «назад» по экранам верно; тесты/сборка зелёные.
