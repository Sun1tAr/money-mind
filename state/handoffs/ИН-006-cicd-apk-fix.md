# Handoff: ИН-006 / cicd / исправление сборки APK (ДФ-002/003/004)

STATUS: READY_FOR_G5  CI: valid

## Выполнено
- `.github/workflows/ci.yml` (job `apk`): порядок `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleRelease`; добавлены шаги `Verify synced assets contain ИН-006 code` (`bash infra/scripts/check-apk-assets.sh`) и `Verify APK contains ИН-006 code`; инъекция версии (`versionCode = github.run_number`, `versionName = 0.5.<run_number>`); шапка дополнена.
- `docs/ci/pipeline.yaml`: описаны фикс, пост-проверки `verify-assets`/`verify-apk`, инъекция версии.
- `infra/scripts/check-apk-assets.sh` (новый): проверяет `app.bundle.js` на `ExternalNavigation`/`openBank`, `capacitor.plugins.json` на `@capacitor/app`, `capacitor.settings.gradle` на `:capacitor-app`; при пути к APK — внутри архива; `set -euo pipefail`.
- `customer/guides/deploy.md`: строгий порядок сборки; «Как отличить свежую сборку от старой».

## Решения
- Пост-проверка вынесена в `infra/**` и вызывается дважды (ассеты и APK).
- Версия инкрементируется в CI-раннере (растёт от релиза к релизу); статический бамп не делался.

## Проверки
- YAML `ci.yml`, `pipeline.yaml` парсятся; `bash -n infra/scripts/check-apk-assets.sh` OK.
- Гвард на текущих (устаревших) `android-assets` даёт ожидаемый `exit 1` (детектирует дефект).
- `src/ui/app.bundle.js` содержит `ExternalNavigation`/`openBank`; `node_modules/@capacitor/app/android` присутствует.

## Осталось
- implementer (владелец `android/**`): статический бамп `versionCode`/`versionName` + build-штамп в UI «О сборке».
- `cap sync`/сборка APK — на CI при слиянии в `main`.
- `customer/guides/android-diagnostics.md` — untracked (создан сессией).

## Ограничения
- `shellcheck` не установлен; `cap sync` локально не запускался (пишет в `android/**` вне allowlist `cicd`). Секреты не читались.
