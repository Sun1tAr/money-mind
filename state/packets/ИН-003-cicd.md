# Task Packet: ИН-003 / cicd

## Цель
Подготовить изменения поставки ИН-003: CI/CD, пакет развёртывания и инструкции заказчика — дельта от ИН-001 с учётом правок (back-button `@capacitor/app`, брендинг launcher, перенос правки ДС `.b4-toast-region` в `Brand/Design/start/components.css`).

## Входы (читать только это)
- `projects/money-mind/docs/arch/ИН-003/architecture.md`, `runtime.md` — дельта стека/поставки
- `projects/money-mind/docs/arch/ИН-003/adr/001-back-button-capacitor.md`, `adr/002-toast-position-design-system.md`
- `projects/money-mind/docs/ui/ИН-003/UI-спецификация.md` — §10/§11 (ДС/тосты)
- `projects/money-mind/.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`
- `projects/money-mind/infra/` — compose, scripts
- `projects/money-mind/customer/guides/deploy.md`
- `projects/money-mind/Brand/` — источник ДС/иконки (для понимания, откуда берётся `components.css`); править `Brand/**` — только если это явно поставлено задачей G5

## Бюджет
- Файлов: 10, строк: 1400, проходов: 1.

## Выход
- Обновления `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `infra/**`, `customer/guides/deploy.md` — в дельте, если требуются (напр. шаг конвертации SVG→launcher, установка `@capacitor/app`, сборка из источника ДС).
- Проверки: `bash -n` скриптов, `docker compose config`, `gen-views --check`.
- Handoff по форме `lean-context` §3.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`, `projects/money-mind/customer/guides/**`

## Критерий приёмки шага
- CI/пакет развёртывания валидны; deploy.md с таблицей переменных без пустых ячеек; шаги/проверки соответствуют skill `customer-guides`; секретов нет; отражены дельты ИН-003.
