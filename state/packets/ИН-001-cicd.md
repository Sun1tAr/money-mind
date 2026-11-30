# Task Packet: ИН-001 / cicd (режим build)

## Цель
Подготовить CI, пакет развёртывания и инструкции заказчику для ИН-001 (поток 3, G5).

## Входы (читать только это)
- `docs/arch/ИН-001/runtime.md` — требования к среде (инструменты, версии, порты, тома, имена env).
- `docs/arch/ИН-001/architecture.md`, `api/contracts.md`, `data-model.md`.
- `docs/tree.yaml` — узлы `ТР-011`, `КП-014`, `РШ-021` (CI).
- `customer/decisions/project-cicd-requirement.md` — develop → main, сборка APK.
- Текущие `infra/` (есть `compose.local.yaml` с профилем `prototype`), `.github/` (пусто), `README.md`.

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк. Вне бюджета — `BLOCKED`.

## Выход (режим build)
- `.github/workflows/ci.yml`: lint, тесты (coverage ≥70%), secrets scan, SCA+SBOM; сборка APK при слиянии в `main`; артефакты `app-release.apk`, `sbom.spdx.json`.
- `docs/ci/pipeline.yaml` — описание CI, ключ `compose_local` (указывает на `infra/compose.local.yaml`).
- `infra/compose.prod.yaml`; `infra/env/{stage,prod}.env.example` (без значений).
- `infra/scripts/{bootstrap-server,deploy,backup,restore}.sh` (идемпотентно, `set -euo pipefail`).
- `customer/guides/deploy.md`, `server-setup.md`, `backup.md` — по skill `infra-kit` и методу `customer-guides`: таблица переменных без пустых ячеек «Как получить», шаги с проверками, изменения env по релизу.
- При необходимости — правка `infra/compose.local.yaml` (профиль `prototype` уже есть; не ломать).
- Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`, `projects/money-mind/customer/guides/**`.

## Критерий приёмки шага
- CI валиден; `docker compose -f infra/compose.local.yaml config` и `up -d` (healthcheck ok) → `down`.
- `compose.prod.yaml`, `env/{stage,prod}.env.example`, скрипты присутствуют; `bash -n` ok.
- `customer/guides/deploy.md` — таблица переменных без пустых ячеек, генерируемые — с командой получения.
- Секретов в файлах нет (только имена переменных).
