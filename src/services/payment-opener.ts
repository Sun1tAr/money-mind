/**
 * `PaymentOpener` — диспетчер открытия способа оплаты счёта по типу. [ЗД-022, ИН-006]
 *
 * Источник: docs/arch/ИН-006/contracts.md §3, §6; architecture.md §6.1, §6.3, §9.3; adr/001;
 * docs/tree.yaml (ЗД-022, РШ-001); threat-model.md (TM-N4, TM-N7, TM-N10).
 *
 * Контракт (contracts §3):
 *   open(method, value)  -> Promise<OpenResult>   // действие однозначно по `payment_method` (КП-016)
 *   listInstalledApps()  -> Promise<AppInfo[]>    // лист PICK (КП-020)
 *
 * Диспетчеризация по `payment_method` (РШ-001):
 *   link -> openUrl(value)     — системный браузер, абсолютный `http(s)` (КП-017);
 *   app  -> launchApp(value)   — запуск приложения явным intent по идентификатору (КП-018);
 *   bank -> openBank(deepLink) — неявный intent по реквизиту + системный chooser (КП-019/022/023).
 *
 * Результаты (contracts §2, §3, §6):
 *   not-configured — способ не задан (`method` пуст/недопустим) либо реквизит пуст
 *                    (в т.ч. для `app` приложение не выбрано);
 *   ok / no-handler / denied — пробрасываются от нативного моста без изменения.
 *
 * F-03 — формат deep link/intent банка (зафиксирован здесь, ADR-006):
 *   action: `android.intent.action.VIEW` (задаёт нативный мост, ЗД-021);
 *   URI:    `bank://pay?requisite=<percent-encoded реквизит>` (номер карты или телефона).
 *   Мост строит неявный intent (без `setPackage`) и вызывает системный chooser ОС
 *   (`Intent.createChooser`, заголовок «Выберите приложение банка») **без предпроверки
 *   `queryIntentActivities`**: chooser видимостью пакетов не ограничен, поэтому ложный
 *   `no-handler` на Android 11+ устранён (DEF-02). Реквизит дополнительно кладётся в
 *   `ClipData`/буфер обмена. При отсутствии обработчика (`ActivityNotFoundException`) мост
 *   возвращает `no-handler` → тост на S1 (TM-N10). Явный intent для `bank` невозможен: целевой
 *   пакет выбирает система (Q002) — это и есть «предпочтение явного intent там, где возможно»
 *   (для `app` он явный). Остаточный риск TM-N7 (перехват реквизита) принят Security Champion;
 *   конкретная банковская схема — предмет новой ИН (contracts §7).
 *
 * F-02 — точка подмены: сервис зависит от порта `ExternalNavigation`, а не от нативного класса,
 * поэтому в unit-тестах мост заменяется моком (диспетчеризация и состояния not-configured/no-handler),
 * а реальные внешние intent'ы подтверждаются инструктированной ручной проверкой на устройстве.
 *
 * Безопасность: реквизиты (`value`) не логируются (TM-N3); allow-list `http(s)` для режима `link`
 * обеспечивает нативный мост (ЗД-021, TM-N4) — здесь результат `denied` пробрасывается наружу.
 */
import type { AppInfo, OpenResult, PaymentMethod } from '../domain/types.ts';
import type { ExternalNavigation } from '../native/external-navigation.ts';

/** Контракт диспетчера открытия способа оплаты. [contracts §1, §3] */
export interface PaymentOpener {
  /**
   * Открыть способ оплаты по типу счёта. Действие однозначно определяется `method`; при
   * незаданном способе или пустом реквизите возвращает `not-configured`. [КП-016]
   */
  open(
    method: PaymentMethod | null | undefined,
    value: string | null | undefined,
  ): Promise<OpenResult>;
  /** Приложения, доступные системе, для листа PICK. [КП-020] */
  listInstalledApps(): Promise<AppInfo[]>;
}

/** Допустимые режимы способа оплаты (согласовано с `Validation`). [РШ-012] */
const PAYMENT_METHODS: readonly PaymentMethod[] = ['link', 'app', 'bank'];

/** Режим способа оплаты; `null`, если способ не задан или значение недопустимо. [contracts §3] */
function toMethod(method: PaymentMethod | null | undefined): PaymentMethod | null {
  if (method === null || method === undefined) return null;
  return (PAYMENT_METHODS as readonly string[]).includes(method) ? method : null;
}

/** Настроен ли реквизит: непустая строка после обрезки (иначе — способ не настроен). */
function isConfigured(value: string | null | undefined): value is string {
  return value !== null && value !== undefined && value.trim() !== '';
}

/**
 * Формат deep link банка (F-03): `bank://pay?requisite=<percent-encoded реквизит>`.
 *
 * Схема нейтральна (собственного справочника банков нет, Q002): неявный intent с этим URI
 * разрешает система, обработчик выбирает пользователь через chooser. Реквизит кодируется,
 * чтобы пробелы и знак `+` в номере карты/телефона не искажали URI.
 */
function bankDeepLink(value: string): string {
  return `bank://pay?requisite=${encodeURIComponent(value.trim())}`;
}

/** Реализация `PaymentOpener` поверх порта `ExternalNavigation` (в тестах — мок, F-02). */
export class LocalPaymentOpener implements PaymentOpener {
  private readonly navigation: ExternalNavigation;

  constructor(navigation: ExternalNavigation) {
    this.navigation = navigation;
  }

  async open(
    method: PaymentMethod | null | undefined,
    value: string | null | undefined,
  ): Promise<OpenResult> {
    const resolved = toMethod(method);
    // Способ не задан либо недопустим — открывать нечего (contracts §3, §6).
    if (resolved === null) {
      return { ok: false, reason: 'not-configured' };
    }
    // Реквизит пуст (для `app` это «приложение не выбрано») — способ не настроен.
    if (!isConfigured(value)) {
      return { ok: false, reason: 'not-configured' };
    }

    switch (resolved) {
      case 'link':
        return this.navigation.openUrl(value); // КП-017
      case 'app':
        return this.navigation.launchApp(value); // КП-018
      case 'bank':
        return this.navigation.openBank(bankDeepLink(value)); // КП-019/022/023, F-03
    }
  }

  listInstalledApps(): Promise<AppInfo[]> {
    return this.navigation.listInstalledApps();
  }
}
