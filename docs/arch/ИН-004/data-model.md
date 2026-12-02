---
type: data-model
initiative: ИН-004
title: Модель данных — фактическая сумма, категории, способ оплаты
author: solution-architecture
stage: G4b (проект для H4b)
---

# Модель данных ИН-004

Домен — локальные счета пользователя. Хранение только на устройстве, без сервера
[ТЗ §5, §6; `archive/ИН-001/docs/arch/data-model.md`]. Базовая модель ИН-001
(`ACCOUNT`, `CONFIRMATION`) **наследуется ссылкой, не копией**; ниже — только изменения ИН-004
и полная схема версии **2** для читаемости.

Совместимость: изменения **аддитивны**; модель учёта, повторяемость и `UNIQUE(account_id,
period)` не меняются (ТР-014, КП-015). Схема: `schema_version` 1 → **2**.

## 1. Изменения относительно ИН-001 (delta)

| # | Изменение | Источник | Тип |
|---|---|---|---|
| D1 | `CONFIRMATION.actual_amount_minor` — фактическая сумма закрытия периода | НК-002; ИН-004-Q001; R1 (`ИН-004-H3.md`) | новое поле |
| D2 | Новая сущность `CATEGORY` (список ведёт пользователь) | НК-003; ИН-004-Q002 | новая таблица |
| D3 | `ACCOUNT.category_id` — ровно одна категория на счёт (FK, nullable) | НК-003; ТР-004 | новое поле |
| D4 | `ACCOUNT.payment_method` + `ACCOUNT.payment_value` — типизированный способ оплаты (3 режима) | НК-006; ТР-007..ТР-009 | новые поля |
| D5 | `ACCOUNT.link` — устаревшее поле-гиперссылка «где оплачивать» | НК-006; ТР-010; ИН-004-Q005 | deprecated |

## 2. Схема версии 2

```mermaid
erDiagram
  CATEGORY ||--o{ ACCOUNT : "классифицирует (0..1 на счёт)"
  ACCOUNT ||--o{ CONFIRMATION : "имеет помесячные подтверждения"

  CATEGORY {
    string id PK "UUID"
    string name "1..40, уникальное (без учёта регистра)"
    int    created_at "epoch ms"
    int    updated_at "epoch ms"
  }

  ACCOUNT {
    string id PK "UUID"
    string type "in | out"
    string title "1..80"
    int    amount_minor "плановая сумма, копейки, >= 0"
    string category_id FK "nullable -> CATEGORY.id"
    string payment_method "nullable: link | app | bank"
    string payment_value "nullable; URL или номер карты/телефона"
    string link "DEPRECATED (не используется с v2)"
    string description "nullable, <= 300"
    int    plan_day "1..31"
    int    due_day "1..31"
    int    created_at "epoch ms"
    int    updated_at "epoch ms"
  }

  CONFIRMATION {
    string id PK "UUID"
    string account_id FK "-> ACCOUNT.id"
    string period "YYYY-MM"
    int    actual_amount_minor "nullable (v1) / обязательна (v2); >= 0"
    int    confirmed_at "epoch ms"
  }
```

## 3. Описание новых полей

### 3.1 `CATEGORY`

| Поле | Тип | Обяз. | Правило | Источник |
|---|---|---|---|---|
| `id` | string | да | UUID | — |
| `name` | string | да | непустое, ≤ 40 символов; уникальное без учёта регистра | ТР-005; UI §5 «Название категории» |
| `created_at` / `updated_at` | integer | да | epoch ms | — |

### 3.2 `ACCOUNT` (новые)

| Поле | Тип | Обяз. | Правило | Источник |
|---|---|---|---|---|
| `category_id` | string | нет | FK → `CATEGORY.id`; `NULL` = «Без категории»; не более одной категории на счёт | ТР-004, ТР-006 |
| `payment_method` | enum `link`\|`app`\|`bank` | нет | один из трёх режимов; `NULL` — способ не задан; для `type=in` — всегда `NULL` | ТР-007, ТР-008, ТР-009, ТР-012 |
| `payment_value` | string | нет | обязателен при `link` (http/https URL) и `bank` (номер карты или телефона); при `app` — пусто; для `type=in` — всегда `NULL` | ТР-007, ТР-008, ТР-012 |

### 3.3 `CONFIRMATION` (новое)

| Поле | Тип | Обяз. | Правило | Источник |
|---|---|---|---|---|
| `actual_amount_minor` | integer | v2: да; v1-строки: `NULL` | ≥ 0, целое в копейках; фактическая (введённая) сумма закрытия периода | ТР-002; R1 (`ИН-004-H3.md`) |

## 4. Ограничения и ключи

- `PRIMARY KEY (id)` — все три таблицы.
- `UNIQUE (account_id, period)` — без изменений (одно подтверждение на счёт в месяц) [ТР-003].
- `UNIQUE (name COLLATE NOCASE)` на `CATEGORY` — категории не дублируются по имени
  (инженерное решение, UI §5; при ином правиле — правится здесь, не UI).
- `FOREIGN KEY (account_id) REFERENCES ACCOUNT(id) ON DELETE CASCADE` — без изменений.
- `FOREIGN KEY (category_id) REFERENCES CATEGORY(id) ON DELETE SET NULL` — удаление категории
  снимает её со счетов, счета не удаляются.
- Индексы: `INDEX (account_id)` на `CONFIRMATION`; `INDEX (category_id)` на `ACCOUNT` (фильтр).
- `schema_version` = **2**.

## 5. Инварианты данных (держатся не только в happy path)

1. **Фактическая сумма обязательна при подтверждении (v2).** Любая новая запись `CONFIRMATION`
   содержит `actual_amount_minor ≥ 0`. Строки, созданные до v2, могут иметь `NULL` — читаются
   без фактической суммы, не падают. [ТР-002; КП-002, КП-003]
2. **Плановая сумма не дублируется в закрытии.** `CONFIRMATION` не хранит `amount_minor`;
   плановая сумма берётся из `ACCOUNT` при открытии диалога. [R1; КП-002]
3. **Одна категория на счёт.** Единственное поле `category_id` (не связь «многие-ко-многим»);
   повторное назначение перезаписывает прежнее. [ТР-004; КП-005]
4. **Один способ оплаты.** Единственная пара `payment_method`/`payment_value`; смена режима
   перезаписывает прежний. [ТР-009; КП-010]
5. **Способ оплаты не хранится у доходов.** Для `type=in`: `payment_method IS NULL` и
   `payment_value IS NULL` всегда (валидация записи и миграция). [ТР-012, ТР-013; КП-013, КП-014]
6. **Согласованность пары способа оплаты.** `payment_method` задан ⟺ для `link`/`bank`
   `payment_value` непустой; для `app` — пустой; `payment_method IS NULL` ⟺ `payment_value IS NULL`.
7. **Ссылка безопасна.** При `payment_method='link'` `payment_value` — абсолютный `http(s)` URL;
   иные схемы отклоняются валидацией. [ТР-008; threat-model TM-I4]
8. **Целостность категории.** Не существует `ACCOUNT.category_id`, ссылающегося на удалённую
   категорию (каскад `SET NULL`).

## 6. Миграция 1 → 2 (аддитивная, идемпотентная)

```mermaid
flowchart TD
  V1["schema_version = 1"] --> M1["CREATE TABLE CATEGORY"]
  M1 --> M2["ALTER ACCOUNT ADD category_id, payment_method, payment_value (nullable)"]
  M2 --> M3["ALTER CONFIRMATION ADD actual_amount_minor (nullable)"]
  M3 --> M4["Backfill: out-счета с link -> payment_method='link', payment_value=link"]
  M4 --> M5["schema_version = 2"]
```

| Шаг | Действие | Обратимость |
|---|---|---|
| M1 | создать `CATEGORY` | пустая таблица, откат безопасен |
| M2 | добавить `category_id`, `payment_method`, `payment_value` (nullable) | аддитивно |
| M3 | добавить `actual_amount_minor` (nullable) | аддитивно |
| M4 | для `type='out'` и непустого `link` заполнить `payment_method='link'`, `payment_value=link`; у `type='in'` способ оплаты остаётся `NULL` | данные не теряются |
| M5 | зафиксировать `schema_version = 2` | — |

- Поле `link` **физически не удаляется** (deprecated, v2 его не читает и не пишет):
  неразрушающая миграция сохраняет возможность отката приложения к версии ИН-001/ИН-003.
  Обоснование — `adr/003-payment-method-field.md`.
- Миграции идемпотентны: повторный запуск не меняет результат (`IF NOT EXISTS`, проверка версии).
- Миграции выполняются в одной транзакции; сбой оставляет `schema_version = 1` без частичных
  изменений.

## 7. Производные данные (не хранятся)

| Производная | Вычисляется из | Источник |
|---|---|---|
| Знак суммы, цвет карточки | `type` + наличие подтверждения периода | наследуется ИН-001 |
| Категория-чип на карточке | `category_id` → `CATEGORY.name` | ТР-004; UI §3 |
| «Без категории» в фильтре | `category_id IS NULL` | ТР-006; UI §3 |
| Отображение способа оплаты в карточке | `payment_method`/`payment_value` | ТР-011; UI §5 |
| Фактическая сумма в тосте/бейдже | `actual_amount_minor` подтверждения периода | ТР-002; UI §3 D2 |
| Скрытие способа оплаты у дохода | `type='in'` → поля не рендерятся | ТР-012, ТР-013 |

## 8. Жизненный цикл и краевые случаи

| Событие | Поведение | Источник |
|---|---|---|
| Подтверждение счёта | upsert `(account_id, period)` c `actual_amount_minor` = введённой сумме | ТР-002; КП-002/003 |
| Подтверждение без изменения суммы | `actual_amount_minor` = плановая сумма | КП-003 |
| Чтение подтверждения v1 (без суммы) | `actual_amount_minor = NULL`, отображение без факта, без падения | инвариант 1 |
| Создание/правка категории | upsert `CATEGORY`; список — источник для селекта и фильтра | ТР-005; КП-006 |
| Удаление категории | `ACCOUNT.category_id` → `NULL` (SET NULL); счета сохраняются | ТР-005 |
| Назначение категории счёту | перезапись `category_id` | ТР-004; КП-005 |
| Смена режима способа оплаты | перезапись `payment_method`/`payment_value` | ТР-009; КП-010 |
| Правка типа `out` → `in` | `payment_method`/`payment_value` очищаются (инвариант 5) | ТР-012, ТР-013 |
| Правка типа `in` → `out` | поля способа оплаты пусты, доступны для ввода | ТР-012, ТР-013 |
| Удаление счёта | каскад удаляет подтверждения; категория не удаляется | наследуется ИН-001 |

## 9. Непроверенные допущения

- Уникальность имени категории без учёта регистра — инженерное решение; ТЗ требует лишь список,
  который ведёт пользователь (ТР-005). При ином правиле — правится здесь, не UI.
- Формат `payment_value` для режима «Банк» (номер карты или телефона) хранится как строка без
  нормализации/маскирования: ТЗ §6 не задаёт требований маскирования; уровень контроля
  определён в `threat-model.md` (§5), не додумывается в модели.
- Хранение фактической суммы в копейках — инженерное решение для точности (как `amount_minor`).
