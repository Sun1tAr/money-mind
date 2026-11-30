# Task Packet: ИН-001 / cicd / устранение дефекта ДФ-003 (CI: gitleaks 403)

## Роль
Исполняет `cicd`, режим `build` (короткий цикл исправления). Зона записи:
`projects/money-mind/.github/**`, `projects/money-mind/infra/**`,
`projects/money-mind/docs/ci/**`, `projects/money-mind/customer/guides/**`.

## Цель
Устранить дефект стабилизации **ДФ-003**: в CI шаг `Secrets scan (gitleaks)` падает, джоб
`quality` красный, из-за чего зависимые job `apk`/`release` не запускаются. Заказчик: без
устранения дефекта точка H7 не проходит. Нужно, чтобы джоб `quality` был зелёным на событиях
`pull_request` и `push`.

## Симптом (факты из лога, без диагноза)
- Событие: `pull_request`; шаг: `gitleaks/gitleaks-action@v2`.
- Запрос `GET https://api.github.com/repos/Sun1tAr/money-mind/pulls/1/commits` → HTTP 403
  `Resource not accessible by integration`.
- В заголовках ответа: `x-accepted-github-permissions: pull_requests=read`.
- Gitleaks 8.24.3, кэш восстановлен, до запроса к API скан стартовал нормально.

## Входы (читать только это)
- `projects/money-mind/.github/workflows/ci.yml` — шаги `quality`, блок `permissions`.
- `projects/money-mind/docs/ci/pipeline.yaml` — описание джобов и прав.
- `projects/money-mind/state/stability/ИН-001.yaml` — запись ДФ-003 (симптом и метаданные).
- `projects/money-mind/customer/decisions/ИН-001-delivery-github-release.md` — контекст доставки (если затрагивает CI).

## Бюджет
- 1 проход, ≤6 файлов, ≤800 строк; вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- Правка `.github/workflows/ci.yml`: шаг gitleaks работает на `push` и `pull_request` без 403;
  права workflow/job достаточны и минимальны. Прочие шаги и job `apk`/`release` не ломаются.
- При необходимости — синхронная правка `docs/ci/pipeline.yaml`.
- Секреты — только имена; значений в файлах нет.
- Коммит в ветке `feature/in-001-scheta-i-glavnyy-ekran`: `b4e(ИН-001/ci): ДФ-003 fix …`.
- Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/docs/ci/**`,
  при необходимости `projects/money-mind/infra/**`, `projects/money-mind/customer/guides/**`.
- `docs/tree.yaml` не трогает (узел ИК обновляет `project-manager`).
- `git push` не выполняется; merge и деплой — человек.

## Критерий приёмки шага
- CI-конфиг валиден; шаг gitleaks не получает 403 на `pull_request`; джоб `quality` проходим
  на `push` и `pull_request`; job `apk`/`release` и их триггеры не изменены по существу.
- Дефект ДФ-003 закрыт фактом: следующий прогон CI на `pull_request` зелёный (подтверждается
  заказчиком/CI).
