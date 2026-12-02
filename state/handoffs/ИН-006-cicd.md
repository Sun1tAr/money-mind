# Handoff: ИН-006 / cicd

STATUS: READY_FOR_G5  CI: valid  LOCAL_COMPOSE: up_ok

## Выполнено
- `.github/workflows/ci.yml`: шаг Playwright e2e в job `quality` (install chromium, `npm run test:e2e`, upload `playwright-report` при падении); security-controls → (ИН-004, ИН-006); релизный тег `v0.0.<run>` → `v0.5.<run>`.
- `docs/ci/pipeline.yaml`: `stack.playwright`, шаги `playwright-install`+`e2e`, артефакт `playwright-report`, TM-N8, тег `v0.5.<run>`.
- `infra/scripts/check-security-controls.sh`: обязательный контроль TM-N8 (fail при `QUERY_ALL_PACKAGES`).
- `infra/README.md`: security-контроли ИН-004/ИН-006, раздел e2e.
- `customer/guides/deploy.md`: раздел «Изменения в релизе ИН-006», e2e, версия `v0.5.<номер>`.
- Версия 0.5: `package.json` 0.1.0→**0.5.0**; `package-lock.json` root ×2 →**0.5.0**; `android/app/build.gradle` `versionName` "1.0"→**"0.5.0"** (`versionCode 1` не понижен); тег `v0.5.<run>`.

## Итоговые значения версии
| Место | Было | Стало |
|---|---|---|
| package.json version | 0.1.0 | 0.5.0 |
| package-lock root ×2 | 0.1.0 | 0.5.0 |
| build.gradle versionName | "1.0" | "0.5.0" |
| versionCode | 1 | 1 |
| CI тег | v0.0.<run> | v0.5.<run> |

## Решения
- `versionName`=`0.5.0` (semver), согласован с package.json; `versionCode` оставлен 1 (не понижается).
- e2e через `npm run test:e2e` (срабатывает `pretest:e2e`→build); отчёт HTML при падении.
- TM-N8 = запрет `QUERY_ALL_PACKAGES` (наличие узкого `<queries>` — проверка ревью).

## Проверки
- `bash -n` скриптов ok; `check-security-controls.sh` ok (TM-N2/N4/N8/N3); `docker compose config` ok, `up -d` healthy, `down` ok; YAML ci.yml/pipeline.yaml valid; JSON package.json/lock valid; секретов нет; таблицы deploy.md без пустых ячеек.

## Осталось
- Нет. BLOCKED по версии снят (allowlist расширен).
- Вне деплоя не проверено: сборка APK (нет Android SDK), `npm run build` (пишет в `src/ui/`).

## Ограничения
- Секреты не читались; правки в разрешённых путях + расширенный allowlist (`package.json`, `package-lock.json`, `android/app/build.gradle`).
- `docs/tree.yaml`/`docs/views/ИН-006/Задачи.md` изменены `decomposition`.

## Для следующего шага
- Verifier G5: версия 0.5.0/тег `v0.5.<run>`, шаг e2e, deploy.md, отсутствие секретов.
