# Task Packet: ИН-004 / implementation — ЗД-010

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-010` из `docs/tree.yaml`.

## ЗД-010 (контракт)

- parent: РШ-017
- title: Интеграция: композиция CategoryService, диалогов и роутера
- input_contract: `mountHome`, `mountAccountForm`; `CategoryService`; репозитории (in-memory и
  device storage)
- output_contract: `app.js`: `createMemoryRepositories` и `createApp` создают `CategoryService`
  и передают его в контекст экранов; `index.html` подключает сборку; регресс экранов S1–S4 сохранён
- test_refs: КП-004, КП-015
- write_files: `src/ui/app.js`, `src/ui/index.html`, `tests/ui/navigation.e2e.spec.ts`
- parallel_group: pg-6
- depends_on: [ЗД-008, ЗД-009, ЗД-011]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-010`, `РШ-017`, КП-004/015.
- `docs/arch/ИН-004/architecture.md`, `api/contracts.md`.
- `docs/ui/ИН-004/UI-спецификация.md`.
- код `src/ui/app.js`, `src/ui/screens/*`, `src/services/*`.

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; e2e-тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-010.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-010; `docs/tree.yaml` — узел ИК ЗД-010.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI-спецификацию не менять; `run.json` и Handoff
  других шагов не читать. Секреты не читать.
