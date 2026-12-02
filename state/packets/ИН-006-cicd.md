# Task Packet: ИН-006 / cicd

## Цель
Обеспечить воспроизводимую поставку ИН-006 (поток 3, гейт G5): добавить шаг Playwright e2e в CI, синхронизировать инфраструктуру и инструкции заказчику.

## Контекст
- ИН-006, `active`. Архитектура принята (H4b, `risk: high`). Ключевое для CI — НК-010: шаг Playwright e2e в job `quality`.
- Инфраструктура: `infra/compose.local.yaml` (профиль prototype), `infra/scripts/check-security-controls.sh`, `infra/README.md`; CI — `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`; инструкции — `customer/guides/deploy.md`.
- Архитектура: `docs/arch/ИН-006/runtime.md` (шаг e2e в job quality; `<queries>`; миграция v3; PII-бэкап), `threat-model.md` (контроли 1–5), `H4b.md` (F-01…F-08).

## Входы (читать только это)
- `.github/workflows/ci.yml`
- `docs/ci/pipeline.yaml`
- `infra/compose.local.yaml`
- `infra/README.md`
- `infra/scripts/check-security-controls.sh`
- `docs/arch/ИН-006/runtime.md`
- `docs/arch/ИН-006/threat-model.md`
- `customer/guides/deploy.md`
- `package.json`
- `capacitor.config.ts`

## Бюджет
- Файлов: 10, строк: 1500, проходов: 1. Вне бюджета — `BLOCKED` с вопросом.

## Выход
- CI: шаг Playwright e2e в job `quality` (`.github/workflows/ci.yml`, при необходимости `docs/ci/pipeline.yaml`), с `test_refs` e2e-КП (КП-027/028).
- Инфраструктура/инструкции: при необходимости — обновление `infra/` и `customer/guides/deploy.md` (таблица переменных, таблица изменений env по ИН-006, шаги и проверки) по skill `customer-guides`.
- Handoff по форме `lean-context` §3.

## Запись
- `.github/workflows/**`, `docs/ci/**`, `infra/**`, `customer/guides/**`

## Критерий приёмки шага (G5)
- CI валиден и содержит шаг e2e; `docker compose -f infra/compose.local.yaml config` валиден; `bash -n` скриптов ok; `customer/guides/deploy.md` — таблица переменных без пустых ячеек, таблица изменений env по ИН-006; секретов в файлах нет.
