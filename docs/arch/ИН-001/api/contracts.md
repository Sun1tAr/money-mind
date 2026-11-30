---
type: contracts
initiative: ИН-001
title: Локальные контракты ИН-001
author: solution-architecture
stage: G4b (проект для H4b)
---

# Локальные контракты ИН-001

## 1. Почему внешнего API нет

Приложение **локальное** и не имеет серверного контура: данные хранятся только на устройстве,
учётной записи и сети нет [ТЗ §5, readers Q002, БЦ-003]. Следовательно, OpenAPI/protobuf и
сетевые контракты **не создаются** — они противоречили бы требованию «0 сетевых операций».

Вместо внешнего API зафиксированы **внутренние контракты** между слоями приложения
(UI ↔ сервисы ↔ репозитории) и **схема хранения** (`data-model.md`). Это единственные
стабильные интерфейсы, которые связывают реализацию и тесты.

## 2. Типы домена

```ts
type AccountType = 'in' | 'out';

interface Account {
  id: string;            // UUID
  type: AccountType;
  title: string;         // 1..80
  amountMinor: number;   // целое, >= 0, копейки
  link?: string;         // http(s) URL | undefined
  description?: string;  // <= 300
  planDay: number;       // 1..31
  dueDay: number;        // 1..31
  createdAt: number;     // epoch ms
  updatedAt: number;     // epoch ms
}

interface Confirmation {
  id: string;            // UUID
  accountId: string;
  period: string;        // 'YYYY-MM'
  confirmedAt: number;   // epoch ms
}

// Вхождение счёта на период (производное, не хранится)
interface Occurrence {
  account: Account;
  period: string;
  planDate: string;      // 'YYYY-MM-DD', день нормализован к длине месяца
  dueDate: string;       // 'YYYY-MM-DD', месяц +1, если dueDay < planDay
  done: boolean;         // есть Confirmation(accountId, period)
}
```

## 3. Правила валидации (`Validation`)

| Поле | Правило | Ошибка (текст UI) |
|---|---|---|
| `type` | `in` \| `out` | — (выбор всегда задан) |
| `title` | trim, непустое, ≤ 80 | «Укажите наименование счёта» |
| `amountMinor` | целое ≥ 0 | «Укажите сумму в рублях» |
| `link` | пусто ИЛИ абсолютный `http(s)` | «Укажите корректную ссылку» (не блокирует прочие поля) |
| `description` | ≤ 300 | — |
| `planDay`, `dueDay` | целое 1..31 | «Укажите число от 1 до 31» |

Валидация — общая для создания и правки; необязательные поля (`link`, `description`) не
блокируют сохранение [UI §4 T-33, T-58]. Введённые значения не теряются при ошибке [UI §8].

## 4. Контракт репозиториев (доступ к локальной БД)

```ts
interface AccountRepository {
  list(): Promise<Account[]>;
  get(id: string): Promise<Account | undefined>;
  create(input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account>;
  update(id: string, patch: Partial<Account>): Promise<Account>;
  delete(id: string): Promise<void>;           // каскадно удаляет подтверждения
}

interface ConfirmationRepository {
  listByPeriod(period: string): Promise<Confirmation[]>;
  isConfirmed(accountId: string, period: string): Promise<boolean>;
  confirm(accountId: string, period: string): Promise<Confirmation>; // идемпотентный upsert
  clearForAccount(accountId: string): Promise<void>;
}
```

Постусловия:
- `create`/`update` — запись валидна по `Validation` §3; `amountMinor` целое.
- `confirm` — при существующей записи `(accountId, period)` обновляет `confirmedAt`, дубля не
  создаёт (идемпотентность) [ТР-003].
- `delete` — в одной транзакции удаляет счёт и его подтверждения; повторный вызов не падает.

## 5. Контракт прикладных сервисов

```ts
interface MonthViewService {
  build(period: string, opts: { hideDone: boolean }): Promise<Occurrence[]>;
}

interface AccountService {
  create(input: unknown): Promise<{ ok: true; account: Account } | { ok: false; errors: FieldError[] }>;
  update(id: string, input: unknown): Promise<{ ok: true; account: Account } | { ok: false; errors: FieldError[] }>;
  remove(id: string): Promise<void>;
}

interface ConfirmationService {
  confirm(accountId: string, period: string): Promise<void>;
}

interface FieldError { field: string; message: string; }
```

- `MonthViewService.build` — сортировка по `planDay` возрастанию; при `hideDone` исключает
  подтверждённые; вхождения с нормализованным днём [ТР-001, ТР-006, ТР-008].
- `AccountService.create/update` — прогон `Validation`; при ошибке возвращает `errors`, не
  сохраняет частично.

## 6. Модель ошибок

```ts
type AppError =
  | { kind: 'validation'; errors: FieldError[] }   // ошибки формы → сообщения под полями
  | { kind: 'storage'; cause: string };            // недоступно/нет места → состояние «Ошибка»
```

- `validation` отображается как ошибки полей и общая ошибка формы [UI §4 T-53..T-58].
- `storage` — состояние «Ошибка» на главном экране с кнопкой «Повторить» [UI §4 T-15..T-17].

## 7. Совместимость

- Публичных контрактов нет — только внутренние; ломающих изменений вовне не существует.
- Схема хранения версионируется (`schema_version`, см. `data-model.md §8`).
- UI-контракт (DOM/классы ДС) совпадает с принятым прототипом; архитектура его не меняет.
