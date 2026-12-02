---
type: runtime
initiative: ИН-004
title: Требования к среде для cicd (delta к ИН-001)
author: solution-architecture
stage: G4b (проект для H4b)
---

# Runtime ИН-004 — требования к среде

Требования для роли `cicd` (G5). Секретов нет — только **имена** переменных. Приложение
локальное: в рантайме серверов, БД-серверов и сети нет [ТЗ §5]. Среда **наследуется от ИН-001**
(`archive/ИН-001/docs/arch/runtime.md`) без изменения; ниже — только дельта ИН-004.

## 1. Среды — без изменений

| Среда | Состав | Изменение ИН-004 |
|---|---|---|
| local | nginx:alpine (прототип, порт 8080) | нет |
| ci | ubuntu-24.04, JDK 17, Android SDK 34, Node LTS | нет |
| device | Android-устройство; данные локальны | нет |

## 2. Инструменты — без изменений

Node LTS, npm, JDK 17, Android SDK (Platform/Build-tools 34), Gradle wrapper (AGP 8.x),
Capacitor 6.x, nginx alpine, Python 3.x. Версии — как в ИН-001; ИН-004 их не меняет.
Новых сервисов и зависимостей рантайма не вводится.

## 3. Локальная разработка (compose) — без изменений

```bash
docker compose -f infra/compose.local.yaml --profile prototype up -d
docker compose -f infra/compose.local.yaml --profile prototype down
```

- Сервис `nginx:alpine`, профиль `prototype`, порт **8080** → 80, том `docs/ui` (**ro**).
- Адрес прототипа ИН-004: `http://localhost:8080/ИН-004/prototype/` [UI §8].
- Новых томов/сервисов/портов ИН-004 не добавляет.

## 4. CI (GitHub Actions) — без изменений

| Триггер | Джоб | Результат |
|---|---|---|
| push `develop`/`feature/**`, PR | lint, test (coverage ≥ 70 %), secrets scan, SCA+SBOM, compose config | отчёты |
| слияние в `main` | + `assembleRelease` | APK-артефакт |

- Доставка APK — GitHub Release (наследуется ИН-001 `adr/005`).
- ИН-004 новых джобов/артефактов не вводит; тесты расширяются под новые КП (миграция, валидация,
  фильтр) — зона G5.

## 5. Переменные окружения (только имена) — без изменений

`JAVA_HOME`, `ANDROID_SDK_ROOT`, `ANDROID_HOME`, `NODE_VERSION`, `GRADLE_OPTS`; секреты подписи
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
(GitHub Secrets). Новых переменных ИН-004 не добавляет. Значения секретов не читаются и не
приводятся.

## 6. Данные, бэкап, миграции (дельта)

- СУБД-сервер не разворачивается; данные — во встроенной SQLite на устройстве.
- **Миграция схемы v1 → v2** (при обновлении приложения): создать `CATEGORY`, добавить
  `ACCOUNT.category_id`/`payment_method`/`payment_value`, `CONFIRMATION.actual_amount_minor`;
  backfill `link` → `payment_method`/`payment_value` для `out`-счетов. Аддитивная,
  идемпотентная, в одной транзакции (`data-model.md §6`). Поле `link` физически не удаляется.
- **Бэкап:** критично — реквизиты способа оплаты являются ПДн (номер карты, телефон). Облачный
  auto-backup Android **обязательно ограничивается** (`android:allowBackup=false` или правило
  исключения приложения), чтобы PII не покидала устройство. См. `threat-model.md TM-N2`.
  Если H4b/Security Champion решит иначе — фиксируется записью в `customer/decisions/` с
  подписями Security Champion и PO (soft-критерий).
- Восстановление — из бэкапа устройства; серверного restore нет.

## 7. Проверки соответствия среде

- `docker compose -f infra/compose.local.yaml config` — валидно (без изменений).
- `bash -n` для `scripts/*.sh` — зона `cicd` (G5).
- Сборка APK воспроизводима из чистого клона; миграция v1→v2 проверяется тестом на подготовленной
  БД версии 1 (зона G5/G6).

## 8. Не создаётся на этом шаге

Артефакты `infra/`, `.github/workflows/*`, `customer/guides/deploy.md` — зона `cicd` (G5).
Здесь зафиксированы только требования к ним.
