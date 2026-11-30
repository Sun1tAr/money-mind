# Task Packet: ИН-001 / ЗД-009 (CI: сборка APK при слиянии в main)

## Роль
Исполняет `cicd` (зона записи: `.github/**`, `infra/**`, `docs/ci/**`, `customer/guides/**`).

## Цель
Привести CI и инфраструктуру к фактическому стеку (Android-проект ЗД-008) и закрыть КП-014:
на слияние в `main` — сборка APK (`Gradle assembleRelease`) как артефакт, привязанный к commit.

## Входы (читать только это)
- `docs/tree.yaml` — узлы `ЗД-009`, `РШ-021`, `ТР-011`, `КП-014`, `ЗД-008`.
- `docs/arch/ИН-001/runtime.md` — §2 (инструменты/версии), §4 (CI), §5 (имена env/секретов).
- Текущие `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `infra/compose.local.yaml`, `customer/guides/deploy.md`.
- `package.json` (скрипты `build`, `test`, `test:e2e`, `typecheck`, `lint`, `test:coverage`), `capacitor.config.ts`, `android/**`.

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк; вне бюджета — `BLOCKED`.

## Выход
- `.github/workflows/ci.yml`: на push `feature/**` и PR — lint, typecheck, test (покрытие ≥ 70 %), secrets scan, SCA+SBOM, `docker compose config`; на слияние в `main` — `npx cap sync android` + `./gradlew assembleRelease`, артефакт `app-release.apk`, привязанный к commit, подпись — только из GitHub Secrets.
- `infra/compose.local.yaml` — приведён к стеку (nginx-превью web-UI; прототип-профиль сохранён).
- `docs/ci/pipeline.yaml` — актуализировано (ключ `compose_local`, джобы, артефакты).
- `customer/guides/deploy.md` — таблица переменных без пустых ячеек «Как получить»; шаги согласованы с фактическим `infra/`.
- Узел ИК (parent `ЗД-009`) — **если роль может**; иначе зафиксировать commit в Handoff для сессии.
- Коммит и Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`, `projects/money-mind/customer/guides/**`.

## Критерий приёмки шага
- CI валиден; секретов в файлах нет (только имена); `docker compose -f infra/compose.local.yaml config` ok.
- `deploy.md` без пустых ячеек; шаги и проверки согласованы с `infra/`.
- КП-014 покрыт (сборка APK при слиянии в main).
