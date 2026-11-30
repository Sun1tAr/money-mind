# Task Packet: ИН-001 / solution_architecture / ADR о доставке APK

## Цель
Зафиксировать решение заказчика о способе доставки APK (GitHub Release, без self-hosted сервера)
в ADR; при необходимости — уточнить `runtime.md` (доставка ≠ серверный рантайм приложения).

## Входы (читать только это)
- `customer/decisions/ИН-001-delivery-github-release.md` — решение заказчика.
- `docs/arch/ИН-001/adr/001-no-server-local-app.md` … `004-*`, `runtime.md`, `architecture.md`.
- `.github/workflows/ci.yml`, `infra/README.md`.

## Бюджет
- 1 проход, ≤8 файлов, ≤1200 строк; вне — `BLOCKED`.

## Выход
- `docs/arch/ИН-001/adr/005-apk-delivery-github-release.md` — контекст, решение (доставка APK через
  GitHub Release: тег/`main` → asset `app-release.apk`), альтернативы (Actions artifact, Pages, self-hosted),
  последствия и обратимость. Согласовано с ADR-001 (серверного API/данных нет).
- При необходимости — строка в `runtime.md` §1/§4 о способе доставки (без введения серверного рантайма).
- Узлы РШ `kind: arch` не добавлять, если решение не меняет ТР (доставка — поставка).
- Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/docs/arch/ИН-001/**`.

## Критерий приёмки шага
- ADR-005 корректен и не противоречит ADR-001; фиксирует выбранный способ доставки и последствия.
- Архитектура приложения (локальное, без сервера) не меняется.
