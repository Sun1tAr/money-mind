/**
 * Тесты чистой функции NotificationPresenter.present() (ЗД-004; КП-002, КП-004, КП-014, КП-015).
 *
 * Контракт: docs/arch/ИН-002/api/contracts.md §6 (`NotificationPresenter`);
 * тексты — docs/initiatives/ИН-002/ТЗ.md §3 (дословно) и docs/ui/ИН-002/UI-спецификация.md §8
 * (T-50/51/52 заголовки, T-53 названия, T-54 сумма); приватность — ТЗ §5, `adr/004`.
 *
 * Запуск (без сторонних зависимостей, Node >= 22.6 — нативное исполнение TS):
 *   node --test --experimental-strip-types tests/services/notification-presenter.test.ts
 * (из каталога проекта projects/money-mind).
 *
 * Ожидаемые строки выведены из требований и прототипа (`.proto-ncard`, «− 16 000 ₽»),
 * а не из алгоритма форматирования. Знак суммы — как в карточках: «+» для входящих,
 * «−» (U+2212) для исходящих.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { present, notificationPresenter } from '../../src/services/notification-presenter.ts';

/** Знак минус U+2212, как в отображении сумм приложения. */
const MINUS = '\u2212';

// --- КП-002: текст исходящего напоминания (ТР-002; T-50, T-53) ---

test('КП-002: исходящее напоминание — заголовок «Счета не оплачены» и названия счетов', () => {
  const result = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет'],
    amountMinor: 1_600_000,
    showAmount: false,
  });

  assert.equal(result.title, 'Счета не оплачены');
  assert.equal(result.body, 'Интернет');
  assert.equal(result.publicBody, 'Интернет');
});

test('КП-002: повтор (промежуточная дата) совпадает с первым текстом; крайняя — тот же заголовок', () => {
  const first = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет'],
    amountMinor: 1_600_000,
    showAmount: false,
  });
  const repeat = present({
    direction: 'out',
    kind: 'intermediate',
    accountNames: ['Интернет'],
    amountMinor: 1_600_000,
    showAmount: false,
  });
  const due = present({
    direction: 'out',
    kind: 'due',
    accountNames: ['Интернет'],
    amountMinor: 1_600_000,
    showAmount: false,
  });

  assert.deepEqual(repeat, first, 'текст повтора совпадает с текстом первого напоминания');
  assert.equal(due.title, 'Счета не оплачены', 'исходящий заголовок един для всех дат');
  assert.equal(due.body, 'Интернет');
});

// --- КП-004: тексты входящего напоминания по дате (ТР-004; T-51, T-52) ---

test('КП-004: входящее в планируемую/промежуточную — «Вы получили поступления?» и названия', () => {
  for (const kind of ['plan', 'intermediate'] as const) {
    const result = present({
      direction: 'in',
      kind,
      accountNames: ['Зарплата'],
      amountMinor: null,
      showAmount: false,
    });

    assert.equal(result.title, 'Вы получили поступления?');
    assert.equal(result.body, 'Зарплата');
  }
});

test('КП-004: входящее в крайнюю дату (получение не подтверждено) — отдельный вопрос «Вы еще не получили?»', () => {
  const result = present({
    direction: 'in',
    kind: 'due',
    accountNames: ['Зарплата'],
    amountMinor: null,
    showAmount: false,
  });

  assert.equal(result.title, 'Вы еще не получили?');
});

// --- КП-014: сумма на заблокированном экране не показывается ни при каком чек-боксе ---

test('КП-014: publicBody содержит только названия без суммы при любом showAmount', () => {
  for (const showAmount of [true, false]) {
    const result = present({
      direction: 'out',
      kind: 'due',
      accountNames: ['Интернет', 'Подписка'],
      amountMinor: 1_600_000,
      showAmount,
    });

    assert.equal(result.publicBody, 'Интернет, Подписка');
    assert.ok(!result.publicBody.includes('Сумма'), 'в publicBody нет подписи суммы');
    assert.ok(!/[0-9]/.test(result.publicBody), 'в publicBody нет цифр суммы');
  }
});

// --- КП-015: сумма в шторке только при включённом чек-боксе ---

test('КП-015: при выключенном чек-боксе сумма скрыта и body === publicBody', () => {
  const result = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет', 'Подписка'],
    amountMinor: 1_600_000,
    showAmount: false,
  });

  assert.ok(!result.body.includes('Сумма'), 'в шторке суммы нет');
  assert.equal(result.body, result.publicBody, 'без суммы оба представления совпадают');
});

test('КП-015: при включённом чек-боксе сумма показана в шторке (исходящая — со знаком «−»)', () => {
  const result = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет'],
    amountMinor: 1_600_000,
    showAmount: true,
  });

  assert.equal(result.body, `Интернет\nСумма: ${MINUS} 16 000 ₽`);
  assert.equal(result.publicBody, 'Интернет');
});

// --- Границы: знак/копейки/отсутствие суммы ---

test('Входящая сумма показывается со знаком «+», копейки — через запятую', () => {
  const result = present({
    direction: 'in',
    kind: 'due',
    accountNames: ['Зарплата'],
    amountMinor: 1_600_050,
    showAmount: true,
  });

  assert.equal(result.body, 'Зарплата\nСумма: + 16 000,50 ₽');
});

test('showAmount=true, но сумма отсутствует (null) — сумма не добавляется, body === publicBody', () => {
  const result = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет'],
    amountMinor: null,
    showAmount: true,
  });

  assert.equal(result.body, result.publicBody);
  assert.ok(!result.body.includes('Сумма'));
});

test('Несколько названий перечисляются через запятую с пробелом (T-53)', () => {
  const result = present({
    direction: 'out',
    kind: 'plan',
    accountNames: ['Интернет', 'Подписка', 'Аренда'],
    amountMinor: null,
    showAmount: true,
  });

  assert.equal(result.body, 'Интернет, Подписка, Аренда');
  assert.equal(result.publicBody, 'Интернет, Подписка, Аренда');
});

test('Единственный экземпляр реализует контракт NotificationPresenter', () => {
  assert.equal(typeof notificationPresenter.present, 'function');
  assert.deepEqual(
    notificationPresenter.present({
      direction: 'out',
      kind: 'plan',
      accountNames: ['Интернет'],
      amountMinor: null,
      showAmount: false,
    }),
    present({
      direction: 'out',
      kind: 'plan',
      accountNames: ['Интернет'],
      amountMinor: null,
      showAmount: false,
    }),
  );
});
