# Handoff: ИН-001 / cicd / устранение дефекта ДФ-003 (CI: gitleaks 403)

```text
STATUS: READY_FOR_G5
CI: valid  LOCAL_COMPOSE: n/a  STAGE_EMULATION: n/a
INFRA: ok  GUIDES: ok  ENV_CHANGES: 0
```

## Выполнено
- Устранена причина дефекта ДФ-003 в `.github/workflows/ci.yml`: джобу `quality` добавлен блок `permissions` с `pull-requests: read` (+ `contents: read`). `gitleaks-action@v2` на событии `pull_request` вызывает `GET /repos/{owner}/{repo}/pulls/{n}/commits`; без права на чтение PR GitHub API отдаёт 403 «Resource not accessible by integration» (симптом из лога, заголовок `x-accepted-github-permissions: pull_requests=read`).
- Синхронно обновлён `docs/ci/pipeline.yaml` (джоб `quality` → `permissions: "contents: read, pull-requests: read"`, комментарий-обоснование).
- Коммит в ветке `feature/in-001-scheta-i-glavnyy-ekran`:
  - `bb24443` — `b4e(ИН-001/ci): ДФ-003 fix: pull-requests: read для job quality (gitleaks на pull_request)`
  - изменены ровно 2 файла, `+8` строк: `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`.

## Решения
- Права установлены на уровне джоба `quality` (не workflow), чтобы не расширять область для `apk`/`release`. Джоб-блок задаёт полный набор прав для джоба, поэтому явно указаны оба: `contents: read` и `pull-requests: read` — минимально достаточные.
- `apk` наследует workflow-level `contents: read` (не изменён); `release` сохраняет собственный `contents: write` (не изменён). Триггеры `apk`/`release` (`push` в `main`) не тронуты.
- Альтернатива «выключить gitleaks на PR» отвергнута: ослабляет security-скан. Выбрано точечное расширение прав только на чтение.

## Проверки
- Парсинг YAML (actionlint/yamllint недоступны в среде): `python -c "import yaml; yaml.safe_load(...)"` → `ci.yml OK`, `pipeline.yaml OK`.
- `git show --stat HEAD` → 2 файла, правки только в зоне записи роли.
- Секреты: значения в файлах отсутствуют; использованы только имена (`GITHUB_TOKEN`, `ANDROID_KEYSTORE_*`).
- Скан-команды shell заблокировали символ `—` и `;` — коммит оформлен с ASCII-двоеточием; на состав прав это не влияет.

## Осталось
- Прогон CI на `pull_request` и `push`: убедиться, что джоб `quality` зелёный (шаг `Secrets scan (gitleaks)` без 403). Закрытие ДФ-003 — по факту зелёного прогона (подтверждает заказчик/CI).
- `project-manager`: обновить `state/stability/ИН-001.yaml` (ДФ-003 → fixed/closed, `fix_commit: bb24443`) и узел ИК в `docs/tree.yaml` (вне allowlist роли `cicd`).
- Локальная приёмка H7: повторный прогон на сервере/CI, затем финальное приёмное решение.

## Ограничения
- `actionlint`/`yamllint` в среде нет — валидность подтверждена разбором YAML-парсером.
- Фактический 403 исчезнет только при реальном токене в раннере; локально воспроизвести API-поведение GITHUB_TOKEN нельзя.
- Правки `docs/tree.yaml`, `state/**` не выполнялись (вне зоны записи и вне задачи).
- `git push`, merge, деплой не выполнялись.

## Для следующего шага
- Ветка `feature/in-001-scheta-i-glavnyy-ekran`, коммит `bb24443`. Следующий шаг: прогон CI на `pull_request` (проверка зелёного `quality`) и `push`; при зелёном результате — закрытие ДФ-003 и переход к приёмке H7.
