/**
 * Тесты `PaymentOpener` — ЗД-022 (ИН-006).
 *
 * Трассировка КП:
 *  - КП-016 — действие однозначно определяется `payment_method` (диспетчеризация по типу);
 *  - КП-017 — режим «Ссылка» открывается через `openUrl` (системный браузер);
 *  - КП-018 — режим «Приложение» запускается через `launchApp` (явный intent);
 *  - КП-019 — режим «Банк» открывает выбор приложений банков через `openBank`;
 *  - КП-022 — внешний переход в банк по реквизиту (deep link/intent);
 *  - КП-023 — приложение банка выбирает система (без собственного справочника; Q002).
 *
 * Контроли (threat-model ИН-006 §5):
 *  - F-02 — сервис зависит от порта `ExternalNavigation`, поэтому нативный мост подменяется
 *           моком: проверяются диспетчеризация и состояния `not-configured`/`no-handler`;
 *  - F-03 — формат deep link/intent банка (`action`/URI) зафиксирован и покрыт тестом; открытие —
 *           системный chooser моста без предпроверки видимости (ADR-006, DEF-02);
 *  - TM-N10 — отсутствие обработчика (`no-handler`) не роняет приложение;
 *  - TM-N3 — реквизиты способа оплаты не пишутся в консоль/логи.
 *
 * Граница проверки. Фактические внешние переходы (intent'ы, системный chooser) в этой среде
 * **не воспроизводятся**: Android SDK/эмулятор/WebView отсутствуют. Здесь проверяется
 * диспетчеризация и состояния `not-configured`/`no-handler` с моком моста (F-02); реальные
 * intent'ы подтверждаются инструктированной ручной проверкой на устройстве.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/services/payment-opener.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AppInfo, PaymentMethod } from '../../src/domain/types.ts';
import type { ExternalNavigation } from '../../src/native/external-navigation.ts';
import { LocalPaymentOpener } from '../../src/services/payment-opener.ts';

/** Запись вызова моста: имя метода и переданный аргумент. */
type Call = [name: string, arg: unknown];

/** Мок порта `ExternalNavigation`: записывает вызовы, ответы задаются (точка подмены F-02). */
function fakeNavigation(overrides: Partial<ExternalNavigation> = {}): {
  navigation: ExternalNavigation;
  calls: Call[];
} {
  const calls: Call[] = [];
  const navigation: ExternalNavigation = {
    async openUrl(url) {
      calls.push(['openUrl', url]);
      return { ok: true };
    },
    async launchApp(appId) {
      calls.push(['launchApp', appId]);
      return { ok: true };
    },
    async openBank(value) {
      calls.push(['openBank', value]);
      return { ok: true };
    },
    async listInstalledApps() {
      calls.push(['listInstalledApps', undefined]);
      return [];
    },
    ...overrides,
  };
  return { navigation, calls };
}

const SOURCE = readFileSync(
  fileURLToPath(new URL('../../src/services/payment-opener.ts', import.meta.url)),
  'utf8',
);

// --- КП-016: диспетчеризация строго по `payment_method` ----------------------

test('КП-016/КП-017: link открывает URL через openUrl', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('link', 'https://bank.example/pay'), { ok: true });
  assert.deepEqual(calls, [['openUrl', 'https://bank.example/pay']]);
});

test('КП-016/КП-018: app запускает приложение через launchApp', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('app', 'com.example.bank'), { ok: true });
  assert.deepEqual(calls, [['launchApp', 'com.example.bank']]);
});

test('КП-016/КП-019: bank открывает выбор приложений банка через openBank', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), { ok: true });
  assert.deepEqual(calls.map((c) => c[0]), ['openBank']);
});

test('КП-016: каждый режим вызывает ровно один свой метод моста', async () => {
  const cases: Array<[PaymentMethod, string]> = [
    ['link', 'openUrl'],
    ['app', 'launchApp'],
    ['bank', 'openBank'],
  ];

  for (const [method, expected] of cases) {
    const { navigation, calls } = fakeNavigation();
    const opener = new LocalPaymentOpener(navigation);
    await opener.open(method, 'https://x.example');
    assert.deepEqual(calls.map((c) => c[0]), [expected], `режим ${method}`);
  }
});

// --- not-configured: способ не задан или реквизит пуст -----------------------

test('КП-016: способ не задан (null/undefined) → not-configured без вызова моста', async () => {
  for (const method of [null, undefined]) {
    const { navigation, calls } = fakeNavigation();
    const opener = new LocalPaymentOpener(navigation);

    assert.deepEqual(await opener.open(method, 'https://x.example'), {
      ok: false,
      reason: 'not-configured',
    });
    assert.deepEqual(calls, []);
  }
});

test('КП-016: пустой реквизит в каждом режиме → not-configured без вызова моста', async () => {
  const blanks: Array<string | null | undefined> = ['', '   ', null, undefined];

  for (const method of ['link', 'app', 'bank'] as PaymentMethod[]) {
    for (const value of blanks) {
      const { navigation, calls } = fakeNavigation();
      const opener = new LocalPaymentOpener(navigation);

      assert.deepEqual(
        await opener.open(method, value),
        { ok: false, reason: 'not-configured' },
        `режим ${method}, значение ${String(value)}`,
      );
      assert.deepEqual(calls, []);
    }
  }
});

test('недопустимый режим → not-configured (защита от некорректного ввода)', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('crypto' as PaymentMethod, 'x'), {
    ok: false,
    reason: 'not-configured',
  });
  assert.deepEqual(calls, []);
});

// --- Проброс результата моста (ok / no-handler / denied) ---------------------

test('ok моста пробрасывается без изменения (app)', async () => {
  const { navigation } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('app', 'com.example.bank'), { ok: true });
});

test('TM-N10: no-handler моста пробрасывается (bank), приложение не падает', async () => {
  const { navigation } = fakeNavigation({
    async openBank() {
      return { ok: false, reason: 'no-handler' };
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), {
    ok: false,
    reason: 'no-handler',
  });
});

test('TM-N4: denied моста (недопустимая схема link) пробрасывается', async () => {
  const { navigation } = fakeNavigation({
    async openUrl() {
      return { ok: false, reason: 'denied' };
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('link', 'javascript:alert(1)'), {
    ok: false,
    reason: 'denied',
  });
});

// --- F-03: формат deep link/intent банка -------------------------------------

test('F-03/КП-022: bank формирует deep link bank://pay?requisite=<encoded>', async () => {
  const cases: Array<[string, string]> = [
    ['4111111111111111', 'bank://pay?requisite=4111111111111111'],
    ['4111 1111 1111 1111', 'bank://pay?requisite=4111%201111%201111%201111'],
    ['+7 999 123-45-67', 'bank://pay?requisite=%2B7%20999%20123-45-67'],
  ];

  for (const [value, expected] of cases) {
    const { navigation, calls } = fakeNavigation();
    const opener = new LocalPaymentOpener(navigation);

    await opener.open('bank', value);
    assert.deepEqual(calls, [['openBank', expected]], `реквизит «${value}»`);
  }
});

test('F-03: bank обрезает пробелы вокруг реквизита', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  await opener.open('bank', '  4111111111111111  ');
  assert.deepEqual(calls, [['openBank', 'bank://pay?requisite=4111111111111111']]);
});

test('F-03: формат deep link/intent банка зафиксирован в коде (action + URI)', () => {
  assert.match(SOURCE, /android\.intent\.action\.VIEW/, 'в коде не зафиксирован action банка');
  assert.match(SOURCE, /bank:\/\/pay\?requisite=/, 'в коде не зафиксирован URI банка');
});

test('DEF-02: PaymentOpener не выполняет предпроверок видимости — выбор делает chooser моста', () => {
  // Сервис лишь формирует deep link и вызывает `openBank`; предпроверка `queryIntentActivities`
  // не нужна и отсутствует (chooser ОС не ограничен видимостью пакетов, ADR-006).
  assert.doesNotMatch(
    SOURCE,
    /queryIntentActivities\s*\(/,
    'сервис не должен проверять видимость пакетов (DEF-02)',
  );
});

// --- КП-020: список приложений для листа PICK --------------------------------

test('listInstalledApps делегирует мосту и возвращает AppInfo[]', async () => {
  const apps: AppInfo[] = [
    { id: 'com.example.bank', label: 'Банк' },
    { id: 'com.example.wallet', label: 'Кошелёк', icon: 'data:image/png;base64,AAAA' },
  ];
  const { navigation, calls } = fakeNavigation({
    async listInstalledApps() {
      calls.push(['listInstalledApps', undefined]);
      return apps;
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.listInstalledApps(), apps);
  assert.deepEqual(calls, [['listInstalledApps', undefined]]);
});

// --- F-02: сервис зависит от порта, подменяется моком ------------------------

test('F-02: PaymentOpener принимает любой ExternalNavigation (подмена моком)', async () => {
  const mock: ExternalNavigation = {
    openUrl: async () => ({ ok: true }),
    launchApp: async () => ({ ok: false, reason: 'no-handler' }),
    openBank: async () => ({ ok: true }),
    listInstalledApps: async () => [{ id: 'com.example.bank', label: 'Банк' }],
  };
  const opener = new LocalPaymentOpener(mock);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), { ok: true });
  assert.deepEqual(await opener.listInstalledApps(), [{ id: 'com.example.bank', label: 'Банк' }]);
});

// --- TM-N3: реквизиты не логируются ------------------------------------------

test('TM-N3: PaymentOpener не пишет реквизиты в консоль/логи', () => {
  assert.doesNotMatch(SOURCE, /console\s*\./, 'источник использует console.* (риск утечки реквизитов)');
});
