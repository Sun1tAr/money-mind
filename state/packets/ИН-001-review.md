# Task Packet: ИН-001 / review (G6)

## Цель
Независимое ревью изменения ИН-001 против КП-001…КП-015, контрактов `api/contracts.md`,
UI-спецификации и архитектуры. Одна ЗД — один отчёт `docs/reviews/ИН-001/<ЗД-id>.md`.

## Общие входы
- `docs/tree.yaml` — ЗД/ИК/КП/РШ ИН-001.
- `docs/arch/ИН-001/api/contracts.md`, `data-model.md`, `architecture.md`.
- `docs/ui/ИН-001/UI-спецификация.md` — относящиеся разделы.
- Handoff реализации: `state/handoffs/ИН-001-implementation-<ЗД-id>.md`.
- diff коммита ЗД (см. таблицу ниже).

## Разбивка по ЗД (commit, КП, ключевые артефакты)
| ЗД | commit | КП | артефакты |
|---|---|---|---|
| ЗД-001 | 023feb6 | КП-010 | `src/domain/{types,validation}.ts` |
| ЗД-002 | b606ee7 | КП-004,КП-005,КП-013 | `src/data/*.ts` |
| ЗД-003 | fa3ee9e | КП-001,КП-008,КП-011,КП-015 | `src/services/month-view-service.ts` |
| ЗД-004 | 26d4fe9 | КП-010,КП-012,КП-013 | `src/services/account-service.ts` |
| ЗД-005 | 6465770 | КП-004,КП-005 | `src/services/confirmation-service.ts` |
| ЗД-006 | 47c1cf5 | КП-001…КП-009 | `src/ui/{index.html,app.js,screens/home.js,styles/*}` |
| ЗД-007 | 9d00397 | КП-010,КП-012,КП-013 | `src/ui/screens/{account-form,success,delete-dialog}.js` |
| ЗД-008 | 44d811e | КП-001,КП-004,КП-011 | `src/data/sqlite-device-driver.ts`, `capacitor.config.ts`, `android/**` |
| ЗД-009 | bbe71ed | КП-014 | `.github/workflows/ci.yml`, `infra/`, `docs/ci/`, `customer/guides/` |

## Бюджет
- 1 независимый проход на ЗД, ≤12 файлов, ≤1500 строк; вне — `BLOCKED`.

## Выход (на ЗД)
- `docs/reviews/ИН-001/<ЗД-id>.md`: `DECISION: approve|request_changes`; замечания с файлом и строкой; ссылка на КП/контракт.

## Критерий G6
- Тесты/линтер/сборка зелёные; покрытие ≥ 70 %; security HIGH/CRITICAL = 0; все КП покрыты; трассировка ЗД→ИК полная.
