---
type: contracts
initiative: ИН-002
title: Внутренние контракты — уведомления и настройки
author: solution-architecture
stage: G4b (проект для H4b)
---

# Контракты ИН-002

Внутренние контракты прикладного слоя. Сетевого API нет (приложение офлайн) [ТР-016]. Базовые
контракты данных и сервисов — `archive/ИН-001/docs/arch/api/contracts.md` (не дублируются).
Ниже — только новые модули ИН-002. Сигнатуры приведены схематично (TypeScript), без привязки к
конкретной реализации.

## 1. Общие типы

```ts
type Direction = 'in' | 'out';
type ReminderMode = 'off' | 'two_dates' | 'daily';
type ReminderKind = 'plan' | 'intermediate' | 'due'; // планируемая | промежуточная | крайняя
```

## 2. NotificationSettingsService

Хранение и валидация настроек уведомлений (`NOTIFICATION_SETTINGS`, `data-model.md`).

```ts
interface NotificationSettings {
  remindTime: string;    // 'HH:MM', по умолчанию '12:00'
  outMode: ReminderMode; // по умолчанию 'two_dates'
  inMode: ReminderMode;  // по умолчанию 'two_dates'
  showAmount: boolean;   // по умолчанию false
}

interface NotificationSettingsService {
  /** Текущие настройки; при отсутствии строки — значения по умолчанию (без записи). */
  get(): Promise<NotificationSettings>;
  /** Валидация и запись (upsert singleton). Невалидный ввод не пишется. */
  save(input: NotificationSettings):
    Promise<{ ok: true; settings: NotificationSettings }
          | { ok: false; errors: FieldError[] }>;
}
```

- **Валидация `remindTime`:** строка `HH:MM`, часы `00`…`23`, минуты `00`…`59`; иначе —
  полевая ошибка `T-34` «Укажите время в формате ЧЧ:ММ», запись не выполняется [ТР-006].
- **Значения по умолчанию:** `12:00`, `outMode=inMode='two_dates'`, `showAmount=false`
  [ТР-006, ТР-007, ТР-015].
- Сервис — единственный путь записи `NOTIFICATION_SETTINGS`.

## 3. ReminderPlanner (чистая функция)

Строит конкретные срабатывания из вхождений месяца и настроек. Не читает БД и платформу [ТР-001, ТР-007].

```ts
interface ReminderSpec {
  key: string;          // детерминированный идентификатор срабатывания
  at: number;           // момент срабатывания, epoch ms (локальный пояс устройства)
  direction: Direction;
  kind: ReminderKind;
  targetAccountId: string;
  title: string;        // заголовок уведомления
  body: string;         // основное (шторочное) представление
  publicBody: string;   // урезанное представление (заблокированный экран, без суммы)
}

interface PlannerInput {
  occurrences: Occurrence[];      // из MonthViewService, только `done=false`
  settings: NotificationSettings;
  now: number;                    // текущий момент, epoch ms
  horizonEnd: number;             // верхняя граница планирования, epoch ms
}

interface ReminderPlanner {
  plan(input: PlannerInput): ReminderSpec[];
}
```

Правила построения для вхождения (`planDate`…`dueDate`, `direction`):

| Режим направления | Срабатывания | `kind` |
|---|---|---|
| `off` | нет | — |
| `two_dates` | `planDate` и `dueDate` | `plan` / `due` |
| `daily` | каждый день `planDate`…`dueDate` включительно | `plan` (первый) / `intermediate` / `due` (последний) |

- Время каждого срабатывания — `remindTime` в локальном поясе устройства [ТР-006, ТР-018].
- Срабатывания вне окна `(now, horizonEnd]` отбрасываются при планировании; после `dueDate`
  срабатываний не строится [ТР-001, ТР-007].
- `key` детерминирован: из `targetAccountId`, даты и `kind`; повторное планирование даёт те же
  ключи (идемпотентность, `architecture.md §8`).

## 4. NotificationGateway (адаптер платформы)

Единственная точка взаимодействия с планировщиком ОС (`@capacitor/local-notifications`).
Подменяется фейком в unit-тестах [ТР-016, ТР-017, ТР-018].

```ts
type PermissionState = 'granted' | 'denied' | 'prompt';

interface PendingReminder { key: string; at: number; }

interface NotificationGateway {
  checkPermission(): Promise<PermissionState>;
  requestPermission(): Promise<'granted' | 'denied'>;   // запрос у пользователя (Android 13+)
  ensureChannel(): Promise<void>;                        // канал уведомлений (Android 8+)
  listPending(): Promise<PendingReminder[]>;             // уже запланированные срабатывания
  schedule(specs: ReminderSpec[]): Promise<void>;        // поставить/переставить по ключу
  cancel(keys: string[]): Promise<void>;                 // отменить по ключам (идемпотентно)
  /** Действие по уведомлению (тап). Возвращает функцию отписки. */
  onAction(cb: (targetAccountId: string) => void): () => void;
  /** Целевой счёт при холодном старте (приложение запущено тапом), иначе null. */
  consumeLaunchAction(): Promise<string | null>;
}
```

- **Приватность:** уведомление несёт `body` (шторка) и `publicBody` (заблокированный экран); адаптер
  обязан показывать на заблокированном экране `publicBody` без суммы при любом `showAmount`
  [ТР-014, ТР-015]. Механизм — `adr/004`.
- **Точность:** адаптер ставит точный будильник (`allowWhileIdle`); поведение при отсутствии
  разрешения на точные будильники — `adr/005` [ТР-018].
- При отсутствии разрешения `schedule` не ставит срабатывания (напоминаний нет) [ТР-017].
- `action` возвращает `targetAccountId` из extra уведомления (значение валидируется: существует ли
  счёт, принадлежит ли текущему периоду).

## 5. NotificationScheduler (оркестрация)

```ts
interface NotificationScheduler {
  /** Полная пересборка расписания: чтение вхождений по горизонту → plan → сверка → schedule/cancel. */
  reschedule(): Promise<void>;
  /** Отмена срабатываний счёта (после подтверждения). Идемпотентна. */
  cancelForAccount(accountId: string, period: string): Promise<void>;
  /** Реакция на сохранение настроек: пересборка с новыми значениями. */
  onSettingsChanged(): Promise<void>;
}
```

- Вызывается на старте/возврате приложения, после сохранения настроек S2, после подтверждения
  (S1) и после загрузки устройства [ТР-001, ТР-003, ТР-005, ТР-007].
- Идемпотентность: перед `schedule` сверяет желаемый набор с `listPending` и ставит/отменяет только
  расхождения.

## 6. NotificationPresenter (тексты)

```ts
interface NotificationPresenter {
  present(args: {
    direction: Direction;
    kind: ReminderKind;
    accountNames: string[];       // названия счетов
    amountMinor: number | null;   // сумма (копейки) или null
    showAmount: boolean;
  }): { title: string; body: string; publicBody: string };
}
```

Правила текстов (дословно из ТЗ §3 и UI-спецификация §8):

| Случай | Заголовок | Тело |
|---|---|---|
| Исходящий (любая дата) | «Счета не оплачены» (T-50) | названия (T-53) |
| Входящий, планируемая/промежуточная | «Вы получили поступления?» (T-51) | названия (T-53) |
| Входящий, крайняя, получение не подтверждено | «Вы еще не получили?» (T-52) | названия (T-53) |

- `body` (шторка): при `showAmount=true` добавляется «Сумма: {сумма}» (T-54); при `false` — без суммы.
- `publicBody` (заблокированный экран): **только названия**, сумма не добавляется никогда
  [ТР-014]. При `showAmount=false` `body == publicBody`.
- Тексты — по ТР-002 и ТР-004; редакторских отступлений от ТЗ не допускается.

## 7. Ошибки и совместимость

- Невалидные настройки → `{ ok: false, errors }`; срабатывания не меняются.
- Недоступность адаптера/плагина → ошибка проглатывается оркестратором и перепланирование
  повторяется на следующем событии; пользовательских диалогов не вводится.
- Контракты аддитивны: поля `ReminderSpec` могут дополняться, существующие не переименовываются
  без нового ADR.
