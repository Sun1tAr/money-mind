# Handoff: ИН-006 / implementation / ЗД-020

STATUS: READY_FOR_REVIEW  COMMIT: c6223ee (impl), 35d6120 (ИК-031)

## Выполнено
- `src/domain/types.ts`: `AppInfo`, `OpenResult`, `CategoryView`; уточнены комментарии `Account.paymentValue` (app — непрозрачный id либо null, F-08).
- `src/domain/validation.ts`: `normalizeCategoryName` (F-01); `validateCategoryName(name, existingNames?)` (непустота, ≤40, уникальность по нормализованному ключу); ветка `app` в `validatePayment`.
- `tests/domain/validation.test.ts`: +5 тестов (типы, нормализация кириллицы, уникальность — КП-024/F-01, симметрия ключа, длина).
- `docs/tree.yaml`: `ИК-031` (parent ЗД-020, commit c6223ee, test_refs КП-021/КП-024).

## Решения
- Уникальность — опциональный `existingNames` (обратная совместимость); переиспользуется ЗД-024/025.
- `normalizeCategoryName` идентична локальной в `migrations.ts`.
- Семантика `app` уточнена по data-model §3.2.

## Проверки
- `validation.test.ts` 39/39; полный 185 pass, 1 fail (`repositories.test.ts` — ЗД-023); `tsc` ok; eslint ok; `npm run build` ok.

## Покрытие
- КП-021, КП-024 — тестами; полное сохранение id у счёта — ЗД-025.

## Осталось
- `gen-views` — сессия.
- Локальный дубль `normalizeCategoryName` в `migrations.ts` — кандидат на рефакторинг.

## Ограничения
- Контракт не изменён (кроме предписанного уточнения `app`); чужие файлы не трогались.

## Для следующего шага
- Reviewer: diff `c6223ee`, ЗД-020/ИК-031, КП-021/КП-024.
