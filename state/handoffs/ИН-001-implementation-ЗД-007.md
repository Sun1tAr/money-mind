# Handoff: ИН-001 / implementation / ЗД-007

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-007  **TESTS:** added 8 e2e + 21 UI + 70 unit, все зелёные  **BUILD:** ok  **COVERAGE:** not_measured
**COMMIT:** 9d00397 (impl), 3fb1a6f (узел ИК-007)
**CHANGED:** `src/ui/screens/{account-form,success,delete-dialog}.js`, `src/ui/styles/form.css`, `src/ui/app.js`, `src/ui/index.html`, `tests/ui/account-form.e2e.spec.ts`, `docs/tree.yaml`

## Выполнено
- S2/S3 (`account-form.js`): единая форма — сегмент типа, поля `title`, сумма ₽, `link`, `description`, `planDay`, `dueDay`; ошибки `Validation` (§3) под полями и общей ошибкой формы (T-53/T-54); введённое не теряется; S3 предзаполняется и возвращает на S1.
- S4 (`success.js`): «Счёт сохранён» + «Вернуться к счетам».
- D1 (`delete-dialog.js`): нативный `dialog.b4-modal`, каскадное удаление через `AccountService.remove`, отмена/Escape/клик вне.
- Маршруты `create/edit/success` зарегистрированы в `app.js`; `form.css` подключён в `index.html`.
- Сквозной тест `tests/ui/account-form.e2e.spec.ts` (8 тестов) в реальном браузере.
- Узел `ИК-007` (parent `ЗД-007`).

## Решения
- Сумма — в копейках (`amountMinor`), форма вводит рубли → конверсия на границе UI (`Math.round(₽·100)`).
- Предзаполнение S3 — через `MonthViewService.build(period,{hideDone:false})`; слой UI → сервисы → репозитории сохранён.
- День месяца: только цифры (макс. 2), > 31 → 31; 0 отклоняется валидацией.
- Необязательные `link`/`description` — пустая строка: при создании отбрасываются, при правке очищают (contracts §5). Новых зависимостей нет.

## Проверки
- `npx playwright test tests/ui` → 21 passed (13 home + 8 account-form).
- `node --test --experimental-strip-types` → 70 passed.
- Красная фаза зафиксирована (до реализации 7 failed). Консоль браузера — 0 ошибок.

## Осталось
- Покрытие/lint — с тулчейном ЗД-008/ЗД-009. КП-011 (повторяемость) — на ЗД-008.

## Ограничения
- Контракт/UI-спецификация/архитектура не менялись; секреты не читались; запись — `src/ui/**`, `tests/ui/**`, `docs/tree.yaml`; `git push` не выполнялся.

## Для следующего шага
- Reviewer: diff `9d00397`, КП-010/012/013; проверить маппинг ошибок полей, clamp 1..31, очистку необязательных при правке, каскад в D1.
