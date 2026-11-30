# infra

Пакет локальной среды money-mind. Готовит агент `cicd` по skill `infra-kit`.

Проект — **локальное Android-приложение** (Capacitor/WebView + SQLite). Серверного бэкенда и БД
в рантайме нет (`docs/arch/ИН-001/runtime.md`): данные хранятся только на устройстве.

Доставка APK конечному пользователю — через **GitHub Release** (asset `app-release.apk`,
постоянная ссылка `releases/download/<tag>/app-release.apk`). Self-hosted сервер
(VPS/домен/TLS/Docker-хост) **не используется**: решение заказчика —
`customer/decisions/ИН-001-delivery-github-release.md`. Поэтому в `infra/` остаётся только
локальная среда.

| Файл | Назначение |
|---|---|
| `compose.local.yaml` | Локальная среда; `--profile prototype` — прототипы `docs/ui/<ИН>/prototype/` на :8080; сервис `web` — превью собранного UI на :8081 |
| `nginx/local-prototype.conf` | Конфигурация nginx для локальных превью (`/healthz`) |

## Схема

```mermaid
flowchart LR
  DEV["Слияние в main"] --> CI["GitHub Actions: Gradle assembleRelease"]
  CI --> REL["GitHub Release: asset app-release.apk"]
  REL -->|скачивает заказчик| PHONE["Android-устройство (установка вручную)"]
```

Локально: `docker compose -f infra/compose.local.yaml --profile prototype up -d` → <http://localhost:8080/ИН-001/prototype/>.

Доставка и установка APK — `customer/guides/deploy.md`.
