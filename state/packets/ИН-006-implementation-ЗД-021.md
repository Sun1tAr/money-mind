# Task Packet: ИН-006 / implementation / ЗД-021

## Цель
Реализовать ЗД-021 «Нативный мост ExternalNavigationPlugin и package visibility; мок-обёртка» по TDD (где применимо); оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-021, РШ-001, ТР/КП-017…020, КП-022, КП-023
- `docs/arch/ИН-006/contracts.md` — §1, §5
- `docs/arch/ИН-006/runtime.md` — §5
- `docs/arch/ИН-006/threat-model.md` — TM-N2/N3/N8
- `docs/arch/ИН-006/H4b.md` — F-02, F-04, F-08
- `android/app/src/main/java/com/b4e/moneymind/MainActivity.java`
- `android/app/src/main/AndroidManifest.xml`
- `src/domain/types.ts` — `AppInfo`, `OpenResult`

## Контракт (из узла ЗД-021)
- Плагин `ExternalNavigationPlugin`: `openUrl(url)`, `launchApp(appId — явный intent по имени пакета)`, `listInstalledApps()` через `PackageManager`, `openBank(value — неявный intent + системный chooser)`.
- Узкий `<queries>` в манифесте, без `QUERY_ALL_PACKAGES` (F-04).
- TS-обёртка `src/native/external-navigation.ts` с интерфейсом, подменяемым моком в тестах (F-02).
- Непрозрачный идентификатор приложения — имя пакета (F-08); реквизиты не логировать.
- test_refs: КП-017…020, КП-022, КП-023.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (5) + ИК. Если Android SDK недоступен для сборки — отметить в Handoff; TS-часть и тесты обязательны.

## Выход
- Java-плагин + правка манифеста/MainActivity; TS-мост; тест; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-021 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `android/app/src/main/java/com/b4e/moneymind/MainActivity.java`, `android/app/src/main/AndroidManifest.xml`, `src/native/external-navigation.ts`, `tests/device/external-navigation.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-021).

## Критерий приёмки шага
- TS-мост с мок-подменой и тестами (F-02); `<queries>` без `QUERY_ALL_PACKAGES`; реквизиты не логируются; КП-017…020/022/023 покрыты на уровне моста/диспетчеризации (полностью — ЗД-022); существующие тесты не сломаны (кроме ожидаемого `repositories.test.ts` — ЗД-023).
