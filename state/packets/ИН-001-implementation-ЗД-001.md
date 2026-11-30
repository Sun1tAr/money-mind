# Task Packet: ИН-001 / implementation / ЗД-001

## Цель
Реализовать доменный модуль и правила валидации (ЗД-001, РШ-017) по TDD: сначала тест по КП-010
(в части валидации), затем минимальный код до зелёного.

## Контекст
Проект пока **без тулчейна** (нет `package.json`/`tsconfig`/тест-раннера). Стек — из
`docs/ci/pipeline.yaml`: Node ≥ 20, TypeScript, тесты с покрытием ≥ 70 %. Если задаче нужен
минимальный скаффолдинг — создай его в пределах своей зоны записи (`src/**`, `tests/**`),
предпочитая конфигурацию внутри `src/`. Если требуемый файл выходит за зону записи — верни
`BLOCKED` с точным путём и причиной.

## Входы (читать только это)
- `docs/tree.yaml` — узлы `ЗД-001`, `РШ-017`, `ТР-007`, `КП-010`, `КП-015`.
- `docs/arch/ИН-001/api/contracts.md` — §2 (типы домена), §3 (правила валидации).
- `docs/arch/ИН-001/data-model.md` — §2 (поля и ограничения).
- `docs/ci/pipeline.yaml` — стек и порог покрытия.

## Бюджет
- 1 проход исследования, ≤15 файлов, ≤2000 строк; реализация — 1 основной проход. Вне бюджета — `BLOCKED`.

## Выход
- `src/domain/types.ts` — типы `Account`, `AccountType`, `Confirmation`, `Occurrence`, `FieldError`, `AppError`.
- `src/domain/validation.ts` — `validate(input)` → `FieldError[]` по `api/contracts.md §3`
  (title непустое ≤ 80; amountMinor целое ≥ 0; link пусто или абсолютный http(s); planDay/dueDay целое 1..31;
  необязательные поля не блокируют сохранение).
- `tests/domain/validation.test.ts` — тесты: позитивные, негативные, граничные (КП-010).
- Узел ИК (parent `ЗД-001`) в `docs/tree.yaml`: `commit`, `test_refs[]`, `sbom_ref`.
- Коммит в текущую ветку `feature/in-001-scheta-i-glavnyy-ekran`: `b4e(ИН-001/impl): ЗД-001 …`.
- Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`
- `projects/money-mind/docs/tree.yaml` — только узел ИК под `ЗД-001`.

## Критерий приёмки шага
- Тесты зелёные; `validate()` реализует все правила §3; граничные случаи (0, 32, пусто, не-http ссылка) покрыты.
- Линтер/сборка (по мере наличия тулчейна) — ok.
- Контракт не изменён; КП не менялось.
