## Выполнено
- Декомпозированы решения ИН-002 (РШ arch РШ-009…016 + РШ ui РШ-001…008) в 10 ЗД в `docs/tree.yaml`; у каждой — `input_contract`, `output_contract`, `test_refs[]`, `write_files[]`, `parallel_group`, `depends_on[]`.
- Пересобраны `docs/views/ИН-002/{Задачи,Решения,Трассировка}.md`.
- F1 — числовой горизонт вынесен в ЗД-003 (`HORIZON_DAYS ≥ 2 мес`, unit-тест); F5 — зависимость `@capacitor/local-notifications ^6.x` + манифест + CI в ЗД-005.

## Состав ЗД
- ЗД-001 типы/дефолты (pg-1) → ЗД-002 схема v4/репозиторий, ЗД-003 ReminderPlanner, ЗД-004 NotificationPresenter, ЗД-005 NotificationGateway+package.json+манифест+CI (pg-2/3) → ЗД-006 NotificationSettingsService → ЗД-007 NotificationScheduler (pg-4) → ЗД-008 S1, ЗД-009 окно S2 (pg-5) → ЗД-010 композиция app.js (pg-6).

## Решения
- Общие типы — отдельный подготовительный ЗД-001; S1 — одна ЗД-008 (единственный владелец `home.js`/`home.css`); окно S2 — ЗД-009; связывание `app.js` — только ЗД-010.
- Покрыты все КП (19/19); `write_files` внутри групп непересекающны; размеры групп 1–3.

## Проверки
- DAG ацикличен (рёбра 001→{002,003,004,005}, 002→006, {003,004,005,006}→007, 006→009, 007→008, {005,007,008,009}→010).
- 19 КП покрыты ЗД с `test_refs`; у всех ЗД непустые `write_files`/`parallel_group`.
- YAML `tree.yaml` валиден после правки.

## Осталось
- Контрольный прогон `gen-views.py` (менеджер). Запись числового горизонта в `adr/003`/`runtime.md` — за `solution-architecture`.

## Ограничения
- Shell недоступен роли — `gen-views.py` не запускался; представления пересобраны вручную, нужен контрольный прогон.
- Реальная доставка/точность — область H6.

## Для следующего шага
- `project-manager`: `gen-views --check` + full-generate; `gate-verify.py money-mind G5`.
- `implementer`: волны pg-1 → pg-2/3 (≤3) → pg-4 → pg-5 → pg-6 по `test_refs`.

Изменённые файлы (заявленные):
- `projects/money-mind/docs/tree.yaml` (ЗД-001…ЗД-010)
- `projects/money-mind/docs/views/ИН-002/{Задачи,Решения,Трассировка}.md`
