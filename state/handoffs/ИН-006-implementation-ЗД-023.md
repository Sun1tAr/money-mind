# Handoff: ИН-006 / implementation / ЗД-023

STATUS: READY_FOR_REVIEW  COMMIT: ec717c2 (код), 4fbc55f (ИК-034)

## Выполнено
- `CategoryRepository.rename(id, name)` — обновляет `name`/`name_key` (= `normalizeCategoryName`), неизвестный id → ошибка.
- `CategoryRepository.remove(id)` — **единый владелец транзакции (F-06)**: `clearCategoryByCategory(id)` → `DELETE FROM CATEGORY`; идемпотентно, счета не удаляются.
- `countAccountsByCategory(id)` → делегирует `AccountRepository.countByCategory(id)`.
- `AccountRepository.clearCategoryByCategory(categoryId)` — `UPDATE … SET category_id = NULL`, без своей транзакции (F-06); `countByCategory`.
- `tests/data/repositories.test.ts` приведён к v3 (+11 тестов).

## Решения
- F-06: единый владелец транзакции — `remove`; account-репозиторий передан необязательным параметром (обратная совместимость).
- Уникальность — индекс `ux_category_key` (без дублирования в коде).
- КП-026 — счётчик как предусловие подтверждения (правило — ЗД-024/026).

## Проверки
- `npm test` **231 pass / 0 fail**; typecheck/lint ok; coverage `category-repository.ts` 100%, `account-repository.ts` 100% stmts/lines.

## Остаток
- Правило подтверждения (D5) и UI S5/D4/D5 — ЗД-024/026.
- In-memory репозитории в `src/ui/app.js` не расширены — ЗД-026/028.

## Ограничения
- Чужие файлы/узлы не трогались.

## Для следующего шага
- Reviewer: diff `ec717c2`, КП-024/025/026, F-06.
