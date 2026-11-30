# Task Packet: ИН-001 / cicd / finalize (G7)

## Роль
Исполняет `cicd`, режим `finalize` (G7). Зона записи: `.github/**`, `infra/**`, `docs/ci/**`,
`customer/guides/**`.

## Цель
Финальная сверка поставки перед закрытием ИН-001: `customer/guides/` соответствуют фактическому
`infra/`; инструкции без пустых ячеек и без непроверенных шагов. Учесть, что проект —
**локальное Android-приложение без сервера**: доставка APK через GitHub Release, self-hosted
stage/prod-сервера нет (см. `docs/arch/ИН-001/adr/005-apk-delivery-github-release.md`).

## Входы (читать только это)
- `projects/money-mind/customer/guides/` (все файлы).
- `projects/money-mind/infra/` (фактический состав).
- `projects/money-mind/.github/workflows/ci.yml`, `projects/money-mind/docs/ci/pipeline.yaml`.
- `projects/money-mind/docs/arch/ИН-001/runtime.md` (§1 — состав сред).

## Бюджет
- 1 проход, ≤8 файлов, ≤1000 строк.

## Выход
- Отчёт: сверка `customer/guides/` ↔ `infra/` (что совпало/расхождения); статус эмуляции stage
  с нуля (ожидается `n/a` — серверного контура нет); что осталось.
- При необходимости — точечные правки в зоне записи (секреты — только имена).
- Handoff по форме.

## Запись
- `projects/money-mind/customer/guides/**`, `projects/money-mind/infra/**`,
  `projects/money-mind/docs/ci/**`, `projects/money-mind/.github/**`.
- `git add/commit` не выполняет.

## Критерий приёмки шага
- Подтверждено: `customer/guides/` не расходятся с фактическим `infra/`; пустых ячеек/шагов без
  проверки нет; эмуляция stage отмечена как `n/a` (серверного контура нет).
