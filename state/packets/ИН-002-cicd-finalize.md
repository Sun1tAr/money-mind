# Task Packet: ИН-002 / cicd / finalize (G7)

## Цель
Финализировать инструкции заказчику и сверить пакет развёртывания по skill `customer-guides`: `customer/guides/` ↔ фактический `infra/`; эмуляция контура (для локального приложения — применимо/неприменимо) по факту.

## Входы (читать только это)
- `customer/guides/` (все файлы), `infra/` (compose, скрипты), `docs/ci/pipeline.yaml`.
- `docs/arch/ИН-002/runtime.md` — дельта среды.
- Skill `customer-guides`, `engineer-delivery`, `infra-kit`.

## Бюджет
≤ 8 файлов, ≤ 1200 строк, 1 проход.

## Выход
- Обновлённые при необходимости `customer/guides/**`, `infra/**`, `docs/ci/**`.
- Handoff: расхождения guides↔infra (или их отсутствие); статус эмуляции контура; подтверждение по skill `customer-guides`.

## Разрешённая запись
- `projects/money-mind/customer/guides/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`.

## Критерий приёмки шага
- `customer/guides/` соответствуют `infra/`; таблица переменных без пустых ячеек; секретов нет; эмуляция контура отражена (для локального приложения — обосновано).
