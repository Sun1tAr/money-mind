# Task Packet: ИН-006 / implementation / самопроверка моста в «О приложении»

## Цель
Добавить в диалог «О приложении» (S1) **самопроверку нативного моста** — вызвать плагин напрямую и показать «сырой» результат/ошибку на экране (без adb/Chrome). Нужно для диагностики ДФ-002/003/004 (мост есть в сборке, но внешние переходы не работают).

## Требования
- В «О приложении» — блок «Диагностика» с кнопками:
  - «Проверить переход» → `Capacitor.Plugins.ExternalNavigation.openUrl({ url: "https://example.com" })`; показать сырой результат/ошибку (текст).
  - «Проверить список приложений» → `...listInstalledApps()`; показать количество и первые элементы / сырой ответ.
  - «Проверить банки» → `...listBanks()`; показать список (id/name/installed).
- Показать также `Capacitor.getPlatform()`, `Capacitor.isNativePlatform()`, `Capacitor.PluginHeaders.map(h=>h.name)`.
- Всё в try/catch; ошибку показывать текстом (без падения). Для web — корректное сообщение.
- Правка минимальная, в стиле проекта; прочие экраны не ломать.

## Входы (читать только это)
- `src/ui/screens/home.js` (диалог «О приложении» — `mm-about`), `src/ui/app.js`, `src/ui/styles/home.css`
- `src/native/external-navigation.ts`, `src/services/payment-opener.ts`
- `tests/ui/home.e2e.spec.ts`

## Выход
- Диалог «О приложении» с самопроверкой; тесты; узел ИК в `docs/tree.yaml`; коммит.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/home.js`, `src/ui/app.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`, `docs/tree.yaml` (ИК)

## Критерий приёмки шага
- Кнопки вызывают плагин и показывают результат/ошибку; fallback для web; test/e2e зелёные; прочие экраны целы.
