---
type: api-contracts
initiative: ИН-004
title: Локальные контракты и валидация
author: solution-architecture
stage: G4b (проект для H4b)
---

# Локальные контракты ИН-004

Серверного API нет: приложение локальное, данные на устройстве [ТЗ §5]. Контракты — внутренние
интерфейсы сервисов домена и правила валидации. Наследуют контракты ИН-001
(`archive/ИН-001/docs/arch/api/contracts.md`) без изменения существующих сигнатур; ниже — только
дополнения ИН-004. Секретов и реальных PII-значений здесь нет — только имена полей.

## 1. Дополнения сигнатур сервисов

| Сервис | Метод | Изменение |
|---|---|---|
| `ConfirmationService` | `confirm(accountId, period, actualAmountMinor)` | добавлен параметр фактической суммы; upsert `(account_id, period)` c `actual_amount_minor` |
| `AccountService` | `save(account)` | `account` получает `categoryId`, `paymentMethod`, `paymentValue`; при `type='in'` способ оплаты очищается |
| `CategoryService` | `list()` | список категорий пользователя (для селекта и фильтра) |
| `CategoryService` | `create(name)` | создать категорию; вернуть `{ id, name }` |
| `CategoryService` | `rename(id, name)` / `remove(id)` | переименование / удаление; при удалении `ACCOUNT.category_id → NULL` |
| `MonthViewService` | `build(period, hideDone, categoryFilter)` | добавлен фильтр категории (`null` = все; спец. значение `'none'` = «Без категории») |

Существующие методы (`AccountRepository`, `ConfirmationRepository`, `Validation`, `MonthViewService.build`
без фильтра) сохраняют совместимость; `categoryFilter` — опциональный. [ТР-014]

## 2. Структуры (локальные, имена полей)

```
Account      { id, type: 'in'|'out', title, amountMinor,
               categoryId?: string|null,
               paymentMethod?: 'link'|'app'|'bank'|null,
               paymentValue?: string|null,
               description?, planDay, dueDay, createdAt, updatedAt }
Category     { id, name, createdAt, updatedAt }
Confirmation { id, accountId, period, actualAmountMinor?: number|null, confirmedAt }
```

- `paymentMethod`/`paymentValue` — nullable; при `type='in'` всегда `null`.
- `actualAmountMinor` — nullable только для строк v1; при новой записи обязательна.
- Поле `link` в контрактах v2 отсутствует (deprecated, не читается и не пишется).

## 3. Правила валидации (delta к ИН-001)

| Поле | Правило | Ошибка (UI §3) |
|---|---|---|
| фактическая сумма | непусто, число, `≥ 0`; целое в копейках | «Укажите сумму в рублях»; рамка красная, фокус |
| имя категории | непустое, `≤ 40`, уникальное без учёта регистра | красная рамка, фокус |
| `paymentMethod` | одно из `link`/`app`/`bank` или пусто | — |
| `paymentValue` | при `link` — абсолютный `http(s)` URL; при `bank` — непустая строка (номер карты/телефона); при `app` — пусто | ошибка поля, счёт не сохраняется |
| `categoryId` | ссылка на существующую `CATEGORY` или `null` | — |
| способ оплаты у дохода | при `type='in'` `paymentMethod`/`paymentValue` принудительно `null` | — |

Наследуются без изменения: `title` (1..80), `amount_minor` (≥ 0), `plan_day`/`due_day` (1..31),
`description` (≤ 300). [ТР-014]

## 4. Права доступа

Приложение однопользовательское, без учётной записи [ТЗ §5]. Разделения ролей нет; граница
доступа — устройство и app-private storage. Аутентификация не вводится (ТЗ не требует).
[threat-model §2]

## 5. Ошибки

| Условие | Поведение |
|---|---|
| Невалидная сумма/категория/способ оплаты | операция не выполняется; UI показывает ошибку поля и фокус [UI §3] |
| Дублирующее имя категории | ошибка сохранения; существующая запись не меняется |
| Запись недоступна (ошибка драйвера) | состояние «Ошибка» + «Повторить» (наследуется ИН-001) |
| Повторное подтверждение периода | идемпотентный upsert, одна запись [ТР-003] |

## 6. Непроверенные допущения

- Спец. значение фильтра «Без категории» (`'none'`) — инженерная деталь контракта; UI-текст
  фильтра «Без категории» (UI §5). При ином представлении правится контракт, не UI.
- Точные сигнатуры/язык (JS/TS) уточняются на G5 (`decomposition`/`implementer`); здесь зафиксирован
  состав параметров и правил.
