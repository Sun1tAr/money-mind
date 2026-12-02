# infra

Пакет локальной среды money-mind. Готовит агент `cicd` по skill `infra-kit`.

Проект — **локальное Android-приложение** (Capacitor/WebView + SQLite). Серверного бэкенда и БД
в рантайме нет (`docs/arch/ИН-001/runtime.md`): данные хранятся только на устройстве.

Доставка APK конечному пользователю — через **GitHub Release** (asset `app-release.apk`,
постоянная ссылка `releases/download/<tag>/app-release.apk`). Self-hosted сервер
(VPS/домен/TLS/Docker-хост) **не используется**: решение заказчика —
`archive/ИН-001/decisions/ИН-001-delivery-github-release.md`. Поэтому в `infra/` остаётся только
локальная среда.

| Файл | Назначение |
|---|---|
| `compose.local.yaml` | Локальная среда; `--profile prototype` — прототипы `docs/ui/<ИН>/prototype/` на :8080; сервис `web` — превью собранного UI на :8081 |
| `nginx/local-prototype.conf` | Конфигурация nginx для локальных превью (`/healthz`) |
| `assets/app-icon.svg` | Утверждённый исходник иконки приложения (копия `Brand/Icons/B⁴e Money Mind Icon.svg`); вход генерации launcher-ресурсов |
| `scripts/gen-launcher-icons.sh` | Генерация launcher-ресурсов Android (`res/mipmap-*`) из `assets/app-icon.svg`; вызывается в CI и вручную (ИН-003, ТР-002) |
| `scripts/check-security-controls.sh` | Проверка обязательных security-контролей ИН-004 (`allowBackup=false`, `usesCleartextTraffic=false`, запрет логирования реквизитов); вызывается в CI и вручную |

## Схема

```mermaid
flowchart LR
  DEV["Слияние в main"] --> CI["GitHub Actions: Gradle assembleRelease"]
  CI --> REL["GitHub Release: asset app-release.apk"]
  REL -->|скачивает заказчик| PHONE["Android-устройство (установка вручную)"]
```

Локально: `docker compose -f infra/compose.local.yaml --profile prototype up -d` → <http://localhost:8080/ИН-001/prototype/>.

Доставка и установка APK — `customer/guides/deploy.md`.

## Иконка приложения (ИН-003, ТР-002)

Launcher-иконка генерируется из утверждённого исходника:

```bash
# из корня репозитория money-mind
bash infra/scripts/gen-launcher-icons.sh
```

Скрипт рендерит `infra/assets/app-icon.svg` в PNG и через `@capacitor/assets@3.0.5`
обновляет `android/app/src/main/res/mipmap-*`. Требуется конвертер SVG→PNG —
`rsvg-convert` (пакет `librsvg2-bin`) или ImageMagick. Тот же шаг выполняется в CI
(`.github/workflows/ci.yml`, задание `apk`).

## Security-контроли ИН-004 (risk: high)

Проверка обязательных контролей из `docs/arch/ИН-004/threat-model.md` §5:

```bash
# из корня репозитория money-mind
bash infra/scripts/check-security-controls.sh
```

Скрипт статически проверяет: `android:allowBackup="false"` (PII не уходит в облачный
бэкап, TM-N2), `android:usesCleartextTraffic="false"` (TM-N4) и отсутствие логирования
полей способа оплаты (TM-N3). Контроли allow-list схем `http(s)` и транзакционной миграции
v1→v2 доказываются unit-тестами. Тот же шаг выполняется в CI (задание `quality`).
