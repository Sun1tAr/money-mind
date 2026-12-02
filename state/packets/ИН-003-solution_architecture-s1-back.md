# Task Packet: ИН-003 / solution_architecture (дельта — S1 «назад» закрывает приложение)

## Цель
По решению `customer/decisions/ИН-003-s1-back-close.md` (дефект ДФ-002): обновить ADR-001 и `architecture.md §5` — на S1 системная/внутренняя «назад» вызывает выход из приложения (`App.exitApp()`), тост не показывается; S2/S3→S1, S4→S1, D1→закрытие диалога сохранены. Обновить РШ-015.

## Входы (читать только это)
- `projects/money-mind/customer/decisions/ИН-003-s1-back-close.md`
- `projects/money-mind/docs/arch/ИН-003/adr/001-back-button-capacitor.md`
- `projects/money-mind/docs/arch/ИН-003/architecture.md` — §5 (таблица поведения)
- `projects/money-mind/docs/tree.yaml` — РШ-015 (и ТР-007/КП-007 — читать)

## Бюджет
- Файлов: 4, строк: 500, проходов: 1.

## Выход
- ADR-001/architecture §5: S1 → `exitApp()` (закрытие приложения), без тоста; прочие экраны без изменений. РШ-015 обновлён.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/arch/ИН-003/adr/001-back-button-capacitor.md`, `architecture.md`
- `projects/money-mind/docs/tree.yaml` (РШ-015)

## Критерий приёмки шага
- Архитектура отражает решение; нет вызова «оставаться в приложении» на S1; трассировка ТР-007→РШ-015 согласована.
