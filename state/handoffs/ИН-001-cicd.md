# Handoff: ИН-001 / cicd (режим build)

**STATUS:** READY_FOR_G5
**CI:** valid  **LOCAL_COMPOSE:** up_ok  **STAGE_EMULATION:** ok
**INFRA:** ok  **GUIDES:** ok  **ENV_CHANGES:** 6

### Выполнено
Пакет CI и развёртывания (все пути в allowlist роли):
- `.github/workflows/ci.yml` — переписан под стек (Capacitor/Gradle): lint → typecheck → test (coverage ≥ 70 %) → gitleaks → npm audit (SCA) → SBOM (SPDX) → compose config; job `apk` только при слиянии в `main` (`Gradle assembleRelease`, артефакты `app-release.apk`, `sbom.spdx.json`).
- `docs/ci/pipeline.yaml` — стек, джобы, артефакты, имена секретов, `compose_local: infra/compose.local.yaml`.
- `infra/compose.prod.yaml` — статический хост раздачи APK: `app` (nginx:1.27-alpine, healthcheck) + `proxy` (caddy:2.8-alpine, 80/443).
- `infra/env/stage.env.example`, `infra/env/prod.env.example` — имена без значений; секретов нет.
- `infra/scripts/deploy.sh`, `backup.sh`, `restore.sh` — идемпотентно, `set -euo pipefail`; `bootstrap-server.sh` без изменений.
- `infra/release/index.html`, `infra/release/healthz`; `infra/release` в `.gitignore`.

### Решения
1. Stage/prod = хост раздачи APK, не серверный рантайм (проект локальный). Серверный бэкенд/БД не вводились.
2. Удалён postgres из `compose.local.yaml` — выдуманный сервер сверх `runtime.md`; профиль `prototype` сохранён, добавлены healthcheck и `infra/nginx/local-prototype.conf`.
3. Push-триггеры: `develop`, `feature/**`, `main`, PR; сборка APK — `if: push && ref==refs/heads/main` (ТР-011/КП-014, РШ-021).
4. Секреты — только имена (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) через `secrets.*`.
5. Версии образов зафиксированы; наружу только proxy 80/443; `restart: unless-stopped`.

### Проверки (фактически выполнены)
- `bash -n` для всех `scripts/*.sh` → exit 0.
- YAML `ci.yml`, `pipeline.yaml` разобраны → ok.
- `docker compose -f infra/compose.local.yaml config -q` ok; `--profile prototype up -d` → healthy, `/healthz`=ok, `index.html`=200, `down`.
- `compose.prod.yaml --env-file <stage.env> config` ok; эмуляция stage `up -d` → `app healthy`; smoke `/healthz`=ok, `/`=200; `down -v`.
- Скрипты end-to-end: `deploy.sh` v1 ok, повтор идемпотентен (тот же sha256); v2 → новый sha256; `backup.sh` 3 архива с ротацией; `restore.sh` sha256 совпал + healthcheck, откат сработал.

### Осталось / зависимости (для implementer)
- В `src/` пока `.gitkeep`: CI ожидает `package.json` со скриптами `lint`, `typecheck`, `test:coverage`, `build`, `package-lock.json`, `coverage/coverage-summary.json` (reporter `json-summary`), `capacitor.config.*`, `android/` с Gradle-wrapper (`android/keystore.properties`).
- `actionlint`/`shellcheck` в среде недоступны — CI проверен разбором YAML и ревью action-refs.

### Ограничения
- Публичных контрактов нет; секреты не читались. `docs/tree.yaml` не изменялся. `bootstrap-server.sh` не менялся.
- Пути записи: `.github/**`, `infra/**`, `docs/ci/**`, `customer/guides/**` — вне allowlist изменений нет.

### Для следующего шага
- Verifier G5: сверить `docs/ci/pipeline.yaml` ↔ `ci.yml`, таблицы переменных в `customer/guides/deploy.md`, состав `infra/`; прогнать `docker compose config` + `up -d`/healthcheck → `down`.
