# Task Packet: ИН-004 / archive (snapshot, G7)

## Роль и режим

`archive`, режим `snapshot` — иммутабельный снимок ИН-004 при закрытии (G7). Использовать
skill `archive` (перечень §«Перечень (G7)»).

## Цель

Собрать снимок ИН-004 в `archive/ИН-004/`, поставить тонкую ссылку, обновить индексы; очистить
`docs/` и `customer/` от файлов ИН-004.

## Перечень (перенести/скопировать)

- `docs/initiatives/ИН-004/` → `archive/ИН-004/docs/initiatives/`
- `docs/ui/ИН-004/` → `archive/ИН-004/docs/ui/`
- `docs/arch/ИН-004/` → `archive/ИН-004/docs/arch/`
- `docs/views/ИН-004/` → `archive/ИН-004/docs/views/`
- `docs/reviews/ИН-004/` → `archive/ИН-004/docs/reviews/`
- узлы `tree.yaml` → `archive/ИН-004/docs/tree.yaml` (через `gen-views.py --archive ИН-004`)
- `customer/{approvals,decisions,proposals}/ИН-004-*.md` → `archive/ИН-004/{approvals,decisions,proposals}/`
- НК по ИН-004 (выборка `related_initiative`; ожидается пусто) → `archive/ИН-004/accumulator-snapshot.yaml`
- `infra/` → `archive/ИН-004/infra/` (копия, без `*.env`)
- также включить в снимок `state/stability/`, `state/releases/`, machine-вердикты (`state/gates/ИН-004/`) — по спецификации G7

## Выход

- `archive/ИН-004/` (docs, approvals, decisions, proposals, state, infra, `meta.yaml`,
  `accumulator-snapshot.yaml`)
- `docs/tree.yaml` — тонкая ссылка ИН-004: `status: archived`, `archive: archive/ИН-004/`, без детей
- `customer/{approvals,decisions,proposals}/index.md` — без строк `<ИН-004-*>`
- `docs/initiatives/index.md` — ИН-004 `archived`, ссылка на `archive/ИН-004/`
- `docs/{initiatives,ui,arch,views,reviews}/ИН-004/` — пусто
- `python3 scripts/gen-views.py projects/money-mind` — пересборка индексов
- Handoff

## Запись

- `archive/ИН-004/**`, `docs/tree.yaml`, `docs/initiatives/index.md`,
  `customer/{approvals,decisions,proposals}/**`

## Ограничения

- Не архивировать `customer/inbox.md`, `customer/guides/`, `customer/README.md`, `state/run.json`,
  `state/log.md`. Секреты (`*.env`) в снимок не включать. `run.json` не читать/не менять.
