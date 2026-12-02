# Task Packet: ИН-006 / review / карточка — стрелка (thenable-прокси)

## Цель
Проверить ключевую правку ДФ-002/003 (thenable-прокси Capacitor → `wrapBridge`) и подтвердить `approve`.

## Входы (читать только это)
- diff `3847458`, `0ba3027` (+ `bc4c393`, `bfc413e` — промежуточные)
- `src/native/external-navigation.ts`, `src/ui/app.js`
- `tests/device/external-navigation.test.ts`, `tests/ui/navigation.e2e.spec.ts`
- `docs/tree.yaml` (ИК-046)

## Проверить
- `wrapBridge` отдаёт объект без `then`; контракт порта не изменён; async-цепочка завершается (нет вечного pending).
- e2e реально проходит путь моста (нажатие стрелки даёт тост/CHOOSE); прочие экраны целы; тесты достаточны.
- Уместность ИК-046 (parent ЗД-021).

## Выход
- Обновление `docs/reviews/ИН-006/**` с вердиктом; Handoff по форме `lean-context` §3.

## Запись
- `docs/reviews/ИН-006/**`

## Критерий приёмки шага
- Вердикт `approve`; нет `request_changes`.
