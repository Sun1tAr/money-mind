# Task Packet: ИН-006 / archive / snapshot (G7)

## Цель
Собрать иммутабельный снимок ИН-006 и выполнить очистку при закрытии (G7).

## Что перенести (git mv)
- `docs/initiatives/ИН-006/` → `archive/ИН-006/docs/`
- `docs/ui/ИН-006/` → `archive/ИН-006/docs/ui/`
- `docs/arch/ИН-006/` → `archive/ИН-006/docs/arch/`
- `docs/views/ИН-006/` → `archive/ИН-006/docs/views/`
- `docs/reviews/ИН-006/` → `archive/ИН-006/docs/reviews/`
- `customer/{approvals,decisions,proposals}/ИН-006-*.md` → `archive/ИН-006/{approvals,decisions,proposals}/`
- `infra/` → `archive/ИН-006/infra/` (копия, без `*.env`)
- Снимок состояния (по gate-checks G7 §5): `state/stability/ИН-006.yaml`, `state/releases/ИН-006-*.yaml`, `state/gates/ИН-006/`, (при наличии) `state/evidence/ИН-006/` → `archive/ИН-006/state/...`
- НК с `related_initiative = ИН-006` → `archive/ИН-006/accumulator-snapshot.yaml`

## Также
- `docs/tree.yaml`: узел ИН-006 → тонкая ссылка (`status: archived`, `archive: archive/ИН-006/`, без детей) — через `gen-views.py --archive ИН-006` (или вручную по спецификации).
- `meta.yaml` (id/title/closed/class/key_decisions/depends_on/supersedes).
- Удалить строки `<ИН-006-*>` из `customer/{approvals,decisions,proposals}/index.md`; строку ИН-006 в `docs/initiatives/index.md` → `archived` + ссылка на архив.
- `python3 scripts/gen-views.py projects/money-mind` — пересобрать `archive/index.md`.

## Входы
- `docs/{initiatives,ui,arch,views,reviews}/ИН-006/`, `customer/{approvals,decisions,proposals}/ИН-006-*`, `infra/`, `state/stability/ИН-006.yaml`, `state/releases/ИН-006-*.yaml`, `state/gates/ИН-006/`, `docs/tree.yaml`, `state/accumulator.yaml`

## Выход
- Снимок `archive/ИН-006/`, тонкая ссылка, индексы; Handoff по форме `lean-context` §3.

## Запись
- `archive/**`, `docs/tree.yaml` (узел ИН-006), `docs/initiatives/index.md`, `customer/{approvals,decisions,proposals}/index.md`, `docs/views/**` (генерация)

## Критерий приёмки
- `archive/ИН-006/docs` заполнен; `docs/*/ИН-006` пусто; `customer/*/ИН-006-*` перенесены; узел ИН-006 — `archived` с `archive:`; `archive/index.md` содержит ИН-006. Завершение — командой/снимком в пределах возможностей рантайма (если `git mv`/`gen-views` недоступны — сообщить, выполнит сессия).
