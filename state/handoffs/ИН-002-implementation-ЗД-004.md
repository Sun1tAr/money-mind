## Выполнено
- `src/services/notification-presenter.ts` — `present(): {title, body, publicBody}`; тексты по ТЗ §3/UI §8; `publicBody` всегда без суммы; при `showAmount=false` `body === publicBody`.
- `tests/services/notification-presenter.test.ts` — 11 тестов (КП-002/004/014/015). Узел `ИК-051`. Коммиты `61532a4`, `4236035`.

## Решения
- Заголовки: out→«Счета не оплачены», in+plan/intermediate→«Вы получили поступления?», in+due→«Вы еще не получили?». Формат суммы — как в карточках (знак, разряды, копейки).

## Проверки
- `npm test` 314/0; `typecheck`/`lint`/`build` ok; покрытие модуля 100%.

## Осталось
- `gen-views` — за менеджером. Фактический `publicBody` на заблокированном экране — ЗД-005/H6.

## Ограничения
- Только unit-уровень; формат строки суммы — решение по прототипу (ТЗ фиксирует шаблон «Сумма: {сумма}»), вынесено в ревью.

## Для следующего шага
- Reviewer: diff `61532a4`/`4236035`; инвариант приватности; КП-002/004/014/015.

Изменённые файлы (заявленные):
- `projects/money-mind/src/services/notification-presenter.ts`
- `projects/money-mind/tests/services/notification-presenter.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-051)
