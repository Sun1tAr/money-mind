# Task Packet: ИН-002 / archive / snapshot (G7)

## Цель
Собрать иммутабельный снимок ИН-002 и очистить `docs/` и `customer/` (skill `archive`, режим `snapshot`). Статус ИН — `released` (готов к `--archive`).

## Перечень переносимого (git mv / cp -r)
- `docs/initiatives/ИН-002/` → `archive/ИН-002/docs/initiatives/ИН-002/`
- `docs/ui/ИН-002/` → `archive/ИН-002/docs/ui/ИН-002/`
- `docs/arch/ИН-002/` → `archive/ИН-002/docs/arch/ИН-002/`
- `docs/views/ИН-002/` → `archive/ИН-002/docs/views/ИН-002/`
- `docs/reviews/ИН-002/` → `archive/ИН-002/docs/reviews/ИН-002/`
- `customer/approvals/ИН-002-*.md` → `archive/ИН-002/approvals/`
- `customer/decisions/ИН-002-*.md` → `archive/ИН-002/decisions/`
- `customer/proposals/ИН-002-*.md` → `archive/ИН-002/proposals/` (если есть)
- `cp -r infra/` → `archive/ИН-002/infra/` (**исключить реальные `*.env`/ключи/сертификаты**; `.env.example` — допустимо)
- `cp state/stability/ИН-002.yaml` → `archive/ИН-002/state/stability/ИН-002.yaml`
- `cp state/releases/ИН-002-*.yaml` → `archive/ИН-002/state/releases/`
- `cp -r state/gates/ИН-002/` → `archive/ИН-002/state/gates/ИН-002/`
- НК по ИН-002 (НК-015, НК-016) → `archive/ИН-002/accumulator-snapshot.yaml` (копия выборки)
- `python3 scripts/gen-views.py projects/money-mind --archive ИН-002` → `archive/ИН-002/docs/tree.yaml` + тонкая ссылка в `docs/tree.yaml`
- `archive/ИН-002/meta.yaml`

## Очистка и индексы
- Удалить строки `ИН-002-*` из `customer/{approvals,decisions,proposals}/index.md`.
- `docs/initiatives/index.md` — строка ИН-002: `archived` + ссылка на `archive/ИН-002/`.
- `python3 scripts/gen-views.py projects/money-mind` — пересобрать `archive/index.md`.

## Входы
Skill `archive`; `state/stability/ИН-002.yaml`; `docs/{initiatives,ui,arch,views,reviews}/ИН-002/`; `customer/{approvals,decisions,proposals}/ИН-002-*.md`; `state/accumulator.yaml` (НК-015/016); `infra/`; `docs/tree.yaml`.

## Бюджет
1 проход по чек-листу. Отклонение — `FAILED` с причиной.

## Разрешённая запись
`projects/money-mind/archive/**`; `docs/initiatives/index.md`; `customer/{approvals,decisions,proposals}/index.md`; shell `git mv`/`cp -r`/`mkdir -p`/`python3 scripts/gen-views.py`.

## Критерий приёмки шага
- `docs/{initiatives,ui,arch,views,reviews}/ИН-002/` пусто; `customer/{approvals,decisions,proposals}/ИН-002-*.md` отсутствуют; `archive/ИН-002/` полон (`docs/`, `infra/`, `state/`, `meta.yaml`, `accumulator-snapshot.yaml`); тонкая ссылка `archived`; индексы обновлены.
