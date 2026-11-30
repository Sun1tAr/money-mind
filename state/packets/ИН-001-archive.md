# Task Packet: ИН-001 / archive / snapshot (G7)

## Роль
Исполняет `archive`. Зона записи: `projects/money-mind/archive/**`, `projects/money-mind/docs/**`,
`projects/money-mind/customer/{approvals,decisions,proposals}/**`, `projects/money-mind/state/**`.

## Цель
Собрать иммутабельный снимок инициативы ИН-001 и очистить рабочие каталоги по skill `archive`
(спецификация §9.3), поставить тонкую ссылку, обновить индексы.

## Входы (читать только это)
- Skill `archive` (перечень переносимого, `meta.yaml`, «После переноса»).
- `projects/money-mind/docs/tree.yaml` (узлы ИН-001 и поддерево).
- `projects/money-mind/docs/{initiatives,ui,arch,views,reviews}/ИН-001/`.
- `projects/money-mind/customer/{approvals,decisions,proposals}/ИН-001-*.md`.
- `projects/money-mind/state/{stability/ИН-001.yaml,releases/ИН-001-*.yaml,gates/ИН-001/}`,
  `projects/money-mind/state/accumulator.yaml`.
- `projects/money-mind/infra/` (снимок пакета развёртывания, без `*.env`).

## Статус ИН
`docs/tree.yaml`: ИН-001 переведён в `status: released` (требование `gen-views.py --archive`).

## Бюджет
- 1 проход; вне — `BLOCKED`.

## Выход
- `archive/ИН-001/` по спецификации §9.3: `docs/` (`initiatives`, `ui`, `arch`, `views`, `reviews`,
  снимок `tree.yaml`), `approvals/`, `decisions/`, `proposals/`, `accumulator-snapshot.yaml`,
  `infra/` (без `*.env`), `meta.yaml` (`id`, `title`, `closed`, `class`, `key_decisions`,
  `depends_on`, `supersedes`).
- В снимок включить `state/stability/ИН-001.yaml`, `state/releases/ИН-001-*.yaml`, machine-вердикты
  `state/gates/ИН-001/*` (по спецификации §9.3).
- Очистить: `docs/{initiatives,ui,arch,views,reviews}/ИН-001/` пусто; в
  `customer/{approvals,decisions,proposals}/` нет `ИН-001-*.md`.
- Тонкая ссылка: `gen-views.py projects/money-mind --archive ИН-001` → `tree.yaml` (status archived);
  затем `gen-views.py projects/money-mind` (индексы `archive/index.md`, `docs/initiatives/index.md`,
  строки индексов `customer/*`).
- Не архивировать: `customer/inbox.md`, `customer/guides/`, `customer/README.md`, `state/run.json`,
  `state/log.md`.
- Handoff по форме.

## Запись
- Перечисленные пути. `git add/commit` НЕ выполняет (коммит — за `project-manager`).
- Секреты не читаются; `*.env` в снимок не попадают.

## Критерий приёмки шага
- `archive/ИН-001/docs` существует и наполнен; рабочие каталоги ИН-001 очищены; индексы обновлены;
  `docs/tree.yaml` содержит тонкую ссылку со `status: archived` без дочерних узлов.
