# Task Packet: ИН-006 / review / «О приложении» (версия)

## Цель
Проверить правку «О приложении» (версия сборки + диагностика моста) и подтвердить `approve`.

## Входы (читать только это)
- diff `31fc92f`, `da54160`
- `src/ui/screens/home.js`, `src/ui/app.js`, `src/ui/styles/home.css`
- `tests/ui/home.e2e.spec.ts`
- `android/app/build.gradle`
- `docs/tree.yaml` (ИК-044)

## Проверить
- Диалог показывает версию из `App.getInfo()` и корректный fallback (web/e2e); строка «Нативный мост: есть/нет».
- Нет падений в консоли (e2e), прочие экраны не сломаны; правка минимальна.
- Уместность `parent: ЗД-028` для ИК-044.

## Выход
- Обновление `docs/reviews/ИН-006/**` с вердиктом; Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага
- Вердикт `approve`; нет открытых `request_changes`.
