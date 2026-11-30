# Handoff: ИН-001 / implementation / ЗД-004

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-004  **TESTS:** added 13 / passed 64  **BUILD:** ok (node --test)
**COVERAGE:** 98.09% line (`src/services/account-service.ts`); global 98.98%
**COMMIT:** 26d4fe9 (реализация), 1bcbbbd (узел ИК-004)
**CHANGED:** `src/services/account-service.ts`, `tests/services/account-service.test.ts`, `docs/tree.yaml` (ИК-004)

## Выполнено
- `AccountServiceImpl implements AccountService`: `create`/`update` → `{ok:true,account}` | `{ok:false,errors}`; `remove(id): Promise<void>`.
- `tests/services/account-service.test.ts`: 13 тестов на `node:test` над реальным in-memory SQLite; покрытие КП-010/012/013.
- `docs/tree.yaml`: узел `ИК-004` (parent `ЗД-004`, `commit: 26d4fe9`, `test_refs`, `sbom_ref: null`).
- TDD: красная фаза зафиксирована (`ERR_MODULE_NOT_FOUND`) → реализация до зелёного.

## Решения
- Контракт §5 реализован дословно; ошибки — inline `{ok:false,errors}` (модель §6, kind `validation`). При непустом `errors` сохранения нет.
- `create`/`update` сначала `validate` (§3), затем нормализация «сырой» формы к доменному вводу. Разбор чисел продублирован намеренно (`validate` проверяет, но не нормализует; `validation.ts` вне зоны записи).
- `update` меняет только `ACCOUNT`; подтверждения не затрагиваются (РШ-019). Пустая необязательная ссылка очищает поле (`patchOptional` различает «не передано» vs `''`).
- `remove` делегирует `AccountRepository.delete`: транзакция и каскад (ЗД-002, FK `ON DELETE CASCADE`), повтор идемпотентен (РШ-020). Новых зависимостей нет.

## Проверки
- `node --test`: 64 passed, 0 failed (13 — новые).
- Покрытие: `account-service.ts` 98.09 % строк, 100 % функций; глобально 98.98 % (порог G6 ≥ 70 %).
- `docs/tree.yaml` валиден; узел `ИК-004` корректен. Секреты не читались; `git push` не выполнялся.

## Осталось
- Независимое ревью (G6, роль `reviewer`) по diff `26d4fe9` и КП-010/012/013.
- E2E форм S2/S3 — в зоне ЗД-007.

## Ограничения
- Контракт §5/§6, КП/РШ/архитектура не менялись. UI не проверялся (вне задачи).

## Для следующего шага
- Reviewer: diff `26d4fe9`, КП-010/012/013, `api/contracts.md §3/§5/§6`, РШ-019/РШ-020.
