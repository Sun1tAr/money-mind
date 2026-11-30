# Task Packet: ИН-001 / implementation / ЗД-008 (fix по ревью G6)

## Цель
Устранить замечания ревью `docs/reviews/ИН-001/ЗД-008.md`. Главное — **B-1 (blocker)**:
подключить локальное хранилище устройства в композицию приложения, чтобы данные сохранялись
между запусками (ТР-008/КП-011, ТЗ §5, РШ-011).

## Замечания ревью (источник)
- **B-1 (blocker):** `src/ui/app.js` (`bootstrap()`) создаёт `createMemoryRepositories(...)`; фабрика
  `createDeviceDb()` / `Sqlite*Repository` не подключены — на устройстве данные теряются.
- **B-2 (medium):** `package.json` `engines.node: ">=20"` несовместим со скриптами
  `node --test --experimental-strip-types` (нужен ≥ 22.6). CI-часть — у роли `cicd`.
- **B-3 (low):** `android/.gitignore` — добавить `keystore.properties`, `*.jks`, `*.keystore`.
- **B-4 (low):** фабрика `createDeviceDb()` не покрыта тестом (путь устройства).
- (смежное) **F-5** из `docs/reviews/ИН-001/ЗД-007.md`: `npm audit` (с dev) показывает high/critical
  в `tar` через `@capacitor/cli` (build-only) — устранить через `overrides`/обновление в `package.json`.

## Входы (читать только это)
- `docs/reviews/ИН-001/ЗД-008.md`, `docs/reviews/ИН-001/ЗД-007.md` (F-5).
- `src/ui/app.js`, `src/data/sqlite-device-driver.ts`, `src/build/build.mjs`.
- `docs/arch/ИН-001/api/contracts.md` — §4 (репозитории), §6 (модель ошибок: состояние «Ошибка»).
- `docs/ui/ИН-001/UI-спецификация.md` — §4 (состояния S1, T-15..T-17 «Ошибка» + «Повторить»).
- `package.json`, `capacitor.config.ts`, `android/.gitignore`.

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк; вне бюджета — `BLOCKED`.

## Выход
- `src/ui/app.js`: `bootstrap()` определяет среду (Capacitor/native vs браузер) и при нативном
  запуске подключает `createDeviceDb()` + `Sqlite*Repository`; в браузере/тестах — прежний путь
  (в т.ч. `window.__MM_REPOSITORIES__` для e2e). Офлайн-инициализация и состояние «Ошибка» (§4, §6).
- `package.json`: `engines.node` → `>=22.6` (или текущий LTS); `overrides`/обновление для устранения
  high/critical в dev-зависимости `tar` (F-5). Скрипты `test`/`test:e2e`/`build` согласованы.
- `android/.gitignore`: `keystore.properties`, `*.jks`, `*.keystore` (B-3).
- При возможности — тест фабрики/интеграции (B-4); если путь устройства не воспроизвести в среде —
  зафиксировать как ограничение с фактами.
- Обновить узел `ИК-008` (новый commit) в `docs/tree.yaml`.
- Коммит `b4e(ИН-001/impl): ЗД-008 fix …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`, `projects/money-mind/docs/tree.yaml` (ИК-008),
  плюс `package.json`, `package-lock.json`, `tsconfig.json`, `capacitor.config.ts`, `android/**`.
- Коммить **только свои файлы**.

## Критерий приёмки шага
- B-1: в композиции приложения используется реальное локальное хранилище (device-драйвер); данные
  сохраняются между запусками; контракт §4 не изменён; e2e по-прежнему зелёные.
- B-2 (package.json), B-3, F-5 устранены; `npm audit --omit=dev` = 0 и dev-зависимости без high/critical.
- Тесты/линтер/сборка зелёные; секретов нет.
