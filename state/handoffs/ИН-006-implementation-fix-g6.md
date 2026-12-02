# Handoff: ИН-006 / implementation / правка по G6 (DEF-01/02/04/05)

STATUS: READY_FOR_REVIEW  COMMIT: 926a553, 7259a33, 74d8eaa, f7d1de5, 63c31e4

## Выполнено
- DEF-01/05 (ЗД-028): `home.js` — один `openPayment`; режим «Банк» без HTML-листа; `not-configured`→`payNotConfigured`, `no-handler`→тост; удалены `listBankApps`/импорт и `choose-sheet.js`.
- DEF-02 (ЗД-021): `ExternalNavigationPlugin.openBank` без `queryIntentActivities`; `ACTION_VIEW` + `ClipData`/буфер; `createChooser`; `ActivityNotFoundException`→`no-handler`; манифест без `<intent>` ACTION_VIEW/https.
- F-03 (ЗД-022): доккомментарии приведены к новому механизму.
- DEF-04 (ЗД-024): `CategoryService.create` проверяет уникальность имени (как `rename`).
- Тесты обновлены; ИК-032→7259a33, ИК-033→74d8eaa, ИК-035→926a553, ИК-039→f7d1de5.

## Решения
- `bank` `no-handler` — отдельный тост (реквизит в буфере).
- Реквизит в `ClipData` + системный буфер (правдивость тоста, ADR-006 §4).
- `choose-sheet.js` удалён (`git rm`), bundle пересобран.

## Проверки
- unit 256 passed; e2e 90 passed; typecheck/lint/build ok.

## Осталось
- ИК-040 (ЗД-029) не обновлён: правка `navigation.e2e.spec.ts` вошла в `f7d1de5` (ИК-039). При точной привязке — обновить ИК-040.
- Узел ЗД-028 в `docs/tree.yaml` устарел (`write_files` содержит `choose-sheet.js`, `output_contract` — «bank → CHOOSE»); правка — автором `decomposition`.

## Ограничения
- Android SDK/эмулятор недоступны: Java/манифест не компилировались; внешний переход — ручная проверка на устройстве (F-02). Контракт `ExternalNavigation`/`PaymentOpener` не менялся.

## Для следующего шага
- Reviewer (G6 цикл 2): diff `926a553`,`7259a33`,`74d8eaa`,`f7d1de5`,`63c31e4`; КП-016…024; ADR-006.
