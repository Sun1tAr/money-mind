# Task Packet: ИН-001 / cicd / устранение дефекта ДФ-004 (job apk: Setup Android SDK)

## Роль
Исполняет `cicd`, режим `build` (короткий цикл исправления). Зона записи:
`projects/money-mind/.github/**`, `projects/money-mind/infra/**`,
`projects/money-mind/docs/ci/**`, `projects/money-mind/customer/guides/**`.

## Цель
Устранить дефект стабилизации **ДФ-004**: в CI джоб `apk` падает на шаге `Setup Android SDK`,
поэтому APK не собирается и GitHub Release не публикуется. Заказчик: без устранения дефекта
точка H7 не проходит. Нужно, чтобы джоб `apk` (и следующий `release`) проходили на слиянии/push
в `main`.

## Симптом (факты из лога, без диагноза)
- Джоб: `apk`; шаг: `Setup Android SDK` (`android-actions/setup-android@v3`).
- Лог: показан диалог лицензий Android SDK (`Accept? (y/N): All SDK package licenses accepted`),
  затем вызов `sdkmanager tools` →
  `Warning: Failed to find package 'tools'` →
  `Error: The process '.../sdkmanager' failed with exit code 1`
  (`/home/runner/work/_actions/android-actions/setup-android/v3/dist/index.js`).
- Предшествующий джоб `quality` при этом прошёл (джоб `apk` `needs: quality` запустился).
- Раннер: `ubuntu-24.04`. В workflow заданы `ANDROID_PLATFORM: 34`, `ANDROID_BUILD_TOOLS: 34.0.0`.

## Входы (читать только это)
- `projects/money-mind/.github/workflows/ci.yml` — джоб `apk`, шаги `Setup Android SDK`,
  `Install Android platform and build-tools`.
- `projects/money-mind/docs/ci/pipeline.yaml` — описание джоба `apk` (setup jdk/android-sdk/gradle).
- `projects/money-mind/state/stability/ИН-001.yaml` — запись ДФ-004 (симптом).
- `projects/money-mind/docs/arch/ИН-001/runtime.md` — версии/ограничения Android-сборки (при необходимости).

## Бюджет
- 1 проход, ≤6 файлов, ≤800 строк; вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- Правка `.github/workflows/ci.yml`: шаг(и) настройки Android SDK в джобе `apk` проходят на
  `ubuntu-24.04`; устанавливаются нужные `platforms;android-34` и `build-tools;34.0.0`;
  `./gradlew assembleRelease` выполняется; артефакт `app-release.apk` формируется.
  Триггеры и состав джобов `apk`/`release` по существу не меняются; подпись — только из GitHub Secrets.
- При необходимости — синхронная правка `docs/ci/pipeline.yaml`.
- Секреты — только имена; значений в файлах нет.
- Коммит в ветке `feature/in-001-scheta-i-glavnyy-ekran`:
  `b4e(ИН-001/ci): ДФ-004 fix …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/.github/**`, `projects/money-mind/docs/ci/**`,
  при необходимости `projects/money-mind/infra/**`, `projects/money-mind/customer/guides/**`.
- `docs/tree.yaml` не трогает (узел ИК обновляет `project-manager`).
- `git push` не выполняется; merge и деплой — человек.

## Критерий приёмки шага
- CI-конфиг валиден; шаг настройки Android SDK в джобе `apk` не падает по причине
  «Failed to find package 'tools'»; APK собирается; job `release` может опубликовать GitHub Release.
- Дефект ДФ-004 закрывается по факту зелёного прогона джоба `apk`/`release` на `main`
  (подтверждает заказчик/CI).
