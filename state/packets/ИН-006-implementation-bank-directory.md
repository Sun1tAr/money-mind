# Task Packet: ИН-006 / implementation / справочник банков (ДФ-003; ЗД-020/021/022/028/031)

## Цель
Реализовать встроенный справочник банков по ADR-008 (заказчик пересмотрел Q002). Покрыть ЗД-020 (типы), ЗД-021 (нативный мост), ЗД-022 (`PaymentOpener`), ЗД-028 (UI CHOOSE), ЗД-031 (ресурс справочника).

## Контракт (ADR-008)
- Ресурс `android/app/src/main/assets/bank-directory.json`: `{schemaVersion:1, contentVersion, banks:[{id,name,packageName,deepLink?,requisiteParam?,appLink?}]}`. Стартовый состав: Сбер `ru.sberbankmobile`, ВТБ `ru.vtb24.mobilebanking.android`, Альфа `ru.alfabank.mobile.android`, Т-Банк `com.idamob.tinkoff.android` (deep link опционален).
- Типы: `BankEntry`, `BankInfo {id,name,installed}`; `OpenResult` + `reason:'choose'` c `options: BankInfo[]`.
- Нативный мост: `listBanks()` (загрузка/валидация ресурса, устойчивость к невалидному → пустой список), `openBank(bankId, value)` (явный intent по пакету: `deepLink`+`requisiteParam` либо `getLaunchIntentForPackage`; реквизит в `ClipData`; `ActivityNotFoundException`/`SecurityException` → `no-handler`), `<queries>` `<package>` по банкам, сортировка «установленные первыми».
- `PaymentOpener.open('bank', value)` → НЕ переходит, возвращает `choose` + список; `open('bank', value, {bankId})` → `openBank`.
- UI CHOOSE: собственный лист из `BankInfo[]` (установленные активны, остальные неактивны с подсказкой); пустой справочник/нет обработчика → копирование реквизита + тост.

## Входы (читать только это)
- `docs/arch/ИН-006/adr/008-bank-directory.md`, `contracts.md`, `architecture.md`, `runtime.md`, `threat-model.md`
- `docs/ui/ИН-006/UI-спецификация.md` (§CHOOSE)
- `docs/tree.yaml` — ЗД-020/021/022/028/031, РШ-004/008, ТР-018/021/022, КП-019/022/023
- `src/domain/types.ts`, `src/domain/validation.ts`, `src/native/external-navigation.ts`, `src/services/payment-opener.ts`, `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/app.js`
- `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `MainActivity.java`, `android/app/src/main/AndroidManifest.xml`
- `tests/**`

## Бюджет
- 1 основной проход; Android SDK недоступен (Java/манифест — правки по коду, отметка в Handoff).

## Выход
- Код/ресурс/тесты; ИК для ЗД-020/021/022/028/031 в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): банковский справочник …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/domain/types.ts`, `src/domain/validation.ts`, `src/native/external-navigation.ts`, `src/services/payment-opener.ts`, `src/ui/screens/home.js`, `src/ui/styles/home.css`, `android/app/src/main/assets/bank-directory.json`, `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `android/app/src/main/java/com/b4e/moneymind/MainActivity.java`, `android/app/src/main/AndroidManifest.xml`, `tests/**`, `docs/tree.yaml` (ИК)

## Критерий приёмки шага
- Тесты зелёные (unit+e2e); КП-019/022/023 покрыты; ресурс справочника валиден; `<queries>` по пакетам без `QUERY_ALL_PACKAGES`; внешний переход — явный intent по выбранному банку; fallback на месте. Android-сборка не проверяется (нет SDK) — отметить.
