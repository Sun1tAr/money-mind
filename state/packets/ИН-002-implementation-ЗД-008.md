# Task Packet: ИН-002 / implementation / ЗД-008

## Цель
Реализовать **ЗД-008** — экран S1: подсветка карточек по датам и `--p` (градиент заливки, палочка = обводке), серая карточка после подтверждения; подтверждение **одним тапом** без диалога с вызовом `cancelForAccount`; открытие способа оплаты **не** отменяет напоминания; подсветка целевой карточки при переходе из уведомления; кнопка-шестерёнка. UI — по принятой спецификации (сохранить прежнюю согласованную схему заливки). TDD/Playwright по существующим e2e.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-008` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-003/005/010/011/012/013/019.
- `docs/ui/ИН-002/UI-спецификация.md` — §3 (S1), §7 (цвет/`--p`, палочка), §8 (тексты), §4 (состояния).
- `src/services/notification-scheduler.ts` (ЗД-007, `cancelForAccount`); текущие `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/index.html`/`app.js` (композиция — не менять, зона ЗД-010), `src/ui/ds/*`.
- `docs/arch/ИН-002/architecture.md` — РШ-006/РШ-008; `docs/initiatives/ИН-002/ТЗ.md` — §3 (подтверждение), §4 (цвет).

## Бюджет
- Файлов: ≤ 8, строк: ≤ 1400, 1 основной проход.

## Выход
- `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/ds/assets/icons.svg` (шестерёнка) — реализация S1.
- `tests/ui/home.e2e.spec.ts` — e2e.
- Узел `ИК-*` под `ЗД-008` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-008 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/ui/screens/home.js`, `projects/money-mind/src/ui/styles/home.css`, `projects/money-mind/src/ui/ds/assets/icons.svg`, `projects/money-mind/tests/ui/home.e2e.spec.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-008`.

## Критерий приёмки шага
- Тесты (unit + e2e)/`typecheck`/`lint`/`build` зелёные; КП-003/005/010/011/012/013/019 покрыты; палочка = цвету обводки; прежняя цветовая схема/заливка сохранена; подтверждение одним тапом вызывает `cancelForAccount`; `app.js` не меняется.
