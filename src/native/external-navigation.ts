/**
 * TS-обёртка нативного моста внешней навигации — ЗД-021 (ИН-006).
 *
 * Порт `ExternalNavigation` — точка подмены для сервисов домена (F-02): `PaymentOpener`
 * (ЗД-022) зависит от этого интерфейса, а не от нативного класса, поэтому в тестах мост
 * заменяется моком, а на устройстве — реализацией поверх Capacitor-плагина
 * `ExternalNavigationPlugin` (Android). Нативные операции ОС (intent, системный chooser,
 * `PackageManager`) выполняет плагин; обёртка транслирует вызовы и нормализует ответ.
 *
 * Контракт (contracts ИН-006 §1, §3; ADR-008):
 *   openUrl(url)              -> Promise<OpenResult>   // режим «Ссылка» (КП-017)
 *   launchApp(appId)          -> Promise<OpenResult>   // режим «Приложение», явный intent (КП-018)
 *   listBanks()               -> Promise<BankInfo[]>   // справочник банков для листа CHOOSE (КП-019/023)
 *   openBank(bankId, value)   -> Promise<OpenResult>   // явный intent по пакету банка из справочника (КП-022)
 *   listInstalledApps()       -> Promise<AppInfo[]>    // лист PICK, PackageManager (КП-020)
 *
 * Свойства:
 * - ответ нативного слоя нормализуется в `OpenResult`; неизвестный ответ — `no-handler`
 *   (безопасное пустое состояние, D2), сбой вызова — `denied` / пустой список (не падаем);
 * - `listInstalledApps`/`listBanks` отбрасывают некорректные и дублирующиеся записи, `id` —
 *   непрозрачная строка (для приложений — имя пакета, F-08);
 * - `listBanks` устойчив к нечитаемому/невалидному ресурсу: пустой список, без исключения;
 * - реквизиты способа оплаты (`value`) в обёртке не логируются (TM-N3).
 *
 * Источник: docs/arch/ИН-006/contracts.md §1, §3, §5; adr/008-bank-directory.md; runtime.md §5;
 * docs/tree.yaml (ЗД-021, ЗД-031); docs/arch/ИН-006/H4b.md F-02, F-04, F-08.
 */
import type { AppInfo, BankInfo, OpenResult } from '../domain/types.ts';

/** Порт нативного моста, используемый сервисами домена. Подменяется моком (F-02). */
export interface ExternalNavigation {
  /** Режим «Ссылка»: открыть абсолютный `http(s)` URL во внешнем приложении. [КП-017] */
  openUrl(url: string): Promise<OpenResult>;
  /** Режим «Приложение»: запустить приложение по идентификатору (явный intent). [КП-018, F-08] */
  launchApp(appId: string): Promise<OpenResult>;
  /**
   * Режим «Банк»: список банков из встроенного справочника поставки для листа CHOOSE
   * (`installed` вычисляет нативный слой); устойчиво к невалидному ресурсу → `[]`. [КП-019, КП-023]
   */
  listBanks(): Promise<BankInfo[]>;
  /**
   * Режим «Банк»: **явный** intent по пакету выбранного банка (`deepLink` с реквизитом либо
   * `getLaunchIntentForPackage`); реквизит дополнительно в `ClipData`/буфере обмена.
   * `ActivityNotFoundException`/`SecurityException` → `no-handler`. [КП-022, ADR-008]
   */
  openBank(bankId: string, value: string): Promise<OpenResult>;
  /** Приложения, доступные системе, для листа PICK. [КП-020] */
  listInstalledApps(): Promise<AppInfo[]>;
}

/**
 * Минимальная форма нативного плагина `ExternalNavigationPlugin`. Структурно совместима с
 * объектом Capacitor `registerPlugin`, поэтому реализацию можно подставить в тестах без
 * нативного слоя (точка подмены F-02).
 */
export interface ExternalNavigationBridge {
  openUrl(options: { url: string }): Promise<unknown>;
  launchApp(options: { appId: string }): Promise<unknown>;
  listBanks(): Promise<unknown>;
  openBank(options: { bankId: string; value: string }): Promise<unknown>;
  listInstalledApps(): Promise<unknown>;
}

/** Допустимые причины отказа `OpenResult` (без `choose` — его формирует домен). [contracts §2] */
const OPEN_REASONS = ['not-configured', 'no-handler', 'denied'] as const;

type OpenReason = (typeof OPEN_REASONS)[number];

/** Нормализует ответ нативного слоя в `OpenResult`. Неизвестный ответ — `no-handler`. */
function toOpenResult(raw: unknown): OpenResult {
  if (raw !== null && typeof raw === 'object') {
    const result = raw as { ok?: unknown; reason?: unknown };
    if (result.ok === true) {
      return { ok: true };
    }
    if (typeof result.reason === 'string' && (OPEN_REASONS as readonly string[]).includes(result.reason)) {
      return { ok: false, reason: result.reason as OpenReason };
    }
  }
  // Неизвестный/пустой ответ трактуем как отсутствие обработчика — пустое состояние, без падения.
  return { ok: false, reason: 'no-handler' };
}

/** Нормализует ответ моста в список `AppInfo`: только записи с непустым `id` и строковым `label`, без дублей. */
function toAppInfos(raw: unknown): AppInfo[] {
  const apps = (raw as { apps?: unknown } | null)?.apps;
  if (!Array.isArray(apps)) {
    return [];
  }
  const seen = new Set<string>();
  const result: AppInfo[] = [];
  for (const item of apps) {
    if (item === null || typeof item !== 'object') continue;
    const { id, label, icon } = item as { id?: unknown; label?: unknown; icon?: unknown };
    if (typeof id !== 'string' || id === '' || typeof label !== 'string' || seen.has(id)) continue;
    seen.add(id);
    result.push(typeof icon === 'string' ? { id, label, icon } : { id, label });
  }
  return result;
}

/**
 * Нормализует ответ моста в список `BankInfo`: только записи с непустыми `id`/`name` без дублей;
 * `installed` — строго `true`, иначе `false` (безопасное состояние). Сортировка «установленные
 * первыми» — обязанность нативного слоя, но дубли порядка здесь не меняются. [ADR-008]
 */
function toBankInfos(raw: unknown): BankInfo[] {
  const banks = (raw as { banks?: unknown } | null)?.banks;
  if (!Array.isArray(banks)) {
    return [];
  }
  const seen = new Set<string>();
  const result: BankInfo[] = [];
  for (const item of banks) {
    if (item === null || typeof item !== 'object') continue;
    const { id, name, installed } = item as { id?: unknown; name?: unknown; installed?: unknown };
    if (typeof id !== 'string' || id === '' || typeof name !== 'string' || name === '' || seen.has(id)) {
      continue;
    }
    seen.add(id);
    result.push({ id, name, installed: installed === true });
  }
  return result;
}

/** Реализация `ExternalNavigation` поверх нативного плагина (`ExternalNavigationBridge`). */
export class NativeExternalNavigation implements ExternalNavigation {
  private readonly bridge: ExternalNavigationBridge;

  constructor(bridge: ExternalNavigationBridge) {
    this.bridge = bridge;
  }

  openUrl(url: string): Promise<OpenResult> {
    return this.open(() => this.bridge.openUrl({ url }));
  }

  launchApp(appId: string): Promise<OpenResult> {
    return this.open(() => this.bridge.launchApp({ appId }));
  }

  openBank(bankId: string, value: string): Promise<OpenResult> {
    return this.open(() => this.bridge.openBank({ bankId, value }));
  }

  async listBanks(): Promise<BankInfo[]> {
    try {
      return toBankInfos(await this.bridge.listBanks());
    } catch {
      // Нечитаемый/недоступный справочник — пустой список (лист CHOOSE покажет пустое состояние).
      return [];
    }
  }

  async listInstalledApps(): Promise<AppInfo[]> {
    try {
      return toAppInfos(await this.bridge.listInstalledApps());
    } catch {
      // Система не вернула список — пустое состояние листа (Q001), а не ошибка.
      return [];
    }
  }

  /** Транслирует нативный вызов, нормализуя результат и не пробрасывая сбой наружу. */
  private async open(call: () => Promise<unknown>): Promise<OpenResult> {
    try {
      return toOpenResult(await call());
    } catch {
      return { ok: false, reason: 'denied' };
    }
  }
}

/** Загрузчик нативного моста. Точка подмены для тестов и для композиции приложения. */
export type BridgeLoader = () => Promise<ExternalNavigationBridge>;

/**
 * Оборачивает объект плагина в обычный адаптер с методами порта (без свойства `then`).
 *
 * Прокси, который возвращает `registerPlugin`, ведёт себя как «thenable»: обращение к
 * **любому** свойству, включая `then`, отдаёт обёртку метода плагина. Если такой прокси
 * вернуть из `async`-функции, её промис попытается «усыновить» его и вызовет
 * `proxy.then(resolve, reject)`; обёртка `then` — метод плагина, колбэки она не вызывает,
 * поэтому промис зависает навсегда. Тогда `PaymentOpener.open` не завершается, и нажатие
 * стрелки «перейти к оплате» на карточке не даёт ни перехода, ни тоста (ДФ-002/003).
 * Адаптер с явными методами (без `then`) разрывает ассимиляцию. Контракт порта не меняется.
 */
export function wrapBridge(plugin: ExternalNavigationBridge): ExternalNavigationBridge {
  return {
    openUrl: (options) => plugin.openUrl(options),
    launchApp: (options) => plugin.launchApp(options),
    listBanks: () => plugin.listBanks(),
    openBank: (options) => plugin.openBank(options),
    listInstalledApps: () => plugin.listInstalledApps(),
  };
}

/**
 * Загрузчик по умолчанию: динамический импорт Capacitor, регистрация плагина и адаптация
 * прокси через `wrapBridge` (иначе промис зависает на `then`-ассимиляции, см. выше).
 */
async function importBridge(): Promise<ExternalNavigationBridge> {
  const { registerPlugin } = (await import('@capacitor/core')) as {
    registerPlugin: <T>(name: string) => T;
  };
  return wrapBridge(registerPlugin<ExternalNavigationBridge>('ExternalNavigation'));
}

/**
 * Создаёт мост внешней навигации. Динамический импорт `@capacitor/core` выполняется только
 * при вызове на устройстве, поэтому модуль остаётся загружаемым в среде без нативного слоя
 * (тесты подставляют загрузчик `loadBridge`).
 *
 * Возвращает `NativeExternalNavigation` (не thenable), поэтому возврат из `async` безопасен.
 */
export async function createExternalNavigation(
  loadBridge: BridgeLoader = importBridge,
): Promise<ExternalNavigation> {
  return new NativeExternalNavigation(await loadBridge());
}
