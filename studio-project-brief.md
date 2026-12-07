# Studio Project Brief — money-mind

> Человекочитаемое представление `studio-project-config.yaml` (Studio 5.1). Версия конфигурации: 1, статус: approved.

## Проект

- **Slug:** `money-mind`
- **Название:** money-mind
- **Профиль:** `mobile_application` — нативное/кроссплатформенное мобильное приложение (Android, Capacitor/WebView, SQLite, офлайн).

## Модули

**Выбрано:** `notifications`, `docker`.

| Модуль | Зачем |
|---|---|
| `notifications` | Локальные уведомления/напоминания (реализовано в ИН-002). |
| `docker` | Локальная compose-среда и прототип (`infra/compose.local.yaml`). |

**Отклонено (с причиной):** `web_analytics`, `multilingual`, `authorization_roles`, `external_api_integrations`, `file_upload_processing`, `cloud_vps`, `monitoring_logging`, `backup`, `enhanced_security`, `payment_systems`, `ecommerce`, `crm_integration`, `marketing_integrations`, `admin_panel`, `realtime_websocket`, `copywriting_content`, `seo`, `branding`, `animations_interactions`, `accessibility` — офлайн-приложение без сервера, аккаунтов, внешних интеграций и публичного контента (полные причины — в `studio-project-config.yaml`).

**Подмодуль `seo_articles`:** отклонён (не публичный сайт).

## Требования к поставке

- **CI (базовый стандарт Studio):** обязателен (`required_by_studio`). Дополнительные проверки: `security` (requirement), `e2e` (requirement).
- **CD:** `manual` (источник — `studio_default`, класс `preference`).
- **Инфраструктура:** сервер — `no` (requirement, серверного контура нет); Docker — `yes` (requirement, локальная среда).
- **Доставка артефактов:** `GitHub Release (APK)` (requirement).

## Команда

- **Ядро (включено всегда):** `studio-project-manager`, `studio-understanding`, `studio-back-translation`, `studio-requirements`, `studio-solution-ui`, `studio-solution-architecture`, `studio-delivery-lead`, `studio-cicd`, `studio-decomposition`, `studio-implementer`, `studio-reviewer`, `studio-accumulator`, `studio-archive`, `studio-message-writer`, `studio-system-operator`, `studio-local-acceptance-tester`.
- **Проектные назначения (активированы модулями):**

| Агент | assigned-skills | activated_by |
|---|---|---|
| `studio-solution-architecture` | `studio-design-architecture` | `notifications` |
| `studio-implementer` | `studio-implement-quality`, `studio-design-tests` | `notifications`, `docker` |
| `studio-reviewer` | `studio-review-code` | `notifications`, `docker` |
| `studio-cicd` | `studio-engineer-delivery`, `studio-infra-kit` | `docker` |

## Утверждения

- Project Manager: `approved`; Customer: `approved`. Команда: `approved`.

## Статус миграции Studio 5.1

```mermaid
flowchart LR
  A["v4 (money-mind)"] --> B["dry-run reload-project.py: план 11 файлов"]
  B --> C["нормализация legacy (13 файлов)"]
  C --> D["конфигурация 5.1: config + brief (утверждена)"]
  D --> E["apply: ожидает develop + backup + явное согласие"]
```

- Историю сохраняем; `archive/` неизменяем; approvals/evidence не фабрикуются.
- Миграция выполняется между ИН (сейчас активной ИН нет).
