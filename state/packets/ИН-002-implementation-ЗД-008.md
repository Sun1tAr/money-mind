# Task Packet: ИН-002 / implementation / ЗД-008 (rev 2, решение B)

## Цель
Реализовать **ЗД-008** — экран S1: подсветка карточек по датам и `--p` (градиент заливки; палочка = цвету обводки; прежняя согласованная схема заливки сохраняется), серая карточка после подтверждения; **подтверждение — через существующий диалог ИН-004 (D2 с фактической суммой), который сохраняется**; после подтверждения вызывается `NotificationScheduler.cancelForAccount`; открытие способа оплаты **не** отменяет напоминания; подсветка целевой карточки при переходе из уведомления; кнопка-шестерёнка. Чужие e2e ИН-004 (D2) не трогать — диалог сохраняется.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-008` (`output_contract` — уже исправлен), КП-003/005/010/011/012/013/019.
- `docs/ui/ИН-002/UI-спецификация.md` — rev 4 (S1, D2, §7 цвет/`--p`/палочка, §8 тексты).
- `customer/decisions/ИН-002-ZD-008-confirm-B.md` — решение.
- `src/services/notification-scheduler.ts` (ЗД-007, `cancelForAccount`); текущие `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/screens/confirm-dialog.js` (существующий D2), `src/ui/ds/*`.
- Существующие e2e: `tests/ui/{home,navigation,confirm-amount}.e2e.spec.ts` — D2 сохраняется (не удалять).

## Бюджет
- Файлов: ≤ 8, строк: ≤ 1400, 1 основной проход.

## Выход
- `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/ds/assets/icons.svg` — реализация S1 (подсветка/`--p`/палочка=обводке/серая/подсветка цели/шестерёнка); подтверждение через D2 + `cancelForAccount` после подтверждения.
- `tests/ui/home.e2e.spec.ts` — e2e.
- Узел `ИК-*` под `ЗД-008` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-008 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/ui/screens/home.js`, `projects/money-mind/src/ui/styles/home.css`, `projects/money-mind/src/ui/ds/assets/icons.svg`, `projects/money-mind/tests/ui/home.e2e.spec.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-008`.

## Критерий приёмки шага
- Тесты (unit + e2e, включая существующие ИН-004 D2)/`typecheck`/`lint`/`build` зелёные; КП-003/005/010/011/012/013/019 покрыты; палочка = цвету обводки; заливка сохранена; подтверждение через D2 вызывает `cancelForAccount`; `app.js` не меняется.
