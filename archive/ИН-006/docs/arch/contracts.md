---
type: api-contracts
initiative: ИН-006
title: Локальные контракты и валидация — открытие по типу, выбор приложения, категории
author: solution-architecture
stage: G4b (проект для H4b)
---

# Локальные контракты ИН-006

Серверного API нет: приложение локальное, данные на устройстве. Контракты — внутренние интерфейсы
сервисов домена, нативного моста и правила валидации. Наследуют контракты ИН-001/ИН-004
(`archive/ИН-004/docs/arch/api/contracts.md`) без изменения существующих сигнатур; ниже — только
дополнения ИН-006. Секретов и реальных PII-значений здесь нет — только имена полей.

## 1. Дополнения сигнатур

| Сервис / порт | Метод | Изменение |
|---|---|---|
| `PaymentOpener` (новый) | `open(method, value, options?)` | диспетчер открытия способа оплаты по `method` (`link`\|`app`\|`bank`); для `bank` без `bankId` возвращает `choose` со списком банков, с `bankId` — выполняет переход |
| `PaymentOpener` (новый) | `listInstalledApps()` | список приложений, доступных системе (для листа PICK) |
| `CategoryService` | `listWithCounts()` | список категорий с числом связанных счетов (для S5) |
| `CategoryService` | `rename(id, name)` | переименование; проверка непустоты, длины и уникальности по нормализованному ключу `CATEGORY.name_key` (уникальный индекс `ux_category_key`) |
| `CategoryService` | `remove(id)` | удаление; транзакция `category_id → NULL` + `DELETE` |
| `AccountService` | `save(account)` | `paymentValue` режима `app` несёт идентификатор приложения (уточнение ИН-004) |
| `ExternalNavigationPlugin` (новый) | `openUrl(url)` · `launchApp(appId)` · `listInstalledApps()` · `listBanks()` · `openBank(bankId, value)` | нативные операции ОС (intent, PackageManager, справочник банков; явный intent по пакету для `bank`) |

Существующие методы (`CategoryService.list/create`, `AccountService.save`, `MonthViewService.build`,
`Validation`) сохраняют совместимость; `listWithCounts` — дополнительный метод, `list` не меняется.

## 2. Структуры (локальные, имена полей)

```
AppInfo      { id: string, label: string, icon?: string }
BankInfo     { id: string, name: string, installed: boolean }   // элемент CHOOSE (из справочника)
BankEntry    { id, name, packageName, deepLink?, requisiteParam?, appLink? } // справочник (поставка)
OpenResult   { ok: true }
             | { ok: false, reason: 'not-configured' | 'no-handler' | 'denied' }
             | { ok: false, reason: 'choose', options: BankInfo[] }   // режим bank до выбора
Category     { id, name, createdAt, updatedAt }                 // наследуется ИН-004
CategoryView { ...Category, accountCount: number }              // listWithCounts
Account      { id, type, title, amountMinor,
               categoryId?: string|null,
               paymentMethod?: 'link'|'app'|'bank'|null,
               paymentValue?: string|null,
               description?, planDay, dueDay, createdAt, updatedAt }
```

- `paymentValue` режима `app` — идентификатор приложения (непрозрачная строка) либо `null`
  (не выбрано). Для `link` — абсолютный `http(s)` URL; для `bank` — номер карты или телефона.
- `BankInfo` — элемент CHOOSE: `id`/`name` из справочника, `installed` вычисляется нативным слоем
  (`PackageManager`); список сортируется «установленные первыми». `BankEntry` — запись ресурса
  `assets/bank-directory.json` (`adr/008`); в UI не выходит.
- `CategoryView.accountCount` — производное значение (не хранится).

## 3. Семантика `PaymentOpener.open`

| `method` | Действие | Условие | Результат |
|---|---|---|---|
| `link` | открыть URL в системном браузере (intent `ACTION_VIEW`) | `value` — абсолютный `http(s)` | `ok` / `no-handler` |
| `app` | запустить приложение явным intent по идентификатору | `value` непустой | `ok` / `not-configured` / `no-handler` |
| `bank` (без `bankId`) | **внешнего перехода нет**; резолв справочника, возврат списка для CHOOSE | `value` непустой | `choose` (со `options`) / `not-configured` |
| `bank` (с `bankId`) | **явный** intent по пакету выбранного банка (`deepLink` с реквизитом или `getLaunchIntentForPackage`); реквизит в `ClipData` | `value` непустой, `bankId` из справочника | `ok` / `not-configured` / `no-handler` |
| `null` | — | способ не задан | `not-configured` |

- Для `app` применяется **явный** intent (целевой пакет = сохранённый идентификатор) — снижает риск
  перехвата (см. `threat-model.md` S1).
- Для `bank` используется **встроенный справочник** (`adr/008`): `open('bank', value)` только открывает
  CHOOSE (внешнего перехода нет, DEF-01), `open('bank', value, {bankId})` выполняет **явный** intent по
  пакету — целевой пакет известен, chooser не участвует, риск перехвата снижен (TM-N7). Реквизит
  всегда дополнительно в буфере. Нет банка в справочнике → «Моего банка нет в списке» (копирование).

## 4. Правила валидации (delta к ИН-004)

| Поле | Правило | Ошибка (UI §3) |
|---|---|---|
| имя категории | непустое, ≤ 40, **уникальное без учёта регистра** | «Укажите название категории»; красная рамка, фокус |
| `paymentValue` при `link` | абсолютный `http(s)` URL | ошибка поля, счёт не сохраняется |
| `paymentValue` при `app` | пусто (не выбрано) или непустой идентификатор приложения | — |
| `paymentValue` при `bank` | непустая строка (номер карты/телефона) | ошибка поля, счёт не сохраняется |

Наследуются без изменения: `title` (1..80), `amountMinor` (≥ 0), `planDay`/`dueDay` (1..31),
`description` (≤ 300), правила способа оплаты ИН-004.

## 5. Права и видимость (permissions)

- Приложение однопользовательское, без учётной записи; разделения ролей нет. Граница доступа —
  устройство и app-private storage.
- **Package visibility (Android 11+).** Для листа PICK приложение перечисляет приложения,
  доступные системе. Используется узкий блок `<queries>` (намерение `ACTION_MAIN`/`CATEGORY_LAUNCHER`);
  `QUERY_ALL_PACKAGES` не запрашивается. См. `adr/002`, `threat-model.md` I2/TM-N8.
- **Режим «Банк» — точечная видимость пакетов.** Для определения «приложение банка установлено» и
  явного intent в `<queries>` объявляются **`<package>` по каждому банку справочника** (`adr/008`);
  `QUERY_ALL_PACKAGES` **не** запрашивается. Список пакетов ограничен справочником (не «все банки»).
  См. `adr/008`, `threat-model.md` TM-N8.
- Если система не вернула список — пустое состояние и «Повторить» (Q001), а не ошибка.

## 6. Ошибки

| Условие | Поведение |
|---|---|
| Способ оплаты не настроен | `PaymentOpener.open` → `not-configured`; тост «Способ оплаты не настроен», переход к форме счёта |
| Нет приложения банка | `no-handler`; для `bank` — тост на S1 (реквизит уже скопирован в буфер); банка нет в справочнике → «Моего банка нет в списке» (копирование) |
| Система не вернула список приложений (PICK) | пустое состояние листа + «Повторить» (Q001) |
| Дублирующее имя категории | `Validation`/уникальный индекс; красная рамка, запись не выполняется |
| Удаление категории без подтверждения | операция не выполняется (диалог D5 обязателен) |
| Запись недоступна (ошибка драйвера) | состояние «Ошибка» + «Повторить» (наследуется ИН-001) |

## 7. Непроверенные допущения

- **Механизм банка (F-03) — зафиксирован (`adr/008`).** Лист CHOOSE со списком банков из офлайн-справочника;
  открытие — явный intent по пакету выбранного банка; fallback — копирование реквизита. **Содержание
  справочника (пакеты, deep links) задаёт заказчик** — значения не выдумываются
  (`adr/008 §Что нужно от заказчика`). Единого Android-механизма «перевод в банк по реквизиту» по-прежнему
  нет (SBP/SDK — вне границ офлайн-ИН, кандидат на новую ИН).
- **Формат идентификатора приложения** (имя пакета vs компонент) — уточняется на G5.
- Точные сигнатуры/язык (TS) уточняются на G5 (`decomposition`/`implementer`); здесь зафиксирован
  состав параметров и правил.
