# Handoff: ИН-006 / implementation / ЗД-026

STATUS: READY_FOR_REVIEW  COMMIT: 15fe680 (код), 691523c (ИК-037)

## Выполнено
- `src/ui/screens/categories.js` — экран S5 (`mountCategories`): список из `CategoryService.listWithCounts()` (имя, «N счетов», «Переименовать»/«Удалить»), пустое/загрузка/ошибка.
- D4 «Переименовать категорию»: предзаполнение, ошибка поля (пусто/дубликат, `aria-invalid`, фокус), успех — тост.
- D5 «Удалить категорию?»: текст со счетами/без, «Отмена» без изменений, подтверждение → `remove(id, true)`, тост про «Без категории».
- `src/ui/styles/categories.css`, `tests/ui/categories.e2e.spec.ts` (12).
- `docs/tree.yaml`: `ИК-037` (parent ЗД-026, test_refs КП-024/025/026).

## Решения
- Диалоги D4/D5 внутри `categories.js` по образцу `category-dialog.js`/`delete-dialog.js` (нативный `<dialog class="b4-modal">`).
- Правило подтверждения не дублируется: `remove(id,true)` только после «Удалить».
- Новый класс `mm-cat-row` (обоснован UI §5).

## Проверки
- e2e `categories.e2e.spec.ts` 12/12; полный `tests/ui` 74 passed; `npm test` 250/250; lint/typecheck/build ok.

## Осталось
- Интеграция в `app.js`/`index.html` (маршрут categories, кнопка, CSS) — ЗД-029.

## Ограничения
- `app.js`/`index.html`/чужие узлы не тронуты; секреты не читались.

## Для следующего шага
- Reviewer: diff `15fe680`/`691523c`, КП-024/025/026.
