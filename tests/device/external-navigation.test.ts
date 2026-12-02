/**
 * Тесты нативного моста внешней навигации — ЗД-021 (ИН-006; пересмотр ADR-008).
 *
 * Трассировка КП:
 *  - КП-017 — режим «Ссылка»: переход по URL во внешнее приложение (системный браузер);
 *  - КП-018 — режим «Приложение»: запуск приложения явным intent по идентификатору;
 *  - КП-019/КП-023 — режим «Банк»: список банков из встроенного справочника (`listBanks`);
 *  - КП-022 — режим «Банк»: явный intent по пакету выбранного банка (`openBank(bankId, value)`);
 *  - КП-020 — список приложений для листа PICK через `PackageManager`.
 *
 * Контроли (threat-model ИН-006 §5; ADR-008):
 *  - F-02 — интерфейс `ExternalNavigation` подменяется моком: сервисы (ЗД-022) зависят от
 *           порта, а не от нативного класса;
 *  - F-04 / TM-N8 — узкий `<queries>` (`<intent>` + `<package>` по банкам), `QUERY_ALL_PACKAGES`
 *           не запрашивается;
 *  - TM-N2 — `android:allowBackup="false"` сохраняется;
 *  - TM-N3 — реквизиты не логируются (нет `Log.*`, `System.out/err`, `printStackTrace`, `Toast`);
 *  - F-08 — идентификатор приложения — имя пакета; запуск — явным intent (`getLaunchIntentForPackage`);
 *  - TM-N7 — переход в банк — явный intent по пакету (`setPackage`), системный chooser не участвует;
 *  - TM-N13 — справочник читается из ресурса поставки `assets/bank-directory.json`; нечитаемый
 *           ресурс даёт пустой список без падения.
 *
 * Граница проверки. Android SDK/эмулятор/WebView в этой среде отсутствуют, поэтому фактический
 * запуск intent'ов и чтение assets здесь **не воспроизводятся** (см. Handoff). Проверяются:
 *  1) поведение TS-обёртки над подменяемым мостом (нормализация результата, `AppInfo`, `BankInfo`);
 *  2) источники, задающие политику: манифест, `ExternalNavigationPlugin.java`, `MainActivity.java`.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/external-navigation.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AppInfo, BankInfo, OpenResult } from '../../src/domain/types.ts';
import type {
  ExternalNavigation,
  ExternalNavigationBridge,
} from '../../src/native/external-navigation.ts';
import {
  NativeExternalNavigation,
  createExternalNavigation,
  wrapBridge,
} from '../../src/native/external-navigation.ts';

function sourcePath(rel: string): string {
  return fileURLToPath(new URL(rel, import.meta.url));
}

const MANIFEST = sourcePath('../../android/app/src/main/AndroidManifest.xml');
const PLUGIN = sourcePath(
  '../../android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java',
);
const MAIN_ACTIVITY = sourcePath(
  '../../android/app/src/main/java/com/b4e/moneymind/MainActivity.java',
);
const WRAPPER = sourcePath('../../src/native/external-navigation.ts');

const manifest = readFileSync(MANIFEST, 'utf8');
const pluginSource = readFileSync(PLUGIN, 'utf8');
const mainActivity = readFileSync(MAIN_ACTIVITY, 'utf8');
const wrapperSource = readFileSync(WRAPPER, 'utf8');

/** Фейковый мост: записывает вызовы и отдаёт заданные ответы (точка подмены F-02). */
function fakeBridge(overrides: Partial<ExternalNavigationBridge> = {}): {
  bridge: ExternalNavigationBridge;
  calls: unknown[][];
} {
  const calls: unknown[][] = [];
  const bridge: ExternalNavigationBridge = {
    async openUrl(options) {
      calls.push(['openUrl', options]);
      return { ok: true };
    },
    async launchApp(options) {
      calls.push(['launchApp', options]);
      return { ok: true };
    },
    async listBanks() {
      calls.push(['listBanks']);
      return { banks: [] };
    },
    async openBank(options) {
      calls.push(['openBank', options]);
      return { ok: true };
    },
    async listInstalledApps() {
      calls.push(['listInstalledApps']);
      return { apps: [] };
    },
    ...overrides,
  };
  return { bridge, calls };
}

// --- TS-обёртка: трансляция вызовов в нативный мост --------------------------

test('openUrl вызывает мост с { url } и возвращает результат', async () => {
  const { bridge, calls } = fakeBridge();
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.openUrl('https://bank.example/pay'), { ok: true });
  assert.deepEqual(calls, [['openUrl', { url: 'https://bank.example/pay' }]]);
});

// --- ЗД-021 (ДФ-002/003): адаптер моста не thenable — прокси плагина нельзя возвращать из async ---

/** Имитация прокси Capacitor: `then` (как любое свойство) отдаёт метод плагина, не колбэк промиса. */
function proxyBridge(plugin: ExternalNavigationBridge): ExternalNavigationBridge {
  return new Proxy({} as ExternalNavigationBridge, {
    get(_target, prop: string) {
      if (prop === 'then') {
        // Обёртка Capacitor на `then`: метод плагина, который никогда не вызывает колбэки и
        // отклоняется — именно это приводило к вечному `pending` при ассимиляции прокси.
        return () => Promise.reject(new Error('then не должен вызываться'));
      }
      return (plugin as unknown as Record<string, unknown>)[prop];
    },
  });
}

test('ЗД-021: wrapBridge отдаёт адаптер без `then` (прокси плагина не ассимилируется)', () => {
  const { bridge, calls } = fakeBridge();
  const wrapped = wrapBridge(proxyBridge(bridge));

  // Ключевой инвариант: у адаптера нет свойства `then` — промис не попытается его «усыновить».
  assert.equal('then' in wrapped, false);
  assert.equal(Object.prototype.hasOwnProperty.call(wrapped, 'then'), false);

  // Методы проброшены на исходный мост.
  return Promise.all([
    wrapped.openUrl({ url: 'https://x' }),
    wrapped.launchApp({ appId: 'com.example.app' }),
    wrapped.listBanks(),
    wrapped.openBank({ bankId: 'sberbank', value: '4111' }),
    wrapped.listInstalledApps(),
  ]).then(() => {
    assert.deepEqual(calls.map((call) => call[0]), [
      'openUrl',
      'launchApp',
      'listBanks',
      'openBank',
      'listInstalledApps',
    ]);
  });
});

test('ЗД-021: importBridge оборачивает прокси плагина в wrapBridge (не возвращает thenable)', () => {
  assert.match(
    wrapperSource,
    /return wrapBridge\(registerPlugin/,
    'importBridge должен оборачивать прокси плагина адаптером wrapBridge',
  );
});

test('ЗД-021: createExternalNavigation с адаптером завершается (промис не зависает на `then`)', async () => {
  const { bridge } = fakeBridge();
  // Загрузчик, как importBridge, возвращает обёрнутый (не thenable) мост.
  const loadBridge = async () => wrapBridge(proxyBridge(bridge));

  const nav = await Promise.race([
    createExternalNavigation(loadBridge),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('createExternalNavigation завис (then-ассимиляция)')), 1000);
    }),
  ]);

  assert.ok(nav instanceof NativeExternalNavigation);
  assert.deepEqual(await nav.openUrl('https://bank.example/pay'), { ok: true });
});

test('launchApp вызывает мост с { appId } (КП-018)', async () => {
  const { bridge, calls } = fakeBridge();
  const nav = new NativeExternalNavigation(bridge);

  await nav.launchApp('com.example.bank');
  assert.deepEqual(calls, [['launchApp', { appId: 'com.example.bank' }]]);
});

test('КП-022: openBank вызывает мост с { bankId, value } (явный переход по пакету)', async () => {
  const { bridge, calls } = fakeBridge();
  const nav = new NativeExternalNavigation(bridge);

  await nav.openBank('sberbank', '4111 1111 1111 1111');
  assert.deepEqual(calls, [['openBank', { bankId: 'sberbank', value: '4111 1111 1111 1111' }]]);
});

test('КП-019/КП-023: listBanks возвращает BankInfo[] из ответа моста', async () => {
  const { bridge, calls } = fakeBridge({
    async listBanks() {
      calls.push(['listBanks']);
      return {
        banks: [
          { id: 'sberbank', name: 'Сбер', installed: true },
          { id: 'vtb', name: 'ВТБ', installed: false },
        ],
      };
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.listBanks(), [
    { id: 'sberbank', name: 'Сбер', installed: true },
    { id: 'vtb', name: 'ВТБ', installed: false },
  ]);
  assert.deepEqual(calls, [['listBanks']]);
});

test('listInstalledApps возвращает AppInfo[] из ответа моста (КП-020)', async () => {
  const { bridge, calls } = fakeBridge({
    async listInstalledApps() {
      calls.push(['listInstalledApps']);
      return {
        apps: [
          { id: 'com.example.bank', label: 'Банк' },
          { id: 'com.example.wallet', label: 'Кошелёк', icon: 'data:image/png;base64,AAAA' },
        ],
      };
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.listInstalledApps(), [
    { id: 'com.example.bank', label: 'Банк' },
    { id: 'com.example.wallet', label: 'Кошелёк', icon: 'data:image/png;base64,AAAA' },
  ]);
});

// --- TS-обёртка: нормализация ответа нативного слоя --------------------------

test('результат моста нормализуется в OpenResult (ok / reason)', async () => {
  const cases: Array<[unknown, OpenResult]> = [
    [{ ok: true }, { ok: true }],
    [{ ok: false, reason: 'not-configured' }, { ok: false, reason: 'not-configured' }],
    [{ ok: false, reason: 'no-handler' }, { ok: false, reason: 'no-handler' }],
    [{ ok: false, reason: 'denied' }, { ok: false, reason: 'denied' }],
    // Неизвестный ответ трактуем как отсутствие обработчика, без падения (D2).
    [{ ok: false, reason: 'unknown' }, { ok: false, reason: 'no-handler' }],
    [undefined, { ok: false, reason: 'no-handler' }],
  ];

  for (const [raw, expected] of cases) {
    const { bridge } = fakeBridge({ async openUrl() { return raw; } });
    const nav = new NativeExternalNavigation(bridge);
    assert.deepEqual(await nav.openUrl('https://x.example'), expected);
  }
});

test('сбой моста не роняет приложение: open* → denied, listInstalledApps/listBanks → []', async () => {
  const { bridge } = fakeBridge({
    async openUrl() {
      throw new Error('plugin unavailable');
    },
    async openBank() {
      throw new Error('plugin unavailable');
    },
    async listInstalledApps() {
      throw new Error('plugin unavailable');
    },
    async listBanks() {
      throw new Error('plugin unavailable');
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.openUrl('https://x.example'), { ok: false, reason: 'denied' });
  assert.deepEqual(await nav.openBank('sberbank', '4111'), { ok: false, reason: 'denied' });
  assert.deepEqual(await nav.listInstalledApps(), []);
  // TM-N13: нечитаемый справочник → пустой список (лист CHOOSE покажет пустое состояние).
  assert.deepEqual(await nav.listBanks(), []);
});

test('listInstalledApps отбрасывает некорректные и дублирующиеся записи', async () => {
  const { bridge } = fakeBridge({
    async listInstalledApps() {
      return {
        apps: [
          { id: 'com.a', label: 'A' },
          { id: '', label: 'пусто' },
          { id: 'com.a', label: 'дубль' },
          { label: 'без id' },
          { id: 'com.b', label: 42 },
          'строка',
          null,
        ],
      };
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.listInstalledApps(), [{ id: 'com.a', label: 'A' }]);
});

test('listBanks отбрасывает некорректные/дублирующиеся записи и не доверяет installed', async () => {
  const { bridge } = fakeBridge({
    async listBanks() {
      return {
        banks: [
          { id: 'sberbank', name: 'Сбер', installed: true },
          { id: '', name: 'пусто', installed: true },
          { id: 'sberbank', name: 'дубль', installed: false },
          { id: 'vtb', name: '', installed: true },
          { id: 'tbank', name: 'Т-Банк' }, // installed отсутствует → false
          { id: 'alfa', name: 'Альфа', installed: 'yes' }, // не boolean → false
          'строка',
          null,
        ],
      };
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.listBanks(), [
    { id: 'sberbank', name: 'Сбер', installed: true },
    { id: 'tbank', name: 'Т-Банк', installed: false },
    { id: 'alfa', name: 'Альфа', installed: false },
  ]);
});

// --- F-02: интерфейс подменяется моком ---------------------------------------

test('F-02: ExternalNavigation подменяется моком (потребитель зависит от порта)', async () => {
  const mock: ExternalNavigation = {
    openUrl: async () => ({ ok: true }),
    launchApp: async () => ({ ok: false, reason: 'no-handler' }),
    listBanks: async () => [{ id: 'sberbank', name: 'Сбер', installed: true }],
    openBank: async () => ({ ok: true }),
    listInstalledApps: async () => [{ id: 'com.example.bank', label: 'Банк' }],
  };

  // Потребитель (PaymentOpener, ЗД-022) принимает любой ExternalNavigation.
  const consumer = async (nav: ExternalNavigation): Promise<AppInfo[]> => nav.listInstalledApps();
  const banksConsumer = async (nav: ExternalNavigation): Promise<BankInfo[]> => nav.listBanks();

  assert.deepEqual(await consumer(mock), [{ id: 'com.example.bank', label: 'Банк' }]);
  assert.deepEqual(await banksConsumer(mock), [{ id: 'sberbank', name: 'Сбер', installed: true }]);
});

// --- TM-N3: реквизиты не логируются ------------------------------------------

test('TM-N3: TS-обёртка не пишет реквизиты в консоль/логи', () => {
  assert.doesNotMatch(wrapperSource, /console\s*\./, 'обёртка использует console.* (риск утечки реквизитов)');
});

// --- F-04 / TM-N8: узкий <queries>, без QUERY_ALL_PACKAGES -------------------

test('F-04/TM-N8: манифест содержит узкий блок <queries> и не запрашивает QUERY_ALL_PACKAGES', () => {
  assert.match(manifest, /<queries>/, 'в манифесте нет блока <queries> (package visibility)');
  assert.doesNotMatch(manifest, /QUERY_ALL_PACKAGES/, 'QUERY_ALL_PACKAGES недопустим (TM-N8)');
  assert.match(
    manifest,
    /android\.intent\.action\.MAIN/,
    'нет намерения MAIN для листа PICK (КП-020)',
  );
  assert.match(
    manifest,
    /android\.intent\.category\.LAUNCHER/,
    'нет категории LAUNCHER для листа PICK (КП-020)',
  );
});

test('TM-N8/ADR-008: манифест объявляет <package> по каждому банку справочника', () => {
  for (const pkg of [
    'ru.sberbankmobile',
    'ru.vtb24.mobilebanking.android',
    'ru.alfabank.mobile.android',
    'com.idamob.tinkoff.android',
  ]) {
    assert.match(
      manifest,
      new RegExp(`<package\\s+android:name="${pkg.replace(/\./g, '\\.')}"\\s*/>`),
      `нет <package android:name="${pkg}" /> для режима «Банк»`,
    );
  }
  // Точечная видимость: только пакеты справочника, не общий ACTION_VIEW (ADR-008).
  assert.doesNotMatch(
    manifest,
    /android\.intent\.action\.VIEW/,
    'ACTION_VIEW в <queries> не нужен — переход в банк идёт явным intent по пакету (ADR-008)',
  );
});

test('TM-N2: манифест запрещает auto-backup (android:allowBackup="false")', () => {
  assert.match(manifest, /android:allowBackup="false"/, 'allowBackup=false не задан');
  assert.doesNotMatch(manifest, /android:allowBackup="true"/, 'allowBackup=true недопустим');
});

// --- Java-плагин: состав методов и нативные механизмы ------------------------

test('плагин зарегистрирован как Capacitor-плагин ExternalNavigation', () => {
  assert.match(
    pluginSource,
    /@CapacitorPlugin\s*\(\s*name\s*=\s*"ExternalNavigation"\s*\)/,
    'плагин не аннотирован @CapacitorPlugin(name = "ExternalNavigation")',
  );
  assert.match(pluginSource, /class\s+ExternalNavigationPlugin\s+extends\s+Plugin\b/, 'плагин не расширяет Plugin');
});

test('мост предоставляет ровно пять операций (TM-N11)', () => {
  for (const method of ['openUrl', 'launchApp', 'listBanks', 'openBank', 'listInstalledApps']) {
    assert.match(
      pluginSource,
      new RegExp(`void\\s+${method}\\s*\\(\\s*PluginCall`),
      `нет @PluginMethod ${method}(PluginCall)`,
    );
  }
});

test('КП-018/F-08: launchApp запускает приложение явным intent по имени пакета', () => {
  assert.match(
    pluginSource,
    /getLaunchIntentForPackage\s*\(/,
    'launchApp не строит явный intent по имени пакета (getLaunchIntentForPackage)',
  );
});

test('КП-020: listInstalledApps перечисляет приложения через PackageManager', () => {
  assert.match(pluginSource, /queryIntentActivities\s*\(/, 'нет перечисления через queryIntentActivities');
  assert.match(
    pluginSource,
    /android\.intent\.category\.LAUNCHER|Intent\.CATEGORY_LAUNCHER/,
    'нет фильтра CATEGORY_LAUNCHER для списка приложений',
  );
});

test('КП-019/TM-N13: listBanks читает справочник из assets и определяет installed через PackageManager', () => {
  assert.match(pluginSource, /bank-directory\.json/, 'listBanks не читает ресурс bank-directory.json');
  assert.match(pluginSource, /getAssets\s*\(\s*\)/, 'справочник не читается из assets');
  assert.match(
    pluginSource,
    /getPackageInfo\s*\(/,
    'installed не вычисляется через PackageManager.getPackageInfo',
  );
  // Сортировка «установленные первыми» (contracts §2).
  assert.match(pluginSource, /installed|others/, 'нет разделения установленных и остальных банков');
});

/** Тело метода `openBank` (до следующего приватного хелпера) — проверки без остальных методов. */
const openBankBody = (() => {
  const start = pluginSource.indexOf('public void openBank(');
  const end = pluginSource.indexOf('private static JSObject ok()', start);
  return start >= 0 && end > start ? pluginSource.slice(start, end) : '';
})();

test('КП-022/ADR-008: openBank строит явный intent по пакету выбранного банка', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  assert.match(openBankBody, /setPackage\s*\(/, 'openBank не привязывает intent к пакету (setPackage)');
  assert.doesNotMatch(
    openBankBody,
    /createChooser\s*\(/,
    'openBank не должен вызывать системный chooser (ADR-008, пересмотр ADR-006)',
  );
  // Формат открытия (ACTION_VIEW с реквизитом либо launch intent) — в хелпере buildBankIntent.
  assert.match(
    pluginSource,
    /buildBankIntent\s*\(/,
    'openBank не строит intent через buildBankIntent (deep link либо launch intent)',
  );
});

/** Тело хелпера `buildBankIntent` — формат открытия банка (deep link с реквизитом или launch intent). */
const bankIntentBody = (() => {
  const start = pluginSource.indexOf('private static Intent buildBankIntent(');
  const end = pluginSource.indexOf('private static String withRequisite(', start);
  return start >= 0 && end > start ? pluginSource.slice(start, end) : '';
})();

test('КП-022/ADR-008: buildBankIntent — deep link с реквизитом либо launch intent пакета', () => {
  assert.ok(bankIntentBody, 'не найден хелпер buildBankIntent');
  assert.match(bankIntentBody, /Intent\.ACTION_VIEW/, 'нет ACTION_VIEW для deep link банка');
  assert.match(bankIntentBody, /deepLink/, 'не используется deepLink банка');
  assert.match(
    bankIntentBody,
    /getLaunchIntentForPackage\s*\(/,
    'не используется launch intent, если deep link не задан',
  );
});

test('КП-022: openBank обрабатывает отсутствие обработчика (ActivityNotFoundException/SecurityException)', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  assert.match(openBankBody, /ActivityNotFoundException/, 'нет обработки ActivityNotFoundException');
  assert.match(openBankBody, /SecurityException/, 'нет обработки SecurityException');
  assert.match(openBankBody, /no-handler/, 'нет безопасного результата no-handler');
});

test('КП-022: openBank кладёт реквизит в ClipData/буфер обмена', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  assert.match(openBankBody, /ClipData/, 'реквизит не кладётся в ClipData/буфер обмена');
});

test('TM-N3: Java-плагин не логирует реквизиты', () => {
  assert.doesNotMatch(pluginSource, /\bLog\s*\./, 'в плагине есть вызовы Log.*');
  assert.doesNotMatch(pluginSource, /System\s*\.\s*(out|err)\s*\./, 'в плагине есть вывод в System.out/err');
  assert.doesNotMatch(pluginSource, /printStackTrace\s*\(/, 'в плагине есть printStackTrace');
  assert.doesNotMatch(pluginSource, /Toast\.makeText/, 'в плагине есть Toast с возможной утечкой');
});

test('MainActivity регистрирует нативный мост', () => {
  assert.match(
    mainActivity,
    /registerPlugin\s*\(\s*ExternalNavigationPlugin\.class\s*\)/,
    'MainActivity не регистрирует ExternalNavigationPlugin',
  );
});
