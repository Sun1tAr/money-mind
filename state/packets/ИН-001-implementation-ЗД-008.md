# Task Packet: ИН-001 / implementation / ЗД-008

## Цель
Собрать Android-оболочку Capacitor и SQLite-драйвер устройства (ЗД-008, РШ-011): APK собирается
из чистого клона; покрыть КП-001, КП-004, КП-011.

## Контекст
Web-UI (ЗД-006/ЗД-007) и контракт драйвера `Db` (ЗД-002) готовы. Версии/ограничения — `runtime.md §2, §5, §6`.
**Важно про зону записи:** часть файлов задачи лежит вне `src/**`/`tests/**` (корневой `package.json`,
`capacitor.config.ts`, `android/**`). Если путь вне твоей зоны записи — верни `BLOCKED` с точным путём
и причиной; **не пропускай молча** и не подменяй его другим файлом.

## Входы (читать только это)
- `docs/arch/ИН-001/runtime.md` — §2 (инструменты/версии), §5 (env), §6 (allowBackup).
- `docs/arch/ИН-001/architecture.md` — §2 (стек), §4 (компоненты/оболочка).
- `docs/ci/pipeline.yaml` — стек и ожидаемые скрипты сборки.
- `src/data/db.ts` (контракт драйвера `Db` из ЗД-002), `src/ui/**`.
- `docs/tree.yaml` — узлы `ЗД-008`, `РШ-011`, `ТР-001`, `ТР-003`, `ТР-008`, `КП-001`, `КП-004`, `КП-011`.

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк; вне бюджета — `BLOCKED`.

## Выход
- `capacitor.config.ts` — `webDir` на `src/ui`.
- `package.json` — скрипты сборки/тестов (`build`, `test`, `test:e2e`), зависимости-фиксация.
- `src/data/sqlite-device-driver.ts` — плагин SQLite как драйвер устройства, реализующий контракт `Db`.
- `android/app/build.gradle`, `android/app/src/main/AndroidManifest.xml` — Gradle (assembleRelease, minSdk/targetSdk под Capacitor 6, JDK 17), `android:allowBackup=false`.
- `tests/device/sqlite-driver.test.ts` — проверка драйвера на контракте `Db`.
- Узел ИК (parent `ЗД-008`) в `docs/tree.yaml`.
- Коммит `b4e(ИН-001/impl): ЗД-008 …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (только ИК под `ЗД-008`).
- Прочие пути (`package.json`, `capacitor.config.ts`, `android/**`) — **вне зоны записи роли**; если они нужны, верни `BLOCKED` с перечнем.

## Критерий приёмки шага
- Драйвер устройства реализует контракт `Db`; сборка APK воспроизводима; `allowBackup=false`.
- КП-001/004/011 покрыты (в объёме устройства/повторяемости).
- При нехватке прав на путь — `BLOCKED`, без обхода.
