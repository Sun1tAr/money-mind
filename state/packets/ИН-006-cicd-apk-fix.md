# Task Packet: ИН-006 / cicd / исправление сборки APK (ДФ-002/003/004)

## Цель
Починить сборку/поставку APK, чтобы в артефакт попадал код ИН-006 (нативный мост). Причина ДФ-002/003/004 — устаревшие ассеты в APK, а не код (см. `docs/arch/ИН-006/mobile-bridge-diagnostics.md`).

## Факты (из диагностики)
- `android/app/src/main/assets/public/app.bundle.js` не содержит `ExternalNavigation`/`openBank` (упакован старый бандл); `src/ui/app.bundle.js` — содержит.
- `android/.../capacitor.config.json` = «Счета» (до ИН-003) → `npx cap sync` не пересобирал ассеты.
- `@capacitor/app` отсутствует в `capacitor.plugins.json`/gradle (добавляет `cap sync`).
- CI job `apk` (`needs: quality`) не выпускал APK из-за падения `quality` (ДФ-001, исправлен).

## Что сделать
- Гарантировать порядок в пайплайне APK: `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleRelease` (проверить/упорядочить шаги в `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`).
- **Пост-проверка артефакта** (падать, если APK не содержит код ИН-006): в собранном `android/app/src/main/assets/public/app.bundle.js` есть `ExternalNavigation`; в `capacitor.plugins.json` (или gradle) присутствует `@capacitor/app`.
- Инкремент версии сборки (`versionCode` и `versionName`) — чтобы обновление встало поверх предыдущего APK.
- Актуализировать `customer/guides/deploy.md`: как отличить свежую сборку (версия/штамп), порядок сборки.
- При необходимости — `docs/ci/**`, `infra/**`.

## Входы (читать только это)
- `docs/arch/ИН-006/mobile-bridge-diagnostics.md`
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`
- `android/app/build.gradle`, `android/app/capacitor.build.gradle`, `android/app/src/main/assets/capacitor.config.json`
- `capacitor.config.ts`, `package.json`
- `customer/guides/deploy.md`

## Выход
- Исправленные CI/инфра/инструкции; Handoff по форме `lean-context` §3.

## Запись
- `.github/workflows/**`, `docs/ci/**`, `infra/**`, `customer/guides/**`, `android/app/build.gradle` (только версия), `capacitor.config.ts` (при необходимости)

## Критерий приёмки шага
- Пайплайн APK гарантирует `cap sync` и свежий бандл; пост-проверка артефакта на присутствие кода ИН-006; версия инкрементирована; инструкции обновлены.
