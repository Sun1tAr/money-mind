# Task Packet: ИН-002 / cicd

## Цель
Подготовить CI и пакет развёртывания под ИН-002 «Напоминания и уведомления по счетам»: новая зависимость `@capacitor/local-notifications`, разрешения Android (уведомления, точные будильники), миграция схемы v4, дельта CI и инструкции заказчику.

## Входы (читать только это)
- `docs/arch/ИН-002/runtime.md` (требования к среде), `data-model.md` (схема v4), `architecture.md`, `H4b.md` (§7 F5).
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`.
- `infra/` (compose, скрипты), `customer/guides/` (текущие инструкции).
- Skill `customer-guides`, `engineer-delivery`, `infra-kit`.

Не читать остальной проект, накопитель, `run.json`, `docs/tree.yaml` (не менять).

## Бюджет
- Файлов: ≤ 10, строк: ≤ 1500, проходов исследования: 1, планов: 1.
- Вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- Обновлённые `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`; при необходимости — `infra/**`, `customer/guides/**`.
- Handoff: что изменено в CI/поставке, проверки (`docker compose config`, `bash -n`), дельта инструкций заказчику.

## Разрешённая запись
- `projects/money-mind/.github/**`, `projects/money-mind/docs/ci/**`, `projects/money-mind/infra/**`, `projects/money-mind/customer/guides/**`.
- `docs/tree.yaml` НЕ менять (зона `decomposition`).

## Критерий приёмки шага
- CI валиден; `docker compose -f infra/compose.local.yaml config` без ошибок; скрипты проходят `bash -n`; `customer/guides/` сверены с `infra/` по skill `customer-guides`; секретов нет; новая зависимость и разрешения учтены по `runtime.md`.
