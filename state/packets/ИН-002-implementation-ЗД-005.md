# Task Packet: ИН-002 / implementation / ЗД-005

## Цель
Реализовать **ЗД-005** — адаптер `NotificationGateway` над `@capacitor/local-notifications`, добавить зависимость `@capacitor/local-notifications ^6.x`, разрешения Android и шаг `npx cap sync android` в CI (условие H4b F5). TDD — с фейком платформы.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-005` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-016/017/018/019.
- `docs/arch/ИН-002/api/contracts.md` — контракт `NotificationGateway` (§4); `docs/arch/ИН-002/runtime.md` — §1–3 (плагин, разрешения, канал, точные будильники).
- `src/domain/notification-types.ts` (типы ЗД-001).
- `.github/workflows/ci.yml` (текущее состояние, в т.ч. guard ИН-002 `check-notifications-controls.sh`), `package.json`, `android/app/src/main/AndroidManifest.xml`.
- Образец нативного моста: `src/native/*` (существующий `external-navigation.ts` — стиль обёртки Capacitor).

## Бюджет
- Файлов: ≤ 8, строк: ≤ 1200, 1 основной проход.

## Выход
- `src/native/notification-gateway.ts` — адаптер (точный будильник `allowWhileIdle`, `publicBody` на заблокированном экране, валидация `targetAccountId`).
- `package.json` — зависимость `@capacitor/local-notifications ^6.x`.
- `android/app/src/main/AndroidManifest.xml` — разрешения `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`.
- `.github/workflows/ci.yml` — шаг `npx cap sync android` (если требуется для сборки плагина).
- `tests/device/notification-gateway.test.ts` (с фейком платформы).
- Узел `ИК-*` под `ЗД-005` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-005 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/native/notification-gateway.ts`, `projects/money-mind/tests/device/notification-gateway.test.ts`.
- `projects/money-mind/package.json`, `projects/money-mind/.github/workflows/ci.yml`, `projects/money-mind/android/app/src/main/AndroidManifest.xml`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-005`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint`/`build` зелёные; `bash infra/scripts/check-notifications-controls.sh` печатает «ИТОГ: зависимость и разрешения ИН-002 на месте»; КП-016/017/018/019 покрыты; точные будильники и деградация при отказе разрешения учтены.
