# Handoff: ИН-006 / solution_architecture / правка по G6 (DEF-01/02/05)

STATUS: READY_FOR_G4B  RISK: high (без изменений)

## Выполнено
- `adr/006-bank-transition-mechanism.md` (новый); обновлены `adr/001`, `adr/002`.
- `contracts.md` (§1/§3/§5/§6/§7), `architecture.md` (§4/§5/§6/§7/§8/§9/§10), `threat-model.md` (§3/§4/§6/§7), `runtime.md` §5.

## Новый механизм
- Поток (DEF-01): стрелка → `PaymentOpener.open('bank', value)` → проверка непустого реквизита (иначе `not-configured`) → `ExternalNavigation.openBank(value)` → `Intent(ACTION_VIEW, "bank://pay?requisite=<percent-encoded>")` + `createChooser`. Переход выполняет ОС на выборе.
- Видимость (DEF-02): предпроверка `queryIntentActivities` удалена; chooser не ограничен видимостью; scheme `bank` в `<queries>` не объявляется.
- DEF-05: CHOOSE = системный chooser ОС; HTML-лист `choose-sheet.js` и `listBankApps` удаляются.
- Реквизит дополнительно в `ClipData`; `ActivityNotFoundException` → `no-handler` → тост.

## Влияние
- F-03 закрыт (action/URI зафиксированы). Реальная достижимость `bank://` зависит от обработчика на устройстве → ручная проверка (F-02); поддержка конкретных банков/SBP — новая ИН.
- TM-N7: уровень средний (принимает Security Champion), картина изменилась → **требуется переподтверждение на G6/H4b**.

## Что реализовать implementer
- `home.js` (убрать предварительный open + `listBankApps`/импорт `openChooseSheet`), удалить `choose-sheet.js`, `ExternalNavigationPlugin.java` (убрать предпроверку, `ClipData`, chooser, `ActivityNotFoundException`→`no-handler`), `AndroidManifest.xml` (убрать `<intent>` ACTION_VIEW/https), `payment-opener.ts` (комментарии F-03), `external-navigation.ts` (доккомментарии); тесты: `payment-opener.test.ts`, `external-navigation.test.ts`, `home.e2e.spec.ts`, `navigation.e2e.spec.ts`.

## Осталось
- UI-спецификация: малая синхронизация (CHOOSE = лист ОС; пустое состояние → тост `no-handler` на S1) — запись отклонена; нужен `solution-ui`.
- `tree.yaml`, `H4b.md` — вне путей записи (изменений не требуется).

## Ограничения
- Код не трогался; запись — `docs/arch/ИН-006/**`.
