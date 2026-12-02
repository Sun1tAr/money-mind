# Task Packet: ИН-003 / review (G6)

## Цель
Независимое ревью изменений ИН-003 по каждому ЗД: дефекты, контракты, безопасность, достаточность тестов. Результат — отчёты `docs/reviews/ИН-003/<ЗД>.md` с `approve`/`request_changes`.

## Входы (читать только это)
- `projects/money-mind/docs/tree.yaml` — узлы ИН-003: ТР/КП/РШ/ЗД/ИК (только ИН-003)
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md`; `docs/arch/ИН-003/` (architecture, ADR-001/002, threat-model)
- `projects/money-mind/customer/decisions/ИН-003-zd017-ds-scope.md` (решение по ДС)
- Diff и коммиты ЗД: `git log`/`git diff` ветки `feature/in-003-kosmetika-branding-nav` относительно `main` (по ЗД: ИК-010…ИК-018)
- Handoff: `projects/money-mind/state/packets/ИН-003-implementation-ЗД-*.md` (для сверки заявленного и сделанного)
- Изменённые файлы: `src/**`, `tests/**`, `android/**`, `capacitor.config.ts`, `package.json`

## Факты сборки (для оценки достаточности)
- `npm test` 101 passed; `npx playwright test tests/ui` 38 passed; `lint`/`typecheck`/`build` — ok; покрытие 99.27% statements.
- `npm audit --omit=dev`: high/critical = 0; полный `npm audit`: high=2 (dev-only: `@capacitor/cli` → `tar`/`rimraf`), critical=0.

## Бюджет
- Файлов: 12, строк: 1800, проходов: 1.

## Выход
- `docs/reviews/ИН-003/ЗД-010.md` … `ЗД-018.md` (по одной на реализованную ЗД; при необходимости — сводное замечание), каждое с явным `approve`/`request_changes` и ссылками на КП/файлы.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/docs/reviews/ИН-003/**`

## Критерий приёмки шага
- Каждое ЗД имеет отчёт с вердиктом; найдены/обоснованы отсутствие дефектов и достаточность тестов; замечания адресны.
