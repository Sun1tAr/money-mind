# Task Packet: ИН-001 / cicd / доставка APK через GitHub Release (ЗД-009, цикл)

## Роль
Исполняет `cicd`. Зона записи: `.github/**`, `infra/**`, `docs/ci/**`, `customer/guides/**`.

## Цель
По решению заказчика (`customer/decisions/ИН-001-delivery-github-release.md`): доставлять APK
через **GitHub Release**, убрать self-hosted серверный пакет (VPS/Docker/TLS/домен) — он не нужен
локальному приложению.

## Входы (читать только это)
- `customer/decisions/ИН-001-delivery-github-release.md`.
- `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `infra/` (`compose.local.yaml`, `compose.prod.yaml`, `env/`, `scripts/`, `README.md`), `customer/guides/`.
- `docs/arch/ИН-001/runtime.md` (для сверки: серверного рантайма нет).

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк; вне — `BLOCKED`.

## Выход
- `.github/workflows/ci.yml`: job создания **GitHub Release** с asset `app-release.apk` (на push в `main`;
  при необходимости — по тегу `v*`), постоянная ссылка `releases/download/<tag>/app-release.apk`.
- Убрать self-hosted серверный пакет: `infra/compose.prod.yaml`, `infra/env/stage.env.example`,
  `infra/env/prod.env.example`, `infra/scripts/{bootstrap-server,deploy,backup,restore}.sh`,
  `customer/guides/server-setup.md`, `customer/guides/backup.md`. `compose.local.yaml` (dev-превью) — оставить.
- `customer/guides/deploy.md` — переписать: короткая инструкция «как скачать и установить APK из GitHub Releases»
  (без VPS/домена/SSH/Docker), с проверкой.
- `docs/ci/pipeline.yaml` — `deploy: github-release` (или аналог), описание релизного job; убрать stage/prod-хост.
- `infra/README.md` — обновить (локальная среда + доставка через Releases).
- При необходимости — обновить узел `ИК-009` (`docs/tree.yaml`) на новый commit.
- Коммит `b4e(ИН-001/ci): APK via GitHub Release …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/infra/**`, `projects/money-mind/docs/ci/**`,
  `projects/money-mind/customer/guides/**`, `projects/money-mind/docs/tree.yaml` (ИК-009).

## Критерий приёмки шага
- CI валиден; релизный job создаёт GitHub Release с `app-release.apk`.
- В репозитории не остаётся инструкций/скриптов про VPS/домен/SSH/Docker-хост (кроме локальной dev-compose).
- Секретов в файлах нет (только имена). `deploy.md` без пустых ячеек и без шагов про сервер.
