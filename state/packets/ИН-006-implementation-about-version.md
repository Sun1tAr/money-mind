# Task Packet: ИН-006 / implementation / «О приложении»: версия сборки

## Цель
Аккуратно (малой правкой) добавить в существующую кнопку **«О приложении»** (S1, `src/ui/screens/home.js:328`) отображение **версии приложения** при нажатии. Заодно — компактная строка диагностики доступности нативного моста (для ДФ-002/003/004).

## Требования
- По нажатию «О приложении» открывается диалог (в стиле проекта) со:
  - названием приложения, **версией и номером сборки** — из `@capacitor/app` `App.getInfo()` → `{ name, version, build, id }`;
  - (аккуратно, одной строкой) доступностью нативного моста: `ExternalNavigation` в `Capacitor.PluginHeaders` — например «Нативный мост: есть/нет»;
  - fallback, если `@capacitor/app`/нативный слой недоступны (веб/e2e): показать «версия недоступна (web)» без падения.
- Ничего другого в UI не менять; иконки/поведение кнопки сохранить.

## Входы (читать только это)
- `src/ui/screens/home.js` (стр. ~320–335 — кнопка «О приложении»)
- `src/ui/styles/home.css`, `src/ui/app.js` (композиция/контекст)
- `android/app/build.gradle` (versionName/versionCode)
- `src/native/external-navigation.ts` (проверка доступности моста)
- `tests/ui/home.e2e.spec.ts` (+ существующие диалоги как образец — `src/ui/screens/*-dialog.js`)

## Выход
- Правка кода/стилей/теста; узел ИК в `docs/tree.yaml`; коммит `b4e(ИН-006/impl): «О приложении» — версия`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/home.js`, `src/ui/styles/home.css`, `src/ui/app.js` (при необходимости), `tests/ui/home.e2e.spec.ts`, `android/app/build.gradle` (статический bump `versionCode`/`versionName`), `docs/tree.yaml` (ИК)

## Критерий приёмки шага
- При нажатии «О приложении» видна версия (нативно) и корректный fallback (web); прочие экраны/тесты не сломаны; e2e/unit зелёные; правка минимальна.
