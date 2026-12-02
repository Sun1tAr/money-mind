/**
 * Тесты правил валидации домена (ЗД-001, КП-010).
 *
 * Контракт: docs/arch/ИН-001/api/contracts.md §3; модель: data-model.md §2.
 * Запуск (без сторонних зависимостей, Node >= 22.18 — нативное исполнение TS):
 *   node --test --experimental-test-coverage tests/domain/validation.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { normalizeCategoryName, validate, validateAmount, validateCategoryName } from '../../src/domain/validation.ts';
import type { AppInfo, CategoryView, FieldError, OpenResult } from '../../src/domain/types.ts';

const MSG_TITLE = 'Укажите наименование счёта';
const MSG_AMOUNT = 'Укажите сумму в рублях';
const MSG_LINK = 'Укажите корректную ссылку';
const MSG_DAY = 'Укажите число от 1 до 31';

function fields(errors: FieldError[]): string[] {
  return errors.map((e) => e.field);
}

/** Минимально валидный ввод: необязательные поля (link, description) опущены. */
function validInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'out',
    title: 'Аренда офиса',
    amountMinor: 4_500_000,
    planDay: 5,
    dueDay: 10,
    ...overrides,
  };
}

test('КП-010: полный валидный ввод не даёт ошибок', () => {
  const errors = validate({
    type: 'in',
    title: 'Зарплата',
    amountMinor: 12_000_000,
    link: 'https://bank.example/pay',
    description: 'Поступление за месяц',
    planDay: 10,
    dueDay: 15,
  });
  assert.deepEqual(errors, []);
});

test('КП-010: необязательные link и description можно опустить', () => {
  assert.deepEqual(validate(validInput()), []);
  assert.deepEqual(validate(validInput({ link: '', description: '' })), []);
});

test('title: пустое и пробельное значение отклоняется сообщением T-55', () => {
  for (const title of ['', '   ', '\t\n']) {
    const errors = validate(validInput({ title }));
    assert.deepEqual(fields(errors), ['title'], `title=${JSON.stringify(title)}`);
    assert.equal(errors[0].message, MSG_TITLE);
  }
});

test('title: отсутствующее значение отклоняется', () => {
  const input = validInput();
  delete input.title;
  assert.deepEqual(fields(validate(input)), ['title']);
});

test('title: пробелы по краям обрезаются и не мешают', () => {
  assert.deepEqual(validate(validInput({ title: '  Аренда офиса  ' })), []);
});

test('title: граница длины — 80 допустимо, 81 отклоняется', () => {
  assert.deepEqual(validate(validInput({ title: 'а'.repeat(80) })), []);
  assert.deepEqual(fields(validate(validInput({ title: 'а'.repeat(81) }))), ['title']);
});

test('amountMinor: 0 допустимо; отрицательное и нецелое отклоняются (T-56)', () => {
  assert.deepEqual(validate(validInput({ amountMinor: 0 })), []);
  assert.deepEqual(fields(validate(validInput({ amountMinor: -1 }))), ['amountMinor']);
  assert.deepEqual(fields(validate(validInput({ amountMinor: 10.5 }))), ['amountMinor']);
  assert.equal(validate(validInput({ amountMinor: -1 }))[0].message, MSG_AMOUNT);
});

test('amountMinor: нечисловое и отсутствующее значение отклоняются', () => {
  assert.deepEqual(fields(validate(validInput({ amountMinor: 'abc' }))), ['amountMinor']);
  const input = validInput();
  delete input.amountMinor;
  assert.deepEqual(fields(validate(input)), ['amountMinor']);
});

test('amountMinor: числовая строка (сырое значение формы) принимается', () => {
  assert.deepEqual(validate(validInput({ amountMinor: '4500000' })), []);
});

test('link: пустое значение и отсутствие допустимы', () => {
  assert.deepEqual(validate(validInput()), []);
  assert.deepEqual(validate(validInput({ link: '' })), []);
  assert.deepEqual(validate(validInput({ link: undefined })), []);
});

test('link: абсолютный http(s) принимается', () => {
  assert.deepEqual(validate(validInput({ link: 'http://a.example' })), []);
  assert.deepEqual(validate(validInput({ link: 'https://a.example/pay?x=1' })), []);
  assert.deepEqual(validate(validInput({ link: '  https://a.example  ' })), []);
});

test('link: относительные и небезопасные схемы отклоняются (TM-I4)', () => {
  const bad = [
    'a.example/pay',
    '/pay',
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'ftp://a.example',
    'http://',
  ];
  for (const link of bad) {
    const errors = validate(validInput({ link }));
    assert.deepEqual(fields(errors), ['link'], `ожидалась ошибка ссылки для ${link}`);
    assert.equal(errors[0].message, MSG_LINK);
  }
});

test('planDay/dueDay: границы 1 и 31 допустимы', () => {
  assert.deepEqual(validate(validInput({ planDay: 1, dueDay: 31 })), []);
  assert.deepEqual(validate(validInput({ planDay: 31, dueDay: 1 })), []);
});

test('planDay/dueDay: 0 и 32 отклоняются сообщением T-57', () => {
  assert.deepEqual(fields(validate(validInput({ planDay: 0 }))), ['planDay']);
  assert.deepEqual(fields(validate(validInput({ planDay: 32 }))), ['planDay']);
  assert.deepEqual(fields(validate(validInput({ dueDay: 0 }))), ['dueDay']);
  const errors = validate(validInput({ dueDay: 32 }));
  assert.deepEqual(fields(errors), ['dueDay']);
  assert.equal(errors[0].message, MSG_DAY);
});

test('planDay/dueDay: нецелое, нечисловое и отсутствующее значение отклоняются', () => {
  assert.deepEqual(fields(validate(validInput({ planDay: 5.5 }))), ['planDay']);
  assert.deepEqual(fields(validate(validInput({ dueDay: 'x' }))), ['dueDay']);
  const input = validInput();
  delete input.planDay;
  assert.deepEqual(fields(validate(input)), ['planDay']);
});

test('planDay/dueDay: числовая строка принимается', () => {
  assert.deepEqual(validate(validInput({ planDay: '5', dueDay: '10' })), []);
});

test('собираются все ошибки одновременно, порядок полей стабилен', () => {
  assert.deepEqual(fields(validate({})), ['title', 'amountMinor', 'planDay', 'dueDay']);
});

test('ошибка необязательного поля link не блокирует ошибки других полей', () => {
  const errors = validate(validInput({ title: '', link: 'javascript:alert(1)', dueDay: 0 }));
  assert.deepEqual(fields(errors).sort(), ['dueDay', 'link', 'title']);
});

test('не-объектный ввод трактуется как пустая форма', () => {
  const expected = ['title', 'amountMinor', 'planDay', 'dueDay'];
  assert.deepEqual(fields(validate(null)), expected);
  assert.deepEqual(fields(validate(undefined)), expected);
  assert.deepEqual(fields(validate('нет')), expected);
});

// --- ИН-004 / ЗД-003: фактическая сумма, категория, способ оплаты (allow-list http(s)) ---

const MSG_CATEGORY_NAME = 'Укажите название категории';
const MSG_PAYMENT_METHOD = 'Выберите способ оплаты';
const MSG_PAYMENT_VALUE = 'Укажите корректное значение способа оплаты';

test('КП-001: фактическая сумма — целое ≥ 0', () => {
  assert.deepEqual(validateAmount(0), []);
  assert.deepEqual(validateAmount(97_000), []);
  assert.deepEqual(validateAmount('97000'), []);
  assert.deepEqual(fields(validateAmount(-1)), ['amountMinor']);
  assert.deepEqual(fields(validateAmount(10.5)), ['amountMinor']);
  assert.deepEqual(fields(validateAmount('')), ['amountMinor']);
  assert.deepEqual(fields(validateAmount(undefined)), ['amountMinor']);
  assert.equal(validateAmount(-1)[0].message, MSG_AMOUNT);
});

test('КП-001: validateAmount позволяет задать имя поля (фактическая сумма подтверждения)', () => {
  assert.deepEqual(fields(validateAmount(-1, 'actualAmountMinor')), ['actualAmountMinor']);
  assert.deepEqual(validateAmount(97000, 'actualAmountMinor'), []);
});

test('имя категории: непустое и ≤ 40 символов', () => {
  assert.deepEqual(validateCategoryName('Дом'), []);
  assert.deepEqual(validateCategoryName('а'.repeat(40)), []);
  for (const bad of ['', '   ', '\t\n', 'а'.repeat(41), undefined, null]) {
    const errors = validateCategoryName(bad);
    assert.deepEqual(fields(errors), ['name'], `name=${JSON.stringify(bad)}`);
    assert.equal(errors[0].message, MSG_CATEGORY_NAME);
  }
});

test('имя категории: пробелы по краям обрезаются', () => {
  assert.deepEqual(validateCategoryName('  Дом  '), []);
});

test('КП-009: доступны три режима способа оплаты (link/app/bank)', () => {
  assert.deepEqual(validate(validInput({ paymentMethod: 'link', paymentValue: 'https://bank.example/pay' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'app' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'bank', paymentValue: '4111 1111 1111 1111' })), []);
});

test('КП-010: способ оплаты — одно значение из enum или пусто', () => {
  assert.deepEqual(validate(validInput({ paymentMethod: null, paymentValue: null })), []);
  assert.deepEqual(validate(validInput()), []);
  assert.deepEqual(fields(validate(validInput({ paymentMethod: 'crypto' }))), ['paymentMethod']);
  assert.equal(validate(validInput({ paymentMethod: 'crypto' }))[0].message, MSG_PAYMENT_METHOD);
});

test('paymentValue: для link — абсолютный http(s) URL (allow-list, TM-N4)', () => {
  assert.deepEqual(validate(validInput({ paymentMethod: 'link', paymentValue: 'https://a.example/pay?x=1' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'link', paymentValue: 'http://a.example' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'link', paymentValue: '  https://a.example  ' })), []);
  const bad = [
    '',
    '   ',
    'a.example/pay',
    '/pay',
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'ftp://a.example',
    'http://',
  ];
  for (const value of bad) {
    const errors = validate(validInput({ paymentMethod: 'link', paymentValue: value }));
    assert.deepEqual(fields(errors), ['paymentValue'], `ожидалась ошибка значения для ${JSON.stringify(value)}`);
    assert.equal(errors[0].message, MSG_PAYMENT_VALUE);
  }
});

test('paymentValue: для bank — непустая строка (номер карты или телефона)', () => {
  assert.deepEqual(validate(validInput({ paymentMethod: 'bank', paymentValue: '4111 1111 1111 1111' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'bank', paymentValue: '+7 900 000-00-00' })), []);
  for (const value of ['', '   ', undefined, null]) {
    assert.deepEqual(
      fields(validate(validInput({ paymentMethod: 'bank', paymentValue: value }))),
      ['paymentValue'],
      `value=${String(value)}`,
    );
  }
});

test('КП-021/F-08: paymentValue при app — пусто (не выбрано) или непустой идентификатор приложения', () => {
  // приложение не выбрано — значение пусто
  assert.deepEqual(validate(validInput({ paymentMethod: 'app' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'app', paymentValue: '' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'app', paymentValue: '   ' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'app', paymentValue: null })), []);
  // приложение выбрано — непрозрачный непустой идентификатор (формат не проверяется)
  assert.deepEqual(validate(validInput({ paymentMethod: 'app', paymentValue: 'com.example.bank' })), []);
  assert.deepEqual(validate(validInput({ paymentMethod: 'app', paymentValue: '  com.example.bank  ' })), []);
  // нестроковое «сырое» значение отклоняется
  for (const value of [12345, {}, [], true]) {
    assert.deepEqual(
      fields(validate(validInput({ paymentMethod: 'app', paymentValue: value }))),
      ['paymentValue'],
      `value=${JSON.stringify(value)}`,
    );
  }
});

test('paymentValue: без способа (null) значение тоже должно быть пустым (инвариант 6)', () => {
  assert.deepEqual(validate(validInput({ paymentMethod: null, paymentValue: '' })), []);
  assert.deepEqual(
    fields(validate(validInput({ paymentMethod: null, paymentValue: 'https://a.example' }))),
    ['paymentValue'],
  );
});

test('КП-013: у дохода (type=in) способ оплаты принудительно null — поля не проверяются', () => {
  // заполненные/небезопасные значения не дают ошибок: пара к доходу не применяется
  assert.deepEqual(validate(validInput({ type: 'in', paymentMethod: 'link', paymentValue: 'javascript:alert(1)' })), []);
  assert.deepEqual(validate(validInput({ type: 'in', paymentMethod: 'bank', paymentValue: '' })), []);
  // отсутствие type трактуется как доход (значение по умолчанию, как в AccountService)
  const noType = validInput({ paymentMethod: 'link', paymentValue: 'javascript:alert(1)' });
  delete noType.type;
  assert.deepEqual(validate(noType), []);
});

test('КП-008: у расхода способ оплаты проверяется и принимается', () => {
  assert.deepEqual(
    fields(validate(validInput({ type: 'out', paymentMethod: 'link', paymentValue: 'javascript:alert(1)' }))),
    ['paymentValue'],
  );
  assert.deepEqual(validate(validInput({ type: 'out', paymentMethod: 'link', paymentValue: 'https://a.example' })), []);
});

test('paymentValue: нестроковое «сырое» значение отклоняется (число, объект)', () => {
  assert.deepEqual(fields(validate(validInput({ paymentMethod: 'bank', paymentValue: 12345 }))), ['paymentValue']);
  assert.deepEqual(fields(validate(validInput({ paymentMethod: 'app', paymentValue: {} }))), ['paymentValue']);
});

test('paymentMethod: нестроковое «сырое» значение отклоняется', () => {
  assert.deepEqual(fields(validate(validInput({ paymentMethod: 7 }))), ['paymentMethod']);
});

test('ИН-004: собираются все ошибки одновременно (сумма и способ оплаты)', () => {
  const errors = validate(
    validInput({ type: 'out', amountMinor: -1, paymentMethod: 'link', paymentValue: 'nope' }),
  );
  assert.deepEqual(fields(errors).sort(), ['amountMinor', 'paymentValue']);
});

// --- ИН-006 / ЗД-020: типы открытия оплаты, нормализация имени и уникальность (F-01, F-08) ---

test('ИН-006: типы AppInfo, OpenResult, CategoryView объявлены и структурно корректны', () => {
  const app: AppInfo = { id: 'com.example.bank', label: 'Банк', icon: 'data:image/png;base64,AA' };
  assert.equal(app.id, 'com.example.bank');
  assert.equal(app.label, 'Банк');
  assert.equal(app.icon, 'data:image/png;base64,AA');
  const minimal: AppInfo = { id: 'com.example', label: 'Пример' };
  assert.equal(minimal.icon, undefined);

  const results: OpenResult[] = [
    { ok: true },
    { ok: false, reason: 'not-configured' },
    { ok: false, reason: 'no-handler' },
    { ok: false, reason: 'denied' },
  ];
  assert.deepEqual(results, [
    { ok: true },
    { ok: false, reason: 'not-configured' },
    { ok: false, reason: 'no-handler' },
    { ok: false, reason: 'denied' },
  ]);

  const view: CategoryView = { id: 'cat-1', name: 'Дом', createdAt: 1, updatedAt: 2, accountCount: 3 };
  assert.equal(view.accountCount, 3);
  assert.equal(view.name, 'Дом');
});

test('ИН-006/F-01: нормализация имени — trim + Unicode-lowercase (кириллица)', () => {
  assert.equal(normalizeCategoryName('  Дом  '), 'дом');
  assert.equal(normalizeCategoryName('ДОМ'), 'дом');
  assert.equal(normalizeCategoryName('дом'), 'дом');
  assert.equal(normalizeCategoryName('  ЖИЛЬЁ  '), 'жильё');
  assert.equal(normalizeCategoryName('Аренда'), 'аренда');
  assert.equal(normalizeCategoryName('Home'), 'home');
  // разные регистры кириллицы дают один ключ; разные имена — разные ключи
  assert.equal(normalizeCategoryName('Дом'), normalizeCategoryName('доМ'));
  assert.notEqual(normalizeCategoryName('Дом'), normalizeCategoryName('Дома'));
});

test('КП-024/F-01: имя категории уникально без учёта регистра (кириллица)', () => {
  const existing = ['Дом', 'Отпуск'];
  for (const duplicate of ['Дом', 'дом', 'ДОМ', '  доМ  ']) {
    const errors = validateCategoryName(duplicate, existing);
    assert.deepEqual(fields(errors), ['name'], `duplicate=${JSON.stringify(duplicate)}`);
    assert.equal(errors[0].message, MSG_CATEGORY_NAME);
  }
  // другое имя (в т.ч. отличное по нормализованному ключу) принимается
  assert.deepEqual(validateCategoryName('Жильё', existing), []);
  assert.deepEqual(validateCategoryName('Дома', existing), []);
  // без списка существующих имён уникальность не проверяется
  assert.deepEqual(validateCategoryName('Дом'), []);
});

test('ИН-006/F-01: уникальность сравнивается по нормализованному ключу обеих сторон', () => {
  assert.deepEqual(fields(validateCategoryName('Отпуск', ['  отпуск '])), ['name']);
  assert.deepEqual(fields(validateCategoryName('  ОТПУСК  ', ['Отпуск'])), ['name']);
  assert.deepEqual(validateCategoryName('Отпуск2', ['Отпуск']), []);
});

test('ИН-006: уникальность не отменяет проверку непустоты и длины', () => {
  assert.deepEqual(fields(validateCategoryName('', ['Дом'])), ['name']);
  assert.deepEqual(fields(validateCategoryName('   ', ['Дом'])), ['name']);
  assert.deepEqual(fields(validateCategoryName('а'.repeat(41), ['Дом'])), ['name']);
  assert.deepEqual(validateCategoryName('а'.repeat(40), ['Дом']), []);
});
