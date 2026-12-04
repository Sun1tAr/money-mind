## Выполнено
- Архитектура ИН-002 спроектирована под подтверждённый на H4a UI (r3); UI не менялся.
- Созданы `docs/arch/ИН-002/`: `architecture.md` (C4 L1–L3, потоки, отказы, инварианты, трассировка ТР→РШ), `data-model.md` (singleton `NOTIFICATION_SETTINGS`, схема v4, `erDiagram`), `api/contracts.md` (5 сервисов), `threat-model.md` (STRIDE), `runtime.md` (дельта для `cicd`), `adr/001…005`.
- В `docs/tree.yaml` добавлены РШ-009…РШ-016 `kind: arch` (`parent` — ТР, `ui_refs`).

## Решения
- РШ-009 локальные офлайн-напоминания (Capacitor LocalNotifications); РШ-010 настройки в SQLite v4; РШ-011 планирование конечным горизонтом; РШ-012 идемпотентная отмена по подтверждению; РШ-013 раздельные `body`/`publicBody` (приватность суммы); РШ-014 открытие целевого счёта; РШ-015 точные будильники + деградация; РШ-016 цвет/`--p` — производные.
- ADR-001…005 (планировщик, хранение настроек, горизонт, приватность заблокированного экрана, точные будильники).

## Проверки
- Покрытие ТР сведено в `architecture.md §9`; STRIDE закрывает A1/A2/A3 из `ТР.security`.
- Персистентность/миграции согласованы с кодом (`src/data/schema.ts` v3→v4).
- `runtime.md` пригоден для `cicd` (1 новая зависимость, разрешения Android, схема v4, дельта CI, новые env — нет).
- Общие компоненты — ссылками на `archive/ИН-001/arch/`; UI не изменялся → `NEEDS_UI_CHANGE` не требуется.
- `risk: normal` (нет ПДн/платежей/авторизации/внешних секретов) — `threat-model.md §5`.

## Осталось
- H4b: независимое ревью архитектуры (Delivery Lead; Security Champion при `risk: high` — не требуется).
- Точный API `@capacitor/local-notifications` (урезанное представление, точные будильники) — при реализации.
- `gen-views.py` после правки `tree.yaml` — за менеджером.

## Ограничения
- Запись только в `docs/arch/ИН-002/**` и `docs/tree.yaml` (РШ kind:arch ИН-002).
- Секреты не читались; схемы — Mermaid.

## Для следующего шага
- Delivery Lead (H4b): независимое ревью архитектуры (реализуемость, согласованность контрактов/данных/runtime, остаточные риски TM-I3/deградация точности).
- `decomposition` (G5) — по `api/contracts.md` и РШ-009…016; `cicd` — по `runtime.md`.

Изменённые файлы (заявленные):
- `projects/money-mind/docs/arch/ИН-002/{architecture.md,data-model.md,api/contracts.md,threat-model.md,runtime.md}`
- `projects/money-mind/docs/arch/ИН-002/adr/001…005-*.md`
- `projects/money-mind/docs/tree.yaml` (РШ-009…РШ-016)
