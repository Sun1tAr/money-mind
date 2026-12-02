# Task Packet: ИН-006 / review / самопроверка моста

## Цель
Проверить правку «самопроверка моста в „О приложении“» и подтвердить `approve`.

## Входы (читать только это)
- diff `7b33212`, `aea0bd7`
- `src/ui/screens/home.js`, `src/ui/app.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`
- `docs/tree.yaml` (ИК-045)

## Проверить
- Кнопки вызывают `Capacitor.Plugins.ExternalNavigation.*` и показывают сырой результат/ошибку; fallback (web) без падения; реквизиты не логируются (TM-N3).
- Прочие экраны/тесты не сломаны; правка минимальна.

## Выход
- Обновление `docs/reviews/ИН-006/**` с вердиктом; Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага
- Вердикт `approve`; нет `request_changes`.
