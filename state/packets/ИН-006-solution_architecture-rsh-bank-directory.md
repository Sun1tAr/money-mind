# Task Packet: ИН-006 / solution_architecture / РШ arch под справочник банков

## Цель
Обновить/завести РШ `kind: arch` для механизма справочника банков в `docs/tree.yaml` (согласовать с ADR-008), чтобы `decomposition` мог построить ЗД.

## Контекст
- ADR-008 (`docs/arch/ИН-006/adr/008-bank-directory.md`): встроенный справочник банков `bank-directory.json`; `open('bank', value)` → `choose` + `BankInfo[]`; выбор → `open('bank', value, {bankId})` → явный intent по пакету; fallback (буфер/тост).
- Требования-якоря (after requirements): ТР-022 (A5 — целостность справочника), ТР-021, ТР-018; КП-019/022/023.
- Состав справочника согласован (стартовый): Сбер `ru.sberbankmobile`, ВТБ `ru.vtb24.mobilebanking.android`, Альфа `ru.alfabank.mobile.android`, Т-Банк `com.idamob.tinkoff.android` (deep link не стандартизован — опционально).

## Входы (читать только это)
- `docs/arch/ИН-006/adr/008-bank-directory.md`, `contracts.md`, `architecture.md`
- `docs/tree.yaml` — РШ-007/РШ-008, ТР-018/021/022, КП-019/022/023

## Выход
- Обновлённый `docs/tree.yaml`: РШ `kind: arch` для справочника банков (обновить РШ-008 или новый РШ), с `ui_refs`, `rationale`, `alternatives`.
- Handoff по форме `lean-context` §3.

## Запись
- `docs/tree.yaml` (РШ arch ИН-006)

## Критерий приёмки шага
- РШ arch согласован с ADR-008 и ТР-021/022; `decomposition` может строить ЗД; прочие узлы не затронуты.
