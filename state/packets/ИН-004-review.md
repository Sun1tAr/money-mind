# Task Packet: ИН-004 / review (G6)

## Роль и режим

`reviewer`: независимое ревью изменения кода ИН-004 против требований, критериев приёмки и
UI-спецификации. Один проход по diff/КП/Handoff.

## Цель

Проверить реализацию 11 ЗД (ЗД-001…ЗД-011) против ТЗ, дерева требований (БЦ/СЦ/ТР/КП),
UI-спецификации и архитектуры. Найти дефекты, проверить контракты, безопасность
(ПДн: реквизиты, allow-list `http(s)`, запрет логирования, `allowBackup`), достаточность тестов
и сопровождаемость. По каждому ЗД — отчёт `docs/reviews/ИН-004/<ЗД-id>.md` с решением
`approve` или `request_changes` (с конкретными дефектами).

## Входы (читать только это)

- `docs/tree.yaml` — узлы ЗД-001…011, КП-001…015, ИК-019…029.
- `docs/initiatives/ИН-004/ТЗ.md`, `docs/initiatives/ИН-004/readers.md`.
- `docs/ui/ИН-004/UI-спецификация.md`.
- `docs/arch/ИН-004/` (architecture, data-model, api/contracts, threat-model, ADR).
- diff реализации: `git diff feature/in-003-kosmetika-branding-nav@6a4331c..HEAD` (ветка
  `feature/in-004-podtverzhdenie-summa-tegi-oplata`).
- код `src/**`, тесты `tests/**`.

## Бюджет

- Ревью: 1 проход по diff/КП/Handoff; файлов и строк — по `lean-context`.

## Выход

- `docs/reviews/ИН-004/<ЗД-id>.md` для каждого ЗД (ЗД-001…ЗД-011): что проверено, дефекты
  (если есть), вердикт `approve`/`request_changes`.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- `docs/reviews/ИН-004/**`

## Критерий приёмки шага (G6, human lane)

- Каждый из 11 ЗД покрыт отчётом; отчёты с решением `approve` (или `request_changes` с
  конкретными дефектами и привязкой к КП).
- Security-контроли проверены (реквизиты не логируются, allow-list `http(s)`, `allowBackup=false`).

## Ограничения

- Код не менять (только ревью); `run.json` и Handoff других шагов не читать. Секреты не читать.
