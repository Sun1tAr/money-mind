## Выполнено
- S1: подсветка карточек по датам и `--p`; палочка (`::before`) и обводка — единое `--card-line` (совпадают); после подтверждения серая; подсветка целевой карточки `.mm-card--highlight` контуром `--text` (id из `ctx.params.targetAccountId`, валидация — TM-E1); кнопка-шестерёнка `#i-settings` → `navigate('settings')`.
- Подтверждение — через существующий D2 ИН-004 (сохранён); после подтверждения — `NotificationScheduler.cancelForAccount` (guarded). Открытие способа оплаты не отменяет.
- `tests/ui/home.e2e.spec.ts` — 6 e2e (обновлены 2 about→gear). Узел `ИК-055`. Коммиты `c9b042b`, `86015e5`.

## Решения
- Видимый тост ИН-004 («Оплачено», ожидается `navigation.e2e.spec.ts` КП-028) сохранён; отдельный тост ИН-002 («Оплата подтверждена…») не добавлялся (замечание H4a-r2 №5). `icons.svg` не менялся (`#i-settings` есть).

## Проверки
- `typecheck`/`lint`/`build` ok; unit 363/363 (98.93%); e2e `tests/ui` 102/102, вкл. ИН-004 D2 (не трогались); цвета/контур — `getComputedStyle` в Chromium.

## Осталось
- `gen-views` — за менеджером. ЗД-010: маршрут `settings`, `onAction`→`targetAccountId`, `ctx.scheduler`.

## Ограничения
- `app.js` не менялся (ЗД-010); Android-рендер — H6.

## Для следующего шага
- Reviewer: diff `c9b042b`/`86015e5`, КП-003/005/010/011/012/013/019.

Изменённые файлы (заявленные):
- `projects/money-mind/src/ui/screens/home.js`, `src/ui/styles/home.css`
- `projects/money-mind/tests/ui/home.e2e.spec.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-055)
