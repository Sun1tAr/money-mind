# Task Packet: ИН-003 / cicd (finalize, G7)

## Цель
Финализация на G7: сверить `customer/guides/` с фактическим `infra/`; подтвердить корректность инструкций по skill `customer-guides`; эмуляция stage (или зафиксировать `n/a`, если серверного контура нет).

## Входы (читать только это)
- `projects/money-mind/infra/**` (compose, scripts, README)
- `projects/money-mind/customer/guides/**`
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`
- `projects/money-mind/docs/arch/ИН-003/runtime.md` — дельта поставки ИН-003

## Бюджет
- Файлов: 8, строк: 1000, проходов: 1.

## Выход
- Заключение: расхождения guides↔infra (есть/нет), `STAGE_EMULATION: ok|n/a`, замечания.
- При необходимости — правки в `customer/guides/**`, `infra/**`, `docs/ci/**`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/customer/guides/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`

## Критерий приёмки шага
- Guides соответствуют infra; шаги/проверки по skill `customer-guides`; секретов нет; зафиксирован статус stage-эмуляции.
