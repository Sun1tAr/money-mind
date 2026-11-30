# infra

Пакет развёртывания money-mind. Готовит агент `cicd` по skill `infra-kit`; разворачивает заказчик по `customer/guides/deploy.md`.

Проект — **локальное Android-приложение** (Capacitor/WebView + SQLite). Серверного бэкенда и БД в рантайме нет
(`docs/arch/ИН-001/runtime.md`): данные хранятся только на устройстве. Поэтому stage/prod — это статический хост,
который раздаёт собранный **APK-артефакт** для установки на устройство.

| Файл | Назначение |
|---|---|
| `compose.local.yaml` | Локальная среда; `--profile prototype` — прототипы `docs/ui/<ИН>/prototype/` на :8080 |
| `compose.prod.yaml` | Stage/prod — раздача APK-релиза (`--env-file env/<stage\|prod>.env`) |
| `release/` | Каталог раздачи: `app-release.apk`, `app-release.sha256`, `index.html`, `healthz` (APK не коммитится) |
| `env/stage.env.example`, `env/prod.env.example` | Имена переменных без значений |
| `scripts/bootstrap-server.sh` | Подготовка чистого Ubuntu 24.04+ (Docker, пользователь `deploy`, UFW, swap) |
| `scripts/deploy.sh` | Бэкап → раскладка APK → `up -d` → healthcheck → откат при провале |
| `scripts/backup.sh` | Архив `release/` с ротацией по числу копий |
| `scripts/restore.sh` | Восстановление `release/` из архива с проверкой sha256 и healthcheck |

## Схема

```mermaid
flowchart LR
  DEV["Слияние в main"] --> CI["GitHub Actions: Gradle assembleRelease"]
  CI --> APK["Артефакт app-release.apk"]
  APK -->|скачивает заказчик| HOST["Хост раздачи (nginx + Caddy)"]
  HOST -->|установка вручную| PHONE["Android-устройство"]
```

Локально: `docker compose -f infra/compose.local.yaml --profile prototype up -d` → <http://localhost:8080/ИН-001/prototype/>.
