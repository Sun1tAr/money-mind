# Handoff: ИН-001 / implementation / ЗД-008

**STATUS:** BLOCKED
**TASK:** ЗД-008  **TESTS:** not_added  **BUILD:** not_run  **COVERAGE:** not_measured
**COMMIT:** none  **CHANGED:** —

## Причина блокировки
ЗД-008 требует записи за пределами зоны роли `implementer` (`projects/money-mind/src/**`,
`projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml`). Из 6 `write_files`
четыре (и вся обвязка Android-проекта) — вне зоны, без них критерий приёмки (APK из чистого
клона, `allowBackup=false`, `webDir=src/ui`) недостижим.

Факт: `package.json`, `capacitor.config.ts`, `android/` отсутствуют; `node_modules/` есть.

### Точные пути вне зоны записи
1. `projects/money-mind/package.json` — скрипты `build`/`test`/`test:e2e`, зависимости Capacitor 6.
2. `projects/money-mind/capacitor.config.ts` — `webDir` на `src/ui`, appId/appName.
3. `projects/money-mind/android/app/build.gradle` — `assembleRelease`, minSdk/targetSdk, JDK 17.
4. `projects/money-mind/android/app/src/main/AndroidManifest.xml` — `android:allowBackup=false`.
   Плюс обвязка Gradle wrapper / `MainActivity` / `settings.gradle` (каталог `android/**`).

В зоне записи (готово к реализации после разблокировки): `src/data/sqlite-device-driver.ts`,
`tests/device/sqlite-driver.test.ts`. Узел ИК не создавался (нет коммита/зелёной сборки).

## Решения
- Молчаливого пропуска/подмены нет: остановился с `BLOCKED` согласно Task Packet.
- Процессного восстановления внутри потока нет: ни одна роль не имеет прав на корень проекта и `android/**`.

## Осталось (после решения владельца)
- Разблокировать ЗД-008 (расширить зону записи роли / переназначить роль / изменить раскладку проекта).
- Указать тест-раннер проекта (сейчас нет `package.json`/`tsconfig.json`).

## Ограничения
- Контракт `Db`, КП, архитектура не менялись; секреты не читались; `git push` не выполнялся; коммит не создавался.
