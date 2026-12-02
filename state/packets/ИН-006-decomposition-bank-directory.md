# Task Packet: ИН-006 / decomposition / повторная под справочник банков

## Цель
Обновить декомпозицию ИН-006 под ADR-008 (встроенный справочник банков): обновить контракты существующих ЗД и/или добавить ЗД для ресурса справочника и механизма выбора/открытия.

## Контекст (ADR-008)
- Ресурс `android/app/src/main/assets/bank-directory.json` (офлайн, версия с релизом). `BankEntry {id, name, packageName, deepLink?, requisiteParam?, appLink?}`; веб видит `BankInfo {id, name, installed}`.
- `PaymentOpener.open('bank', value)` → НЕ переходит, возвращает `{ok:false, reason:'choose', options: BankInfo[]}`; UI показывает CHOOSE; выбор → `open('bank', value, {bankId})` → нативный `openBank(bankId, value)` строит **явный intent по пакету** (deep link с реквизитом, если задан, иначе launch intent); реквизит в `ClipData`. Fallback: пакет не установлен / exception → `no-handler` + тост; банка нет в списке → «Моего банка нет в списке» → копирование.
- `<queries>`: `<package>` по пакетам справочника. Актив A5 (целостность справочника, TM-N13).
- Состав справочника (стартовый): Сбер `ru.sberbankmobile`, ВТБ `ru.vtb24.mobilebanking.android`, Альфа `ru.alfabank.mobilebanking.android`… (исходно: `ru.alfabank.mobile.android`), Т-Банк `com.idamob.tinkoff.android`; deep link опционален.

## Что обновить (в `docs/tree.yaml`)
- **ЗД-020** (типы): добавить `BankInfo`/`BankEntry`.
- **ЗД-021** (нативный мост): `listBanks()`, `openBank(bankId, value)`; загрузка/валидация `bank-directory.json`; `<queries>` `<package>`; обновить `output_contract`/`write_files`.
- **ЗД-022** (`PaymentOpener`): `choose`-семантика `open('bank', value)` + `open(...,{bankId})`; обновить контракт.
- **ЗД-028** (UI S1/CHOOSE): CHOOSE = лист из справочника; обновить `output_contract`/`write_files`.
- При необходимости — новый ЗД на ресурс `bank-directory.json` (сборка ресурса/загрузка) или включить в ЗД-021.
- Убрать устаревшие формулировки «системный chooser», если остались; сохранить покрытие КП-019/022/023.

## Входы (читать только это)
- `docs/arch/ИН-006/adr/008-bank-directory.md`, `contracts.md`, `architecture.md`, `runtime.md`, `threat-model.md`
- `docs/tree.yaml` — РШ-007/008, ЗД-019…030, ТР-018/021/022, КП-019/022/023

## Выход
- Обновлённый `docs/tree.yaml` (ЗД ИН-006); Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml` (ЗД ИН-006)

## Критерий приёмки шага
- DAG ацикличен; у ЗД контракты/`test_refs`/`write_files`/`parallel_group`; КП-019/022/023 покрыты; параллельные ЗД не пересекаются по `write_files`.
