---
type: runtime
initiative: ИН-006
title: Требования к среде для cicd (delta к ИН-001/ИН-004)
author: solution-architecture
stage: G4b (проект для H4b)
---

# Runtime ИН-006 — требования к среде

Требования для роли `cicd` (G5). Секретов нет — только **имена** переменных. Приложение локальное:
в рантайме серверов, БД-серверов и сети нет. Среда **наследуется от ИН-001/ИН-004** без изменения;
ниже — только дельта ИН-006.

## 1. Среды — без изменений

| Среда | Состав | Изменение ИН-006 |
|---|---|---|
| local | nginx:alpine (прототип, порт 8080) | нет |
| ci | ubuntu-24.04, JDK 17, Android SDK 34, Node LTS | **добавляется шаг e2e** (§4) |
| device | Android-устройство; данные локальны | нет |

## 2. Инструменты — delta

Наследуются: Node LTS, npm, JDK 17, Android SDK (Platform/Build-tools 34), Gradle wrapper (AGP 8.x),
Capacitor 6.x, nginx alpine, Python 3.x.

**Новое ИН-006:**
- **Playwright** (уже используется локально для `tests/ui/*.e2e.spec.ts`, скрипт `test:e2e`) —
  теперь запускается в CI; в CI устанавливается браузер (`npx playwright install --with-deps chromium`).
- **Нативный мост** (`ExternalNavigationPlugin`): новых сервисов рантайма не вводит; код и ресурс
  справочника банков (`assets/bank-directory.json`) собираются в APK вместе с оболочкой.

## 3. Локальная разработка (compose) — без изменений

```bash
docker compose -f infra/compose.local.yaml --profile prototype up -d
docker compose -f infra/compose.local.yaml --profile prototype down
```

- Сервис `nginx:alpine`, профиль `prototype`, порт **8080** → 80, том `docs/ui` (**ro**).
- Адрес прототипа ИН-006: `http://localhost:8080/ИН-006/prototype/` [UI §8].
- Новых томов/сервисов/портов ИН-006 не добавляет.

## 4. CI (GitHub Actions) — дельта: шаг e2e

| Триггер | Джоб | Изменение ИН-006 |
|---|---|---|
| push `develop`/`feature/**`, PR | quality: lint, test (coverage ≥ 70 %), secrets scan, SCA+SBOM, compose config | **+ шаг Playwright e2e** (`test:e2e`); результат влияет на статус пайплайна [ТР-026, КП-027] |
| слияние в `main` | + `assembleRelease` | без изменений |

- e2e защищает навигацию, заголовки дней и тосты (КП-004…007/010–012) [ТР-027, КП-028].
- Шаг поднимает локальный сервер статики приложения и прогоняет Playwright; артефакты — отчёт
  Playwright (HTML/trace) при падении. Точный состав — зона `cicd` (G5).
- Шаг e2e — **сборочный контур, не рантайм приложения**: модель данных и UI не затрагиваются.

## 5. Android-манифест (delta)

- **Package visibility:** узкий блок `<queries>` — launcher-намерение для листа PICK
  (`ACTION_MAIN`/`CATEGORY_LAUNCHER`) **и** точечные `<package>` по каждому банку встроенного
  справочника (для определения «установлен» и явного intent). `QUERY_ALL_PACKAGES` не запрашивается.
  См. `adr/008`, `contracts.md §5`.
- **Справочник банков — ресурс поставки:** `android/app/src/main/assets/bank-directory.json`
  включается в APK (офлайн, `adr/008`); обновление — релизом. Загрузка/валидация — нативный мост
  (`ExternalNavigationPlugin`).
- Компоненты навигации не экспортируются наружу; внешний контент в WebView не загружается
  (наследуется ИН-001).

## 6. Данные, бэкап, миграции (дельта)

- СУБД-сервер не разворачивается; данные — во встроенной SQLite на устройстве.
- **Миграция схемы v2 → v3** (при обновлении приложения): дедупликация имён `CATEGORY` без учёта
  регистра, добавление и backfill нормализованного ключа `CATEGORY.name_key` (trim + Unicode-lowercase),
  создание уникального индекса `ux_category_key`, `schema_version = 3`. Аддитивная, идемпотентная,
  в одной транзакции (`data-model.md §6`). DDL для `payment_value`/`category_id` не требуется.
- **Бэкап:** реквизиты способа оплаты (номер карты/телефона) — ПДн. Облачный auto-backup Android
  **обязательно ограничивается** (`android:allowBackup=false` или правило исключения), чтобы PII
  не покидала устройство (наследуется ИН-004, `threat-model.md` I4). При ином решении — запись в
  `customer/decisions/` с подписями Security Champion и PO (soft-критерий).
- Восстановление — из бэкапа устройства; серверного restore нет.

## 7. Переменные окружения (только имена)

`JAVA_HOME`, `ANDROID_SDK_ROOT`, `ANDROID_HOME`, `NODE_VERSION`, `GRADLE_OPTS`; секреты подписи
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
(GitHub Secrets). **Новых переменных ИН-006 не добавляет.** Значения секретов не читаются и не
приводятся.

## 8. Проверки соответствия среде

- `docker compose -f infra/compose.local.yaml config` — валидно (без изменений).
- `bash -n` для `scripts/*.sh` — зона `cicd` (G5).
- Сборка APK воспроизводима из чистого клона; миграция v2→v3 проверяется тестом на подготовленной
  БД версии 2 с дубликатами имён (зона G5/G6).

## 9. Не создаётся на этом шаге

Артефакты `infra/`, `.github/workflows/*`, `customer/guides/deploy.md` — зона `cicd` (G5).
Здесь зафиксированы только требования к ним.
