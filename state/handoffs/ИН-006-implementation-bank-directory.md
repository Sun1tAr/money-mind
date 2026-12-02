# Handoff: ИН-006 / implementation / справочник банков (ДФ-003)

STATUS: READY_FOR_REVIEW  COMMIT: ef03415, a2a9b1a, 986f8e7, 1f7c6a8

## Выполнено (ADR-008)
- ЗД-020: типы `BankEntry`, `BankInfo`, `OpenResult.choose`.
- ЗД-021: мост — `listBanks()` (ресурс `bank-directory.json`, устойчивость), `openBank(bankId,value)` (явный intent по пакету; deep link+requisiteParam; `ClipData`; `no-handler`); `<queries>` `<package>` по 4 банкам без `QUERY_ALL_PACKAGES`.
- ЗД-022: `PaymentOpener.open('bank',value)` → `choose` + список; `open(...,{bankId})` → `openBank`.
- ЗД-028: CHOOSE-лист из справочника (установленные активны); пусто/«Моего банка нет в списке» → копирование реквизита; `no-handler` → тост.
- ЗД-031: `assets/bank-directory.json` (Сбер/ВТБ/Альфа/Т-Банк; deep link null).
- Тесты обновлены/добавлены; ИК-031/032/033/039 + ИК-043.

## Решения
- `open('bank', value)` без `bankId` всегда возвращает `choose` (в т.ч. пустой options); `not-configured` — только пустой реквизит/неизвестный bankId.
- CHOOSE-лист внутри `home.js`; сортировка «установленные первыми» в нативе и UI.
- Точка подмены буфера `window.__MM_CLIPBOARD__` для e2e.

## Проверки
- typecheck/lint ok; unit 265/265; e2e 93/93; coverage 98.76% (payment-opener 100%).

## Осталось / ограничения
- Android-сборка/Java-компиляция не выполнялись (нет SDK) — source-level проверки; подтверждение на устройстве.
- **Отклонение:** дополнительно изменён `src/ui/app.js` (композиция порт↔мост; формально ЗД-029) — интеграционная необходимость.
