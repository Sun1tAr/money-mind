# Handoff: ИН-006 / solution_architecture / справочник банков

STATUS: NEEDS_UI_CHANGE  ADR: ADR-008 (новый) + ревизии ADR-001/002/006/007  RISK: high

## Выполнено
- `docs/arch/ИН-006/**` (10 файлов): новый `adr/008-bank-directory.md`; `adr/002/006/007` помечены superseded/пересмотрены; `architecture.md`, `contracts.md`, `data-model.md`, `threat-model.md`, `runtime.md` согласованы под справочник банков.

## Модель и контракт
- Справочник: статический JSON `android/app/src/main/assets/bank-directory.json` (офлайн, версия с релизом). Запись `BankEntry {id, name, packageName, deepLink?, requisiteParam?, appLink?}`; веб видит `BankInfo {id, name, installed}`; `installed` — нативно.
- Открытие: `open('bank', value)` не переходит, а возвращает `{ok:false, reason:'choose', options: BankInfo[]}` → CHOOSE (лист из справочника) → `open('bank', value, {bankId})` → нативный явный intent по пакету (deep link с реквизитом, если задан, иначе `getLaunchIntentForPackage`); реквизит в `ClipData`. Fallback: пакет не установлен → `no-handler` + тост (реквизит в буфере); банка нет в списке → «Моего банка нет в списке» → копирование.
- UI: CHOOSE = собственный лист со списком банков (установленные активны), не системный chooser.

## Что нужно от заказчика
- Перечень банков: `packageName` каждого (Google Play/Rustore) и, при наличии, документированный deep link для реквизита; приоритет в CHOOSE.
- Предложен стартовый набор (Сбербанк, Т-Банк, Альфа-Банк, ВТБ, Газпромбанк) — пакеты/ссылки **не выдуманы**, помечены «заполнить и подтвердить».

## Влияние
- **КП-023/ТР-022** инвертируются (справочник вместо системного выбора); ТР-018/КП-019 — уточнить.
- UI CHOOSE — ревизия (H4a).
- **H4b — ревизия нужна** (risk high; новый актив A5 — целостность справочника; TM-N7 пересмотрен; TM-N13 новый).
- Новый РШ arch для справочника (РШ-008 пересматривается) — требует записи в `docs/tree.yaml`.

## Осталось
- Заказчик: перечень банков.
- requirements: ТР-022/КП-023/ТР-018/КП-019 + РШ arch.
- solution-ui: CHOOSE; H4a.
- decomposition/implementer: ресурс справочника, плагин, PaymentOpener, UI-проводка, типы.
- cicd/G5: `<package>` в `<queries>`, упаковка ресурса.

## Ограничения
- Запись только `docs/arch/ИН-006/**`; `tree.yaml`/UI/код не менялись; содержание справочника — допущение от заказчика.
