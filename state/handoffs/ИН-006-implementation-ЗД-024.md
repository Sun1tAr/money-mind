# Handoff: ИН-006 / implementation / ЗД-024

STATUS: READY_FOR_REVIEW  COMMIT: 8a6f411 (impl), 5f9e308 (ИК-035)

## Выполнено
- `CategoryService.rename(id, name)` — валидация (`validateCategoryName`: непустое ≤40, уникальность по нормализованному ключу; категория исключена из проверки); возврат `CategoryResult`; при ошибке запись не выполняется.
- `CategoryService.remove(id, confirmed)` — при связанных счетах удаление только при `confirmed===true`; иначе `confirmation-required` без изменений; транзакция — `CategoryRepository.remove` (F-06).
- `CategoryService.listWithCounts(): CategoryView[]`.
- Тесты: КП-024 (7), КП-025 (2), КП-026 (3), listWithCounts (1).
- `docs/tree.yaml`: `ИК-035` (parent ЗД-024, test_refs КП-024/025/026).

## Решения
- Правило `confirmed` — в сервисе, не в UI (ТР-025/КП-026); подтверждение требуется только при наличии счетов.
- `rename` переиспользует `normalizeCategoryName`/`validateCategoryName` (ЗД-020) и `CategoryRepository.rename` (ЗД-023).

## Проверки
- `npm test` 244/244; tsc/eslint ok; coverage `category-service.ts` 99.25% stmts / 95.65% branch.
- Flaky-ассерт по порядку категорий исправлен (сверка по имени).

## Остаток
- Непокрыта строка 69 (числовое имя в `normalizedName` при `rename`) — не сценарий UI.

## Ограничения
- Чужие файлы/узлы не трогались.

## Для следующего шага
- Reviewer: diff `8a6f411`, КП-024/025/026.
