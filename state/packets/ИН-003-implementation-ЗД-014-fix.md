# Task Packet: ИН-003 / implementation / ЗД-014 (ДФ-002 fix)

## Цель
Доработать ЗД-014 по решению ДФ-002: на S1 «назад» (кнопка в приложении и системная) вызывает выход из приложения (`App.exitApp()`), тост не показывается; S2/S3→S1, S4→S1, D1→закрытие диалога сохранены. Покрыть обновлённый КП-007.

## Входы (читать только это)
- `projects/money-mind/customer/decisions/ИН-003-s1-back-close.md`
- `projects/money-mind/docs/tree.yaml` — ЗД-014, РШ-015, ТР-007/КП-007
- `projects/money-mind/docs/arch/ИН-003/adr/001-back-button-capacitor.md`, `architecture.md` §5
- `projects/money-mind/src/ui/app.js`, `tests/ui/navigation.e2e.spec.ts`
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §3/§4/§14

## Бюджет
- Файлов: 6, строк: 800, проходов: 1, планов: 1.

## Выход
- `app.js`: ветка S1 в `back()` вызывает `App.exitApp()` (через `@capacitor/app`), тост U-11/U-12 не показывается; прочие экраны без изменений. В web-предпросмотре — graceful (guard).
- Тесты `tests/ui/navigation.e2e.spec.ts` обновлены под КП-007 (S1 закрывает приложение, без тоста; S2/S3/S4/D1 без изменений).
- Узел ИК обновлён/добавлен для доработки ЗД-014; Handoff.

## Запись
- `projects/money-mind/src/ui/app.js`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК).

## Критерий приёмки шага
- КП-004…КП-007 покрыты; на S1 «назад» инициирует выход, тост не показывается; прочие экраны без изменений; тесты/сборка зелёные.
