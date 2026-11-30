---
type: runtime
initiative: ИН-001
title: Требования к среде для cicd
author: solution-architecture
stage: G4b (проект для H4b)
---

# Runtime ИН-001 — требования к среде

Требования для роли `cicd` (G5). Секреты не приводятся — только **имена** переменных.
Приложение локальное: в рантайме серверов, БД-серверов и сети нет [ТЗ §5, Q002].

## 1. Среды

| Среда | Назначение | Состав |
|---|---|---|
| local | разработка, просмотр UI-прототипа | статический сервер nginx (compose.local) |
| ci | сборка и проверки на GitHub Actions | ubuntu-24.04, JDK, Android SDK, Node |
| device | эксплуатация | Android-устройство; данные локальны |

## 2. Инструменты сборки и версии

| Инструмент | Версия/ограничение | Назначение |
|---|---|---|
| Node.js | LTS (≥ 20) | сборка web-части, Capacitor CLI |
| npm | из Node LTS | зависимости, скрипты |
| JDK | 17 (LTS) | сборка Android (Gradle/AGP) |
| Android SDK | Platform 34, Build-tools 34.0.0 | компиляция APK |
| Gradle | wrapper (`gradlew`), AGP 8.x | сборка APK |
| Capacitor | 6.x | оболочка WebView + плагин SQLite |
| nginx | alpine (compose.local) | раздача прототипа/UI |
| Python | 3.x | `scripts/gen-views.py`, `scripts/gate-verify.py` (контур) |

`minSdk`/`targetSdk` — минимально необходимые для Capacitor 6 (ориентир `minSdk 22`,
`targetSdk 34`); конкретика — на шаге `cicd`, числовые НФТ совместимости в ТЗ не заданы.

## 3. Локальная разработка (compose)

```mermaid
flowchart LR
  DEV["Разработчик"] -->|docker compose --profile prototype up| NG["nginx:alpine<br/>порт 8080"]
  NG -->|volume ro| UI["docs/ui (прототип, ДС)"]
```

- Сервис: `nginx:alpine`; профиль `prototype`.
- Порт: **8080** (хост) → 80 (контейнер).
- Том: `docs/ui` → `/usr/share/nginx/html` (**read-only**).
- Адрес прототипа: `http://localhost:8080/ИН-001/prototype/`.
- Запуск/остановка:

```bash
docker compose -f infra/compose.local.yaml --profile prototype up -d
docker compose -f infra/compose.local.yaml --profile prototype down
```

## 4. CI (GitHub Actions)

Требование заказчика: разработка в `develop`, при слиянии в `main` — сборка APK как артефакт
[`project-cicd-requirement.md`, ТР-011].

| Триггер | Джоб | Результат |
|---|---|---|
| push в `develop`/`feature/**`, PR | lint, test (coverage ≥ 70 %), secrets scan, SCA+SBOM, compose config | отчёты |
| слияние в `main` | + `assembleRelease` | **APK-артефакт** |

```mermaid
flowchart LR
  D["develop / feature/**"] --> CI1["lint · test · secrets · SBOM"]
  CI1 --> M{"слияние в main?"}
  M -->|да| APK["Gradle assembleRelease → app-release.apk"]
  M -->|нет| STOP["только проверки"]
  APK --> ART["Публикация в GitHub Release<br/>asset app-release.apk"]
```

- Артефакты: `app-release.apk`, `sbom.spdx.json`; срок хранения — по настройке репозитория.
- Подпись release-APK — ключ из GitHub Secrets (имена ниже), в файлах репозитория не хранится.
- **Доставка APK — через GitHub Release** (слияние в `main`/тег → asset `app-release.apk`,
  постоянная ссылка, версии); self-hosted хост stage/prod не разворачивается, серверного рантайма
  нет [`adr/005-apk-delivery-github-release.md`].
- Деплоя из CI нет: установка APK на устройство — за заказчиком (sideload с релиза).

## 5. Переменные окружения (только имена)

| Имя | Где | Назначение | Секрет |
|---|---|---|---|
| `JAVA_HOME` | CI | путь к JDK 17 | нет |
| `ANDROID_SDK_ROOT` | CI | путь к Android SDK | нет |
| `ANDROID_HOME` | CI | альтернативное имя SDK | нет |
| `NODE_VERSION` | CI | версия Node | нет |
| `GRADLE_OPTS` | CI | параметры JVM Gradle | нет |
| `ANDROID_KEYSTORE_BASE64` | CI (Secrets) | keystore подписи | **да** |
| `ANDROID_KEYSTORE_PASSWORD` | CI (Secrets) | пароль хранилища | **да** |
| `ANDROID_KEY_ALIAS` | CI (Secrets) | псевдоним ключа | **да** |
| `ANDROID_KEY_PASSWORD` | CI (Secrets) | пароль ключа | **да** |

- В коде/файлах — **только** ссылки на имена; значения — в GitHub Secrets.
- Приложение на устройстве не использует env-секретов (нет сервера).

## 6. Данные, бэкап, миграции

- СУБД-сервер не разворачивается; данные — во встроенной SQLite на устройстве
  (`adr/003-local-storage.md`, `data-model.md`).
- **Бэкап:** по требованию «данные только на устройстве» облачный auto-backup Android
  ограничивается (`android:allowBackup=false` либо правило исключения) — см.
  `threat-model.md TM-I2`. Если H4b решит иначе — фиксируется записью в `customer/decisions/`.
- Миграции схемы — при обновлении приложения, аддитивные и идемпотентные
  (`data-model.md §8`); восстановление — из бэкапа устройства, серверного restore нет.
- Тома в compose — только для прототипа (read-only), персистентных данных CI не создаёт.

## 7. Проверки соответствия среде

- `docker compose -f infra/compose.local.yaml config` — валидно.
- `bash -n` для `scripts/*.sh` (создаёт `cicd` на G5).
- Сборка APK воспроизводима из чистого клона репозитория.

## 8. Не создаётся на этом шаге

Артефакты `infra/`, `.github/workflows/*`, `customer/guides/deploy.md` — зона `cicd` (G5).
Здесь зафиксированы только требования к ним, чтобы G5 имел проверяемый вход.
