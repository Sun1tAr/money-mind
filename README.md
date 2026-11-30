# money-mind

**Назначение:** локальное Android-приложение — «напоминатель о ежемесячных счетах».
Пользователь ведёт счета двух типов (входящие/исходящие) с полями (наименование, сумма ₽,
ссылка на оплату, описание, планируемая и крайняя даты — числа месяца), видит счета текущего
месяца на главном экране и отмечает оплату/получение. Счета — повторяющиеся ежемесячные шаблоны.

**Ключевое ограничение:** данные хранятся **только на устройстве** (SQLite), без сервера,
учётной записи и сети. Платформа — Android; UI — HTML/CSS/JS на дизайн-системе B⁴e Старт
в оболочке Capacitor (WebView).

## Стек

| Слой | Технология |
|---|---|
| UI | HTML/CSS/JS на дизайн-системе B⁴e Старт (`src/ui/ds/`) |
| Оболочка | Android WebView через Capacitor 6; сборка APK — Gradle (JDK 17) |
| Прикладной слой | сервисы на TS (`src/services/`), домен и валидация (`src/domain/`) |
| Хранение | SQLite на устройстве (`@capacitor-community/sqlite`) через драйвер `Db` |
| Тесты | `node:test` (unit) + Playwright/Chromium (e2e); покрытие — `c8` |

Требуется **Node.js ≥ 22.6** (тесты используют `node --test --experimental-strip-types`).

## Структура

```mermaid
flowchart LR
  P["money-mind/"] --> SRC["src/ — domain, data, services, ui, build"]
  P --> T["tests/ — unit (domain/data/services/device) и e2e (ui)"]
  P --> D["docs/ — tree.yaml, initiatives/, ui/, arch/, views/, reviews/, ci/"]
  P --> C["customer/ — канал заказчика (approvals/, decisions/, guides/)"]
  P --> I["infra/ — локальная dev-compose (nginx-превью)"]
  P --> ST["state/ — run.json, log.md, accumulator.yaml, gates/, evidence/, releases/"]
  P --> A["archive/ — index.md + снимки закрытых ИН"]
```

## Локальная разработка

```powershell
npm ci                    # установка зависимостей (запускает patch-package)
npm run build             # сборка web-UI → src/ui/app.bundle.js
npm test                  # unit-тесты (node:test)
npm run test:coverage     # покрытие (порог ≥ 70 %)
npm run test:e2e          # e2e в реальном браузере (Playwright/Chromium)
npm run typecheck         # tsc --noEmit
npm run lint              # eslint
```

Локальные превью (nginx в Docker):

```powershell
# Собранный web-UI приложения:
docker compose -f infra/compose.local.yaml up -d web          # http://localhost:8081/
# UI-прототипы инициатив (docs/ui/<ИН>/prototype/):
docker compose -f infra/compose.local.yaml --profile prototype up -d   # http://localhost:8080/<ИН>/prototype/
docker compose -f infra/compose.local.yaml --profile prototype down --remove-orphans
```

> В браузере приложение использует временное хранилище; постоянное локальное хранилище
> (SQLite на устройстве) активно только в native-сборке Android.

## CI/CD

CI — GitHub Actions, `.github/workflows/ci.yml` (описание — `docs/ci/pipeline.yaml`).
Разработка — в ветке `develop` (и `feature/**`); слияние в `main` запускает сборку APK.

```mermaid
flowchart LR
  D["push develop / feature/**, pull_request"] --> Q["quality: lint · typecheck · test≥70% · gitleaks · npm audit · SBOM · compose config"]
  Q --> M{"слияние в main?"}
  M -->|да| A["apk: npm ci → build → cap sync android → Gradle assembleRelease"]
  M -->|нет| STOP["только проверки"]
  A --> R["release: GitHub Release (тег v0.0.<run>) с assets app-release.apk + app-release.sha256"]
```

| Job | Когда | Что делает | Артефакт |
|---|---|---|---|
| `quality` | push `develop`/`feature/**`/`main`, PR | lint, typecheck, тесты с покрытием ≥ 70 %, secrets-scan (gitleaks), SCA (`npm audit --audit-level=high`), SBOM (SPDX), проверка `compose config` | `sbom.spdx.json` |
| `apk` | только push в `main` | `npm ci` → `npm run build` → `npx cap sync android` → подпись из GitHub Secrets → `./gradlew assembleRelease` | `app-release.apk` |
| `release` | только push в `main` (needs `apk`) | скачивает `app-release.apk`, считает `sha256`, создаёт **GitHub Release** (тег `v0.0.<run_number>`) с assets | `app-release.apk`, `app-release.sha256` |

Секреты подписи (только **имена**; значения — в GitHub Secrets репозитория):
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

Деплоя из CI нет и отдельного сервера нет: APK доставляется **через GitHub Release** (постоянная
ссылка `…/releases/download/<tag>/app-release.apk`); установка на устройство — за заказчиком.

## Доставка релиза (APK)

Способ доставки зафиксирован в `docs/arch/ИН-001/adr/005-apk-delivery-github-release.md`.
Self-hosted сервер (VPS/домен/Docker/TLS) не используется — приложению он не нужен.

- Соберите APK в CI (слияние `develop → main`) — создаётся GitHub Release с `app-release.apk`.
- Скачайте APK со страницы **Releases** репозитория и установите на телефон.
- Пошагово для пользователя без ИТ-подготовки — `customer/guides/deploy.md`.

```mermaid
flowchart LR
  M["Слияние develop → main"] --> CI["CI: Gradle assembleRelease"]
  CI --> REL["GitHub Release (тег v0.0.N)"]
  REL -->|скачивание ассета| PHONE["Android-телефон"]
```

## Документация инициатив

| Артефакт | Путь |
|---|---|
| ТЗ, обратный перевод | `docs/initiatives/ИН-001/` |
| UI-спецификация и прототип | `docs/ui/ИН-001/` |
| Архитектура, ADR, STRIDE, runtime | `docs/arch/ИН-001/` |
| Представления (требования/задачи/трассировка) | `docs/views/ИН-001/` |
| Ревью | `docs/reviews/ИН-001/` |
| CI-описание | `docs/ci/pipeline.yaml` |
| Состояние процесса | `state/run.json`, `state/log.md`, `state/gates/` |

## Роли

| Роль | Кто |
|---|---|
| Заказчик | владелец студии |
| PO | пользователь (владелец студии) |
| Delivery Lead | владелец студии |
| Security Champion | владелец студии |

Порог покрытия тестами: 70 % (качество тестов важнее процента).

## Статус инициатив

| ИН | Название | Статус | depends_on |
|---|---|---|---|
| ИН-001 | Счета и главный экран | stabilizing | — |
| ИН-002 | Напоминания и уведомления по счетам | planned | ИН-001 |

Работа ведётся командами `/b4e-*` из контура студии (B⁴e Studio).
