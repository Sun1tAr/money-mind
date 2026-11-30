# Проект money-mind

Контекст уточняется.

**Назначение:** уточняется.

Создан `/b4e-init` (B⁴e Studio v3). Работа — командами `/b4e-*` из контура студии.

## Роли

| Роль | Кто |
|---|---|
| Заказчик | владелец студии |
| PO | пользователь (владелец студии) |
| Delivery Lead | владелец студии |
| Security Champion | владелец студии |

Порог покрытия тестами: 70 % (v4). Качество тестов важнее процента.

## Структура

```mermaid
flowchart LR
  P["money-mind/"] --> D["docs/ — tree.yaml, initiatives/, ui/, arch/, views/, reviews/, ci/"]
  P --> C["customer/ — канал заказчика"]
  P --> I["infra/ — compose, скрипты сервера"]
  P --> S["state/ — run.json, log.md, accumulator.yaml, input/"]
  P --> A["archive/ — index.md + снимки ИН"]
  P --> X["src/, tests/"]
```

Локально: `docker compose -f infra/compose.local.yaml up -d`.
