# Task Packet: ИН-002 / implementation / ЗД-004

## Цель
Реализовать **ЗД-004** — чистую функцию `NotificationPresenter.present()`: формирование текстов уведомления (шторка/заблокированный экран) по направлению/дате и приватности суммы (TDD).

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-004` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-002, КП-004, КП-014, КП-015.
- `docs/arch/ИН-002/api/contracts.md` — контракт `NotificationPresenter` и тип `ReminderSpec`; `docs/arch/ИН-002/architecture.md` — §тексты/приватность; `adr/004-lockscreen-amount-privacy.md`.
- `src/domain/notification-types.ts` (типы ЗД-001).
- `docs/ui/ИН-002/UI-спецификация.md` — §8 (тексты T-50/51/52, T-53, T-54).
- `docs/initiatives/ИН-002/ТЗ.md` — §3 (тексты, дословно), §5 (приватность суммы).

## Бюджет
- Файлов: ≤ 6, строк: ≤ 900, 1 основной проход.

## Выход
- `src/services/notification-presenter.ts` — `present({direction, kind, accountNames, amountMinor, showAmount}): {title, body, publicBody}`; сумма в `body` только при `showAmount=true`; `publicBody` всегда только названия без суммы; при `showAmount=false` `body === publicBody`.
- `tests/services/notification-presenter.test.ts` (КП-002/004/014/015).
- Узел `ИК-*` под `ЗД-004` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-004 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/services/notification-presenter.ts`, `projects/money-mind/tests/services/notification-presenter.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-004`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint` зелёные; тексты соответствуют ТЗ §3 (дословно) и UI §8; приватность: в `publicBody` суммы нет ни при каком `showAmount`; КП-002/004/014/015 покрыты.
