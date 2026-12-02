# Task Packet: ИН-006 / cicd / finalize (G7)

## Цель
Финализация поставки ИН-006 при закрытии: сверить `customer/guides/` с фактическим `infra/`, проверить/обновить инструкции по skill `customer-guides`, при необходимости — эмуляция stage с нуля; подтвердить, что деплой-контур консистентен.

## Входы (читать только это)
- `customer/guides/**` (deploy.md, android-diagnostics.md, README.md)
- `infra/**` (compose.local.yaml, compose*prod*, env/*.example, scripts/)
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`
- `docs/arch/ИН-006/runtime.md`

## Что сделать
- Сверить таблицу переменных/шагов `deploy.md` с фактическим `infra/`; убедиться, что нет пустых ячеек, порядок сборки (`build → cap sync → assembleRelease`) и версии актуальны.
- Проверить, что `customer/guides/` соответствует skill `customer-guides` (без сервера/ИТ-персонала, шаги воспроизводимы заказчиком).
- При возможности — эмуляция stage «с нуля» по факту `infra/` (локально); если невозможно (нет окружения) — отметить.
- Обновить инструкции при расхождениях.

## Выход
- Обновлённые `customer/guides/**` (при необходимости); Handoff по форме `lean-context` §3.

## Запись
- `customer/guides/**`, `infra/**`, `docs/ci/**`

## Критерий приёмки шага
- Инструкции согласованы с `infra/`; расхождения устранены или зафиксированы; эмуляция/её невозможность отражена.
