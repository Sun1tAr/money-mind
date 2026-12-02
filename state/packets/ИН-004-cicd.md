# Task Packet: ИН-004 / cicd (G5)

## Роль и режим

`cicd`: инженерия воспроизводимой поставки под ИН-004 (CI, compose, скрипты, инструкции).

## Цель

Обновить сборочный контур и поставку под изменения ИН-004, не ломая ИН-001/ИН-003:
- миграция БД v1→v2 (транзакционная, аддитивная, идемпотентная) в контуре сборки/поставки;
- security-контроли (hard): `allowBackup=false`; запрет логирования реквизитов; allow-list
  схем `http(s)`; проверка миграции;
- дельта `customer/guides/deploy.md` (таблица изменений env, шаги/проверки);
- при необходимости — обновления `compose.prod.yaml`, `env/*.env.example`, скриптов.

## Входы (читать только это)

- `docs/arch/ИН-004/runtime.md`, `threat-model.md`, `data-model.md`, `architecture.md`.
- `docs/ci/pipeline.yaml`, `.github/workflows/ci.yml` — текущий CI.
- `infra/` — compose, скрипты, env examples.
- `customer/guides/deploy.md` — текущие инструкции.
- `customer/approvals/ИН-004-H4b.md` — контроли безопасности.

## Бюджет

- Файлов: 10, строк: 1500, проходов: 1.

## Выход

- Обновлённые `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `infra/**`,
  `customer/guides/deploy.md` (дельта под ИН-004).
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- `.github/**`, `docs/ci/**`, `infra/**`, `customer/guides/**`

## Критерий приёмки шага (G5)

- CI валиден; `docker compose -f <compose_local> config` ok; `bash -n` скриптов ok.
- `deploy.md` — таблица переменных без пустых ячеек; таблица изменений env по ИН-004.
- Секретов в файлах нет; инструкции соответствуют skill `customer-guides`.

## Ограничения

- Архитектуру/UI/ТЗ не менять; `run.json` и Handoff других шагов не читать. Секреты не читать.
