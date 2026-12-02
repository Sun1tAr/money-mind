/**
 * Тесты `PaymentOpener` — ЗД-022 (ИН-006; пересмотр ADR-008).
 *
 * Трассировка КП:
 *  - КП-016 — действие однозначно определяется `payment_method` (диспетчеризация по типу);
 *  - КП-017 — режим «Ссылка» открывается через `openUrl` (системный браузер);
 *  - КП-018 — режим «Приложение» запускается через `launchApp` (явный intent);
 *  - КП-019 — режим «Банк» без `bankId` возвращает `choose` со списком банков (внешнего перехода нет);
 *  - КП-022 — режим «Банк» с `bankId` выполняет внешний переход (`openBank(bankId, value)`);
 *  - КП-023 — список банков формирует справочник (пустой/нечитаемый справочник → `choose` с пустым
 *             списком; системный chooser не используется).
 *
 * Контроли (threat-model ИН-006 §5; ADR-008):
 *  - F-02 — сервис зависит от порта `ExternalNavigation`, поэтому нативный мост подменяется
 *           моком: проверяются диспетчеризация и состояния `choose`/`not-configured`/`no-handler`;
 *  - F-03 (ADR-008) — открытие банка выполняет нативный мост явным intent по пакету из справочника;
 *           сервис лишь передаёт `bankId` и реквизит (не формирует схему `bank://`, не вызывает chooser);
 *  - TM-N10 — отсутствие обработчика (`no-handler`) не роняет приложение;
 *  - TM-N3 — реквизиты способа оплаты не пишутся в консоль/логи.
 *
 * Граница проверки. Фактические внешние переходы (intent'ы) в этой среде **не воспроизводятся**:
 * Android SDK/эмулятор/WebView отсутствуют. Здесь проверяется диспетчеризация и состояния
 * `choose`/`not-configured`/`no-handler` с моком моста (F-02); реальные intent'ы подтверждаются
 * инструктированной ручной проверкой на устройстве.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/services/payment-opener.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AppInfo, BankInfo, PaymentMethod } from '../../src/domain/types.ts';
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
    async listBanks() {
      calls.push(['listBanks', undefined]);
      return [];
    },
    async openBank(bankId, value) {
      calls.push(['openBank', { bankId, value }]);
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

const BANKS: BankInfo[] = [
  { id: 'sberbank', name: 'Сбер', installed: true },
  { id: 'vtb', name: 'ВТБ', installed: false },
];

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

test('КП-016/КП-019: bank без bankId резолвит справочник и возвращает choose', async () => {
  const { navigation, calls } = fakeNavigation({
    async listBanks() {
      calls.push(['listBanks', undefined]);
      return BANKS;
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), {
    ok: false,
    reason: 'choose',
    options: BANKS,
  });
  // Внешнего перехода нет: вызван только резолв справочника (DEF-01).
  assert.deepEqual(calls, [['listBanks', undefined]]);
});

test('КП-016/КП-022: bank с bankId выполняет явный переход через openBank(bankId, value)', async () => {
  const { navigation, calls } = fakeNavigation();
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111 1111 1111 1111', { bankId: 'sberbank' }), {
    ok: true,
  });
  assert.deepEqual(calls, [['openBank', { bankId: 'sberbank', value: '4111 1111 1111 1111' }]]);
});

test('КП-016: каждый режим вызывает свой метод моста ровно один раз', async () => {
  const cases: Array<[PaymentMethod, unknown[], string]> = [
    ['link', ['https://x.example', undefined], 'openUrl'],
    ['app', ['com.example.app', undefined], 'launchApp'],
    ['bank', ['4111111111111111', { bankId: 'sberbank' }], 'openBank'],
  ];

  for (const [method, args, expected] of cases) {
    const { navigation, calls } = fakeNavigation();
    const opener = new LocalPaymentOpener(navigation);
    await opener.open(method, args[0] as string, args[1] as { bankId: string });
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
      for (const options of [undefined, { bankId: 'sberbank' }]) {
        const { navigation, calls } = fakeNavigation();
        const opener = new LocalPaymentOpener(navigation);

        assert.deepEqual(
          await opener.open(method, value, options),
          { ok: false, reason: 'not-configured' },
          `режим ${method}, значение ${String(value)}`,
        );
        assert.deepEqual(calls, []);
      }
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

test('TM-N10: no-handler моста пробрасывается (bank с bankId), приложение не падает', async () => {
  const { navigation } = fakeNavigation({
    async openBank() {
      return { ok: false, reason: 'no-handler' };
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111111111111111', { bankId: 'sberbank' }), {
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

// --- КП-019/КП-023: справочник банков для листа CHOOSE -----------------------

test('КП-023: пустой/нечитаемый справочник → choose с пустым списком (приложение не падает)', async () => {
  const { navigation } = fakeNavigation({
    async listBanks() {
      return [];
    },
  });
  const opener = new LocalPaymentOpener(navigation);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), {
    ok: false,
    reason: 'choose',
    options: [],
  });
});

test('КП-022/ADR-008: сервис не формирует bank:// и не вызывает chooser (формат открытия — у моста)', () => {
  assert.doesNotMatch(SOURCE, /bank:\/\/pay/, 'сервис не должен формировать схему bank:// (ADR-008)');
  assert.doesNotMatch(
    SOURCE,
    /createChooser\s*\(/,
    'сервис не должен вызывать системный chooser — переход по пакету выполняет нативный мост',
  );
  assert.match(SOURCE, /openBank\s*\(/, 'сервис должен делегировать переход мосту через openBank');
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
    listBanks: async () => BANKS,
    openBank: async () => ({ ok: true }),
    listInstalledApps: async () => [{ id: 'com.example.bank', label: 'Банк' }],
  };
  const opener = new LocalPaymentOpener(mock);

  assert.deepEqual(await opener.open('bank', '4111111111111111'), {
    ok: false,
    reason: 'choose',
    options: BANKS,
  });
  assert.deepEqual(await opener.listInstalledApps(), [{ id: 'com.example.bank', label: 'Банк' }]);
});

// --- TM-N3: реквизиты не логируются ------------------------------------------

test('TM-N3: PaymentOpener не пишет реквизиты в консоль/логи', () => {
  assert.doesNotMatch(SOURCE, /console\s*\./, 'источник использует console.* (риск утечки реквизитов)');
});
