# Task Packet: ИН-004 / implementation — ЗД-011

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Реализация по контракту узла `ЗД-011` из
`docs/tree.yaml`.

## ЗД-011 (контракт)

- parent: РШ-012
- title: Android-оболочка: allowBackup, запрет логирования реквизитов, allow-list WebView
- input_contract: `android/app/src/main/AndroidManifest.xml` (`android:allowBackup=false`),
  `MainActivity.java` (навигация WebView)
- output_contract: `allowBackup=false` сохранён и подтверждён; реквизиты `payment_value` не
  пишутся в логи и сообщения об ошибках; WebView не навигирует на `javascript:`/`file:`,
  внешние переходы — вне WebView
- security: TM-N2 `allowBackup=false`; TM-N3 запрет логирования реквизитов; TM-N4 allow-list
  `http(s)` и запрет навигации WebView
- test_refs: КП-009, КП-012
- write_files: `android/app/src/main/AndroidManifest.xml`,
  `android/app/src/main/java/com/b4e/moneymind/MainActivity.java`,
  `tests/device/security-config.test.ts`
- parallel_group: pg-2
- depends_on: []

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-011`, `РШ-012`, КП-009/012.
- `docs/arch/ИН-004/threat-model.md`, `runtime.md`, `architecture.md`.
- `customer/approvals/ИН-004-H4b.md` — контроли безопасности.
- существующие файлы `android/...`, `tests/device/`.

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тест `security-config.test.ts` зелёный.
- Узел ИК в `docs/tree.yaml` для ЗД-011.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-011.
- `docs/tree.yaml` — узел ИК ЗД-011.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
