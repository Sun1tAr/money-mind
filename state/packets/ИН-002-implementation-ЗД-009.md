# Task Packet: ИН-002 / implementation / ЗД-009

## Цель
Реализовать **ЗД-009** — окно настроек S2: блок «Информация о приложении» (перенос) и раздел «Уведомления» (время `type=time` 12:00, радиогруппы режимов с пояснением рядом, чек-бокс суммы под временем над исходящими, по умолчанию выключен); сохранение через `NotificationSettingsService`, ошибка T-34, тост T-80. TDD/Playwright.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-009` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-006/007/008/009/015/019.
- `docs/ui/ИН-002/UI-спецификация.md` — §3 (S2), §4 (состояния), §8 (тексты T-20…T-34, T-80).
- `src/services/notification-settings-service.ts` (ЗД-006); `src/domain/notification-types.ts`.
- Текущие `src/ui/screens/*` (напр. `confirm-dialog.js`, `home.js`) — образец модального окна/стилей; `src/ui/ds/*`.

## Бюджет
- Файлов: ≤ 6, строк: ≤ 1000, 1 основной проход.

## Выход
- `src/ui/screens/settings.js`, `src/ui/styles/settings.css` — окно S2.
- `tests/ui/settings.e2e.spec.ts`.
- Узел `ИК-*` под `ЗД-009` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-009 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/ui/screens/settings.js`, `projects/money-mind/src/ui/styles/settings.css`, `projects/money-mind/tests/ui/settings.e2e.spec.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-009`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint`/`build` зелёные; КП-006/007/008/009/015/019 покрыты; порядок «время → чек-бокс суммы → Исходящие → Входящие»; сохранение через сервис; ошибка T-34; цвета/шрифты — токены ДС; `app.js` не менять.
