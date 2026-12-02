# Task Packet: ИН-006 / review / повторный цикл (G6 цикл 2)

## Цель
Повторное независимое ревью после правок DEF-01/02/04/05 и правки ADR-006/UI-спецификации. Подтвердить устранение дефектов; вынести итоговые вердикты `approve` по всем ЗД.

## Контекст
- Цикл 1: `request_changes` — DEF-01/02 (блокеры), DEF-03 (Major), DEF-04 (Minor), DEF-05 (Info).
- Правки: архитектура ADR-006 (`docs/arch/ИН-006/adr/006-bank-transition-mechanism.md`, обновлены ADR-001/002, contracts/architecture/threat-model/runtime); код (`926a553`, `7259a33`, `74d8eaa`, `f7d1de5`); UI-спецификация (`docs/ui/ИН-006/UI-спецификация.md`); ЗД-028 приведён к ADR-006 (`f810deb`).
- DEF-03 закрыт soft-исключением с подписями: `customer/decisions/ИН-006-FLAG_SECURE-exception.md` (не дефект кода).

## Входы (читать только это)
- `docs/reviews/ИН-006/**` — предыдущие отчёты
- `docs/arch/ИН-006/adr/006-bank-transition-mechanism.md`, `contracts.md`, `architecture.md`, `threat-model.md`
- `docs/ui/ИН-006/UI-спецификация.md`
- `docs/tree.yaml` — КП-016…028, ЗД-019…030, ИК
- `customer/decisions/ИН-006-FLAG_SECURE-exception.md`
- diff `559291b..HEAD` (ветка feature/in-006-sposoby-oplaty-kategorii), коммиты правок `926a553`,`7259a33`,`74d8eaa`,`f7d1de5`

## Бюджет
- Ревью: 1 независимый проход по diff/КП/Handoff (только по замечаниям цикла 1 + регресс).

## Выход
- Обновлённые `docs/reviews/ИН-006/**` — устранение DEF-01/02/04/05, итоговый `approve` по всем ЗД (или новые дефекты с привязкой).
- Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага (G6)
- Все отчёты ревью содержат `approve`; DEF-01/02/04/05 закрыты; DEF-03 покрыт soft-исключением.
