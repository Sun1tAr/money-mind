/**
 * Тесты нативного моста внешней навигации — ЗД-021 (ИН-006).
 *
 * Трассировка КП (на уровне моста/диспетчеризации; полная проверка внешних переходов —
 * ЗД-022, F-02):
 *  - КП-017 — режим «Ссылка»: переход по URL во внешнее приложение (системный браузер);
 *  - КП-018 — режим «Приложение»: запуск приложения явным intent по идентификатору;
 *  - КП-019/КП-022 — режим «Банк»: неявный intent по реквизиту (deep link/intent);
 *  - КП-023 — приложение банка выбирается системным chooser (без своего справочника);
 *  - КП-020 — список приложений для листа PICK через `PackageManager`.
 *
 * Контроли (threat-model ИН-006 §5):
 *  - F-02 — интерфейс `ExternalNavigation` подменяется моком: сервисы (ЗД-022) зависят от
 *           порта, а не от нативного класса;
 *  - F-04 / TM-N8 — узкий `<queries>`, `QUERY_ALL_PACKAGES` не запрашивается;
 *  - TM-N2 — `android:allowBackup="false"` сохраняется;
 *  - TM-N3 — реквизиты не логируются (нет `Log.*`, `System.out/err`, `printStackTrace`, `Toast`);
 *  - F-08 — идентификатор приложения — имя пакета; запуск — явным intent (`getLaunchIntentForPackage`).
 *
 * Граница проверки. Android SDK/эмулятор/WebView в этой среде отсутствуют, поэтому фактический
 * запуск intent'ов и системный chooser здесь **не воспроизводятся** (см. Handoff). Проверяются:
 *  1) поведение TS-обёртки над подменяемым мостом (нормализация результата, `AppInfo`);
 *  2) источники, задающие политику: манифест, `ExternalNavigationPlugin.java`, `MainActivity.java`.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/external-navigation.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AppInfo, OpenResult } from '../../src/domain/types.ts';
import type {
  ExternalNavigation,
  ExternalNavigationBridge,
} from '../../src/native/external-navigation.ts';
import { NativeExternalNavigation } from '../../src/native/external-navigation.ts';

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

test('launchApp вызывает мост с { appId } (КП-018)', async () => {
  const { bridge, calls } = fakeBridge();
  const nav = new NativeExternalNavigation(bridge);

  await nav.launchApp('com.example.bank');
  assert.deepEqual(calls, [['launchApp', { appId: 'com.example.bank' }]]);
});

test('openBank вызывает мост с { value } (КП-019/КП-022)', async () => {
  const { bridge, calls } = fakeBridge();
  const nav = new NativeExternalNavigation(bridge);

  await nav.openBank('4111 1111 1111 1111');
  assert.deepEqual(calls, [['openBank', { value: '4111 1111 1111 1111' }]]);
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

test('сбой моста не роняет приложение: open* → denied, listInstalledApps → []', async () => {
  const { bridge } = fakeBridge({
    async openUrl() {
      throw new Error('plugin unavailable');
    },
    async listInstalledApps() {
      throw new Error('plugin unavailable');
    },
  });
  const nav = new NativeExternalNavigation(bridge);

  assert.deepEqual(await nav.openUrl('https://x.example'), { ok: false, reason: 'denied' });
  assert.deepEqual(await nav.listInstalledApps(), []);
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

// --- F-02: интерфейс подменяется моком ---------------------------------------

test('F-02: ExternalNavigation подменяется моком (потребитель зависит от порта)', async () => {
  const mock: ExternalNavigation = {
    openUrl: async () => ({ ok: true }),
    launchApp: async () => ({ ok: false, reason: 'no-handler' }),
    openBank: async () => ({ ok: true }),
    listInstalledApps: async () => [{ id: 'com.example.bank', label: 'Банк' }],
  };

  // Потребитель (PaymentOpener, ЗД-022) принимает любой ExternalNavigation.
  const consumer = async (nav: ExternalNavigation): Promise<AppInfo[]> => nav.listInstalledApps();

  assert.deepEqual(await consumer(mock), [{ id: 'com.example.bank', label: 'Банк' }]);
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

test('DEF-02: манифест не объявляет ACTION_VIEW в <queries> (режим «Банк» не опирается на видимость)', () => {
  // Системный chooser не ограничен package visibility, поэтому scheme bank в <queries> не нужна
  // (ADR-006). Лишний ACTION_VIEW/https в <queries> — признак старого механизма (DEF-02).
  assert.doesNotMatch(
    manifest,
    /android\.intent\.action\.VIEW/,
    'в манифесте остался ACTION_VIEW (режим «Банк» должен работать без предпроверки видимости)',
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

test('мост предоставляет ровно четыре операции (TM-N11)', () => {
  for (const method of ['openUrl', 'launchApp', 'listInstalledApps', 'openBank']) {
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

/** Тело метода `openBank` (до следующего приватного хелпера) — проверки без остальных методов. */
const openBankBody = (() => {
  const start = pluginSource.indexOf('public void openBank(');
  const end = pluginSource.indexOf('private static JSObject ok()', start);
  return start >= 0 && end > start ? pluginSource.slice(start, end) : '';
})();

test('КП-019/КП-023: openBank строит неявный intent ACTION_VIEW и системный chooser', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  assert.match(openBankBody, /Intent\.ACTION_VIEW/, 'openBank не строит ACTION_VIEW (F-03)');
  assert.match(openBankBody, /Intent\.createChooser\s*\(/, 'нет системного chooser (КП-023)');
  assert.match(
    openBankBody,
    /createChooser\s*\([^)]*"Выберите приложение банка"/,
    'chooser без заголовка «Выберите приложение банка»',
  );
  assert.doesNotMatch(
    openBankBody,
    /setPackage\s*\(/,
    'неявный intent банка не должен быть привязан к пакету (setPackage)',
  );
});

test('DEF-02: openBank не делает предпроверку queryIntentActivities (chooser не ограничен видимостью)', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  // На Android 11+ предпроверка фильтруется видимостью пакетов и даёт ложный no-handler (ADR-006).
  assert.doesNotMatch(
    openBankBody,
    /queryIntentActivities\s*\(/,
    'openBank вызывает queryIntentActivities — ложный no-handler на Android 11+ (DEF-02)',
  );
});

test('DEF-02: openBank кладёт реквизит в ClipData/буфер обмена', () => {
  assert.ok(openBankBody, 'не найден метод openBank');
  assert.match(openBankBody, /ClipData/, 'реквизит не кладётся в ClipData/буфер обмена (ADR-006)');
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
