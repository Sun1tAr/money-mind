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
| `PaymentOpener` (новый) | `open(method, value)` | диспетчер открытия способа оплаты по `method` (`link`\|`app`\|`bank`) |
| `PaymentOpener` (новый) | `listInstalledApps()` | список приложений, доступных системе (для листа PICK) |
| `CategoryService` | `listWithCounts()` | список категорий с числом связанных счетов (для S5) |
| `CategoryService` | `rename(id, name)` | переименование; проверка непустоты, длины и уникальности по нормализованному ключу `CATEGORY.name_key` (уникальный индекс `ux_category_key`) |
| `CategoryService` | `remove(id)` | удаление; транзакция `category_id → NULL` + `DELETE` |
| `AccountService` | `save(account)` | `paymentValue` режима `app` несёт идентификатор приложения (уточнение ИН-004) |
| `ExternalNavigationPlugin` (новый) | `openUrl(url)` · `launchApp(appId)` · `listInstalledApps()` · `openBank(value)` | нативные операции ОС (intent, chooser без предпроверки, PackageManager) |

Существующие методы (`CategoryService.list/create`, `AccountService.save`, `MonthViewService.build`,
`Validation`) сохраняют совместимость; `listWithCounts` — дополнительный метод, `list` не меняется.

## 2. Структуры (локальные, имена полей)

```
AppInfo      { id: string, label: string, icon?: string }
OpenResult   { ok: true } | { ok: false, reason: 'not-configured' | 'no-handler' | 'denied' }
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
- `CategoryView.accountCount` — производное значение (не хранится).

## 3. Семантика `PaymentOpener.open`

| `method` | Действие | Условие | Результат |
|---|---|---|---|
| `link` | открыть URL в системном браузере (intent `ACTION_VIEW`) | `value` — абсолютный `http(s)` | `ok` / `no-handler` |
| `app` | запустить приложение явным intent по идентификатору | `value` непустой | `ok` / `not-configured` / `no-handler` |
| `bank` | неявный intent `ACTION_VIEW` по реквизиту + системный chooser ОС, **без предпроверки `queryIntentActivities`**; реквизит в `ClipData` | `value` непустой | `ok` / `not-configured` / `no-handler` |
| `null` | — | способ не задан | `not-configured` |

- Для `app` применяется **явный** intent (целевой пакет = сохранённый идентификатор) — снижает риск
  перехвата (см. `threat-model.md` S1).
- Для `bank` системный chooser формирует ОС; собственного справочника банков нет (Q002). **Предпроверка
  `queryIntentActivities` не выполняется** — она фильтруется видимостью пакетов (Android 11+) и давала
  ложный `no-handler`; chooser же видимостью не ограничен (DEF-02). Открытие (chooser) выполняет
  `open`; внешний переход ОС выполняет **на выборе** пользователя, а не до него (DEF-01). См. `adr/006`.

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
- **Режим «Банк» не опирается на package visibility.** Системный chooser (`startActivity`) не
  ограничен видимостью пакетов приложения, поэтому scheme `bank` в `<queries>` не объявляется, а
  предпроверка `queryIntentActivities` отсутствует (DEF-02). См. `adr/006`.
- Если система не вернула список — пустое состояние и «Повторить» (Q001), а не ошибка.

## 6. Ошибки

| Условие | Поведение |
|---|---|
| Способ оплаты не настроен | `PaymentOpener.open` → `not-configured`; тост «Способ оплаты не настроен», переход к форме счёта |
| Нет обработчика intent | `no-handler`; для `bank` — тост на S1 (реквизит уже скопирован в буфер), для PICK — пустое состояние листа |
| Дублирующее имя категории | `Validation`/уникальный индекс; красная рамка, запись не выполняется |
| Удаление категории без подтверждения | операция не выполняется (диалог D5 обязателен) |
| Запись недоступна (ошибка драйвера) | состояние «Ошибка» + «Повторить» (наследуется ИН-001) |

## 7. Непроверенные допущения

- **Формат deep link/intent банка (F-03) — зафиксирован.** Action `android.intent.action.VIEW`; URI
  `bank://pay?requisite=<percent-encoded реквизит>`; открытие — системный chooser ОС **без предпроверки**
  `queryIntentActivities`; реквизит дополнительно в `ClipData`/буфере обмена (`adr/006`). Единого
  Android-механизма «перевод в банк по реквизиту» не существует (SBP/SberPay/Tinkoff Pay — свои схемы
  через SDK мерчанта; NSPK/СБП требует сгенерированного пейлоада). Поэтому достижимость перехода зависит
  от наличия обработчика `bank://` на устройстве; проверка — ручная (F-02). При требовании поддержки
  конкретных банков/SBP — **новая ИН** (свой справочник исключён Q002).
- **Формат идентификатора приложения** (имя пакета vs компонент) — уточняется на G5.
- Точные сигнатуры/язык (TS) уточняются на G5 (`decomposition`/`implementer`); здесь зафиксирован
  состав параметров и правил.
