# Handoff: ИН-001 / ЗД-009 (CI: сборка APK при слиянии в main)

**STATUS:** READY_FOR_G5
**CI:** valid  **LOCAL_COMPOSE:** up_ok  **STAGE_EMULATION:** n/a
**INFRA:** ok  **GUIDES:** ok  **ENV_CHANGES:** 0 новых в шаге
**COMMIT:** bbe71ed6e5fabc74e50f2e23c1c99ec2f85160b1

### Выполнено
- `.github/workflows/ci.yml`: job `apk` — добавлены `chmod +x android/gradlew` (бит исполнения не сохраняется при коммите с Windows) и запись SHA коммита в сводку (привязка APK к commit). `quality` (lint, typecheck, `test:coverage` ≥ 70 %, gitleaks, `npm audit`, SBOM, `docker compose config`) — push `develop`/`feature/**`/`main` и PR; `apk` (`needs: quality`, только push `main`) — `npm ci` → `build` → `npx cap sync android` → keystore из GitHub Secrets → `assembleRelease` → `app-release.apk`.
- `infra/compose.local.yaml`: добавлен сервис `web` (nginx-превью `src/ui`, `127.0.0.1:8081`); профиль `prototype` (`docs/ui`, `:8080`) сохранён.
- `docs/ci/pipeline.yaml`: раздел `local`, версии Gradle/AGP 8.2.1, шаги `apk` (`chmod +x`), привязка артефакта к commit.
- `customer/guides/deploy.md`: §4 — привязка `app-release.apk` к коммиту `main`, срок хранения 90 дней.

### Решения
- Артефакт — `app-release.apk` (ссылка в `deploy.md`); привязка к commit — через запуск-сессию Actions + SHA в сводке.
- Локальная среда разделена: `web` (превью `src/ui`, по умолчанию) и `prototype` (профиль, `docs/ui`) — по `webDir: 'src/ui'`.
- Реальный дефект CI (неисполняемый `gradlew`, mode 100644) устранён в CI, а не сменой бита в git.
- Узел ИК не трогал (`docs/tree.yaml` вне зоны); commit `bbe71ed` — для оформления сессией.

### Проверки
- `docker compose -f infra/compose.local.yaml config` → exit 0; `--services` → `web`, `prototype`.
- `up -d web` → `healthy`, `/healthz` → ok, `/` → HTML; `--profile prototype up -d` → оба healthy, `:8080/healthz` → ok; затем `down --remove-orphans`.
- `bash -n` для всех `scripts/*.sh` → 0. YAML `ci.yml`, `pipeline.yaml`, `compose.*.yaml` парсятся.
- Секреты — только имена. `deploy.md`: пустых ячеек «Как получить» нет; команды сверены с `infra/scripts/*` и `infra/release/`.

### Осталось
- Сессия: оформить узел ИК (parent `ЗД-009`) с commit `bbe71ed`, `test_refs: [КП-014]`.
- G7: эмуляция stage с нуля — вне этого шага.

### Ограничения
- GitHub Actions локально не запускались (нет раннера); валидность — статическая (YAML + разбор шагов). `git diff` — 5 файлов в зоне `cicd`.

### Для следующего шага
- G6: `reviewer` по изменению инициативы; evidence-бандл G6; трассировка ЗД→ИК.
