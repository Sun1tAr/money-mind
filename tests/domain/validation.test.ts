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

import { validate } from '../../src/domain/validation.ts';
import type { FieldError } from '../../src/domain/types.ts';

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
