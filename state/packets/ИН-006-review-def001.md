# Task Packet: ИН-006 / review / дефект ДФ-001 (короткий цикл)

## Цель
Проверить исправление дефекта ДФ-001 (e2e не переносим в CI) и подтвердить `approve`.

## Контекст
- ДФ-001: шаг `E2E tests (Playwright)` в CI падал на `tests/ui/toast.e2e.spec.ts:165` (проверка контурного источника ДС по пути вне репозитория).
- Fix (`24765e4`): проверка выполняется только при наличии источника (`test.skip` иначе); `.github/workflows/ci.yml` не менялся.

## Входы (читать только это)
- `tests/ui/toast.e2e.spec.ts` (диф `24765e4`)
- `state/stability/ИН-006.yaml`
- `state/packets/ИН-006-implementation-def001.md`
- `state/handoffs/ИН-006-implementation-def001.md`

## Выход
- Обновление/добавление отчёта в `docs/reviews/ИН-006/**` с `approve` по ДФ-001 (смысл проверки сохранён; skip в CI корректен).
- Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага
- Исправление ДФ-001 признано корректным; вердикт `approve`; нет открытых `request_changes`.
