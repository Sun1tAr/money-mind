/**
 * `PaymentOpener` — диспетчер открытия способа оплаты счёта по типу. [ЗД-022, ИН-006]
 *
 * Источник: docs/arch/ИН-006/contracts.md §3, §6; adr/008-bank-directory.md; architecture.md §6.1,
 * §6.3, §9.3; docs/tree.yaml (ЗД-022, РШ-004, РШ-008); threat-model.md (TM-N4, TM-N7, TM-N10).
 *
 * Контракт (contracts §3; ADR-008):
 *   open(method, value, options?)  -> Promise<OpenResult>   // действие однозначно по `payment_method` (КП-016)
 *   listInstalledApps()            -> Promise<AppInfo[]>    // лист PICK (КП-020)
 *
 * Диспетчеризация по `payment_method`:
 *   link -> openUrl(value)                — системный браузер, абсолютный `http(s)` (КП-017);
 *   app  -> launchApp(value)              — запуск приложения явным intent по идентификатору (КП-018);
 *   bank -> listBanks() [без bankId]      — внешнего перехода НЕТ, возврат `choose` со списком банков (КП-019/023);
 *   bank -> openBank(bankId, value)       — явный intent по пакету выбранного банка (КП-022).
 *
 * Результаты (contracts §2, §3, §6):
 *   not-configured — способ не задан (`method` пуст/недопустим) либо реквизит пуст
 *                    (в т.ч. для `app` приложение не выбрано);
 *   choose         — режим «Банк» без `bankId`: `options` — список банков из справочника
 *                    для листа CHOOSE (возможно пустой; UI показывает пустое состояние, КП-023);
 *   ok / no-handler / denied — пробрасываются от нативного моста без изменения.
 *
 * F-03 (пересмотрен ADR-008): открытие банка выполняет нативный мост **явным intent по пакету**
 * из справочника (`deepLink` с реквизитом либо `getLaunchIntentForPackage`); системный chooser
 * не участвует (TM-N7). Реквизит кладётся в `ClipData`/буфер обмена нативным слоем (ЗД-021).
 * Содержимое справочника (пакеты, deep links) задаёт заказчик — UI его не знает
 * (`adr/008 §Что нужно от заказчика`).
 *
 * F-02 — точка подмены: сервис зависит от порта `ExternalNavigation`, а не от нативного класса,
 * поэтому в unit-тестах мост заменяется моком (диспетчеризация и состояния choose/not-configured/
 * no-handler), а реальные внешние intent'ы подтверждаются инструктированной ручной проверкой
 * на устройстве.
 *
 * Безопасность: реквизиты (`value`) не логируются (TM-N3); allow-list `http(s)` для режима `link`
 * обеспечивает нативный мост (ЗД-021, TM-N4) — здесь результат `denied` пробрасывается наружу.
 */
import type { AppInfo, OpenResult, PaymentMethod } from '../domain/types.ts';
import type { ExternalNavigation } from '../native/external-navigation.ts';

/** Опции открытия способа оплаты. Для `bank` — выбор банка из справочника (`bankId`). [ADR-008] */
export interface OpenOptions {
  /** Идентификатор банка из справочника; задан — выполняется внешний переход (КП-022). */
  bankId?: string;
}

/** Контракт диспетчера открытия способа оплаты. [contracts §1, §3] */
export interface PaymentOpener {
  /**
   * Открыть способ оплаты по типу счёта. Действие однозначно определяется `method`; при
   * незаданном способе или пустом реквизите возвращает `not-configured`. Для `bank` без
   * `bankId` возвращает `choose` со списком банков для листа CHOOSE. [КП-016, ADR-008]
   */
  open(
    method: PaymentMethod | null | undefined,
    value: string | null | undefined,
    options?: OpenOptions,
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
 * Формат открытия банка (F-03, ADR-008): явный intent по пакету из справочника формирует
 * нативный мост (ЗД-021); `PaymentOpener` лишь передаёт `bankId` и реквизит.
 */

/** Реализация `PaymentOpener` поверх порта `ExternalNavigation` (в тестах — мок, F-02). */
export class LocalPaymentOpener implements PaymentOpener {
  private readonly navigation: ExternalNavigation;

  constructor(navigation: ExternalNavigation) {
    this.navigation = navigation;
  }

  async open(
    method: PaymentMethod | null | undefined,
    value: string | null | undefined,
    options: OpenOptions = {},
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
        if (isConfigured(options.bankId)) {
          // Явный intent по пакету выбранного банка — внешний переход (КП-022, ADR-008).
          return this.navigation.openBank(options.bankId, value);
        }
        // Внешнего перехода НЕТ: резолвим справочник и возвращаем список для листа CHOOSE
        // (КП-019/КП-023, DEF-01). Пустой справочник — `choose` с пустым `options`.
        return { ok: false, reason: 'choose', options: await this.navigation.listBanks() };
    }
  }

  listInstalledApps(): Promise<AppInfo[]> {
    return this.navigation.listInstalledApps();
  }
}
