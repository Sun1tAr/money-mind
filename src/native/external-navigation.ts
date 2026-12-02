/**
 * TS-обёртка нативного моста внешней навигации — ЗД-021 (ИН-006).
 *
 * Порт `ExternalNavigation` — точка подмены для сервисов домена (F-02): `PaymentOpener`
 * (ЗД-022) зависит от этого интерфейса, а не от нативного класса, поэтому в тестах мост
 * заменяется моком, а на устройстве — реализацией поверх Capacitor-плагина
 * `ExternalNavigationPlugin` (Android). Нативные операции ОС (intent, системный chooser,
 * `PackageManager`) выполняет плагин; обёртка транслирует вызовы и нормализует ответ.
 *
 * Контракт (contracts ИН-006 §1, §3; architecture §6.1–6.3):
 *   openUrl(url)            -> Promise<OpenResult>   // режим «Ссылка» (КП-017)
 *   launchApp(appId)        -> Promise<OpenResult>   // режим «Приложение», явный intent (КП-018)
 *   openBank(value)         -> Promise<OpenResult>   // режим «Банк», неявный intent + chooser без предпроверки (КП-019/022/023)
 *   listInstalledApps()     -> Promise<AppInfo[]>    // лист PICK, PackageManager (КП-020)
 *
 * Свойства:
 * - ответ нативного слоя нормализуется в `OpenResult`; неизвестный ответ — `no-handler`
 *   (безопасное пустое состояние, D2), сбой вызова — `denied` / пустой список (не падаем);
 * - `listInstalledApps` отбрасывает некорректные и дублирующиеся записи, `id` — имя пакета
 *   (непрозрачная строка, F-08);
 * - реквизиты способа оплаты (`value`) в обёртке не логируются (TM-N3).
 *
 * Источник: docs/arch/ИН-006/contracts.md §1, §3, §5; runtime.md §5; docs/tree.yaml (ЗД-021);
 * docs/arch/ИН-006/H4b.md F-02, F-04, F-08.
 */
import type { AppInfo, OpenResult } from '../domain/types.ts';

/** Порт нативного моста, используемый сервисами домена. Подменяется моком (F-02). */
export interface ExternalNavigation {
  /** Режим «Ссылка»: открыть абсолютный `http(s)` URL во внешнем приложении. [КП-017] */
  openUrl(url: string): Promise<OpenResult>;
  /** Режим «Приложение»: запустить приложение по идентификатору (явный intent). [КП-018, F-08] */
  launchApp(appId: string): Promise<OpenResult>;
  /**
   * Режим «Банк»: неявный intent `ACTION_VIEW` по реквизиту + системный chooser ОС без
   * предпроверки `queryIntentActivities` (chooser не ограничен видимостью пакетов, DEF-02);
   * реквизит дополнительно в `ClipData`/буфере обмена. [КП-019, КП-022, КП-023]
   */
  openBank(value: string): Promise<OpenResult>;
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
  openBank(options: { value: string }): Promise<unknown>;
  listInstalledApps(): Promise<unknown>;
}

/** Допустимые причины отказа `OpenResult`. [contracts §2] */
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

  openBank(value: string): Promise<OpenResult> {
    return this.open(() => this.bridge.openBank({ value }));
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

/** Загрузчик по умолчанию: динамический импорт Capacitor и регистрация плагина. */
async function importBridge(): Promise<ExternalNavigationBridge> {
  const { registerPlugin } = (await import('@capacitor/core')) as {
    registerPlugin: <T>(name: string) => T;
  };
  return registerPlugin<ExternalNavigationBridge>('ExternalNavigation');
}

/**
 * Создаёт мост внешней навигации. Динамический импорт `@capacitor/core` выполняется только
 * при вызове на устройстве, поэтому модуль остаётся загружаемым в среде без нативного слоя
 * (тесты подставляют загрузчик `loadBridge`).
 */
export async function createExternalNavigation(
  loadBridge: BridgeLoader = importBridge,
): Promise<ExternalNavigation> {
  return new NativeExternalNavigation(await loadBridge());
}
