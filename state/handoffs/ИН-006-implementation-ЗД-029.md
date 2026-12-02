# Handoff: ИН-006 / implementation / ЗД-029

STATUS: READY_FOR_REVIEW  COMMIT: 1ff38e3 (код), 6a46531 (ИК-040)

## Выполнено
- `src/ui/app.js`: `LocalPaymentOpener` (ЗД-022) поверх порта `ExternalNavigation` (ЗД-021); `paymentOpener`/`navigation` в `context`/`services`; маршрут S5 `#/categories`; in-memory репозитории доведены до контракта `CategoryRepository`/`AccountRepository`; точка подмены `window.__MM_NAVIGATION__`.
- `src/ui/index.html`: подключены стили `./styles/categories.css`.
- `tests/ui/navigation.e2e.spec.ts`: +6 тестов (композиция, загрузка CSS, КП-016/020/024/028).
- `docs/tree.yaml`: `ИК-040` (parent ЗД-029, commit 1ff38e3).

## Решения
- PICK/CHOOSE — листы (не hash-маршруты), открываются экранами через сервисы; роутер открывает S5. Контракт UI не менялся.
- Интеграция проверяется подстановкой порта `__MM_NAVIGATION__` (F-02); внешние intent — ручная проверка на устройстве.

## Проверки
- build/lint/typecheck ok; полный e2e 91/91; unit 250/250.

## Осталось
- Нет в рамках задачи.

## Ограничения
- Писал только разрешённые пути + узел ИК; секреты не читались.

## Для следующего шага
- Reviewer: diff `1ff38e3`/`6a46531`, КП-016/020/024/028.
