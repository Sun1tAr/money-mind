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
| `scripts/check-security-controls.sh` | Проверка обязательных security-контролей ИН-004/ИН-006 (`allowBackup=false`, `usesCleartextTraffic=false`, запрет логирования реквизитов, запрет `QUERY_ALL_PACKAGES`); вызывается в CI и вручную |
| `scripts/check-notifications-controls.sh` | Проверка зависимости `@capacitor/local-notifications` в `package.json` и разрешений Android ИН-002 (`POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`) в `AndroidManifest.xml`; вызывается в CI и вручную |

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

## Security-контроли ИН-004/ИН-006 (risk: high)

Проверка обязательных контролей из `docs/arch/ИН-004/threat-model.md` §5 и
`docs/arch/ИН-006/threat-model.md` §5:

```bash
# из корня репозитория money-mind
bash infra/scripts/check-security-controls.sh
```

Скрипт статически проверяет: `android:allowBackup="false"` (PII не уходит в облачный
бэкап, TM-N2), `android:usesCleartextTraffic="false"` (TM-N4), отсутствие логирования
полей способа оплаты (TM-N3) и отсутствие `QUERY_ALL_PACKAGES` — узкая видимость
приложений (TM-N8, ИН-006). Контроли allow-list схем `http(s)`, транзакционной миграции
v1→v2 и дедупликации при миграции v2→v3 доказываются unit-тестами. Тот же шаг выполняется
в CI (задание `quality`).

## Зависимость и разрешения ИН-002 (уведомления)

Единственная новая рантайм-зависимость ИН-002 — плагин локальных уведомлений
`@capacitor/local-notifications ^6.x` (`docs/arch/ИН-002/runtime.md` §1). Он объявляется в
`package.json`, подтягивается `npm ci` и регистрируется `npx cap sync android`; в собранном APK
его наличие проверяет `scripts/check-apk-assets.sh`. Разрешения Android
(`POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`)
задаются в `android/app/src/main/AndroidManifest.xml` (`runtime.md` §3). Проверка того и другого:

```bash
# из корня репозитория money-mind
bash infra/scripts/check-notifications-controls.sh
```

Скрипт только читает файлы. Тот же шаг выполняется в CI (задание `quality`,
`.github/workflows/ci.yml`); миграция схемы v4 и модули напоминаний покрываются unit-тестами
(`tests/**/*.test.ts`, шаг `test:coverage`).

## E2E-проверки ИН-006 (Playwright)

Задание `quality` в CI (`.github/workflows/ci.yml`) прогоняет сквозные тесты
`tests/ui/*.e2e.spec.ts` (`npm run test:e2e`) в реальном Chromium: навигация, заголовки
дней, тосты, способы оплаты (КП-027, КП-028; `docs/arch/ИН-006/runtime.md` §4). Локально —
`npx playwright install --with-deps chromium && npm run test:e2e`. В `infra/` отдельных
сервисов для e2e нет: каждый spec сам поднимает статический сервер приложения (офлайн).

## Проверка контура (G5/G7)

Проект — локальное Android-приложение; self-hosted сервера нет, поэтому классическая эмуляция
«stage с нуля» (`compose.prod.yaml` + `env/stage.env`) **неприменима**: серверного рантайма, БД и
внешних портов в проекте нет (решение `archive/ИН-001/decisions/ИН-001-delivery-github-release.md`).
Эквивалент проверки контура для этого проекта:

1. **Локальная среда (фактически выполнено на G7).**

   ```bash
   docker compose -f infra/compose.local.yaml config -q
   docker compose -f infra/compose.local.yaml --profile prototype up -d
   # web :8081 и prototype :8080 — healthcheck healthy, GET /healthz = 200
   docker compose -f infra/compose.local.yaml --profile prototype down --remove-orphans
   ```

2. **Сборка «из чистого клона»** воспроизводится в CI (задание `apk`): `npm ci` → `npm run build` →
   `npx cap sync android` → `./gradlew assembleRelease`; затем пост-проверки `infra/scripts/check-apk-assets.sh`.
3. **Офлайн e2e** (`npm run test:e2e`) — шаг задания `quality`; поверхности уведомлений ОС
   воспроизводятся только ручной приёмкой на устройстве (H6).

Итог G7: локальная compose поднимается и проходит healthcheck; stage-эмуляция неприменима (обосновано).
