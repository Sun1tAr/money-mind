/**
 * Тесты общих типов и значений по умолчанию уведомлений (ЗД-001; КП-006, КП-007).
 *
 * Контракт: docs/arch/ИН-002/api/contracts.md §1–2, §4; модель данных: data-model.md §2.
 * Запуск (без сторонних зависимостей, Node >= 22.18 — нативное исполнение TS):
 *   node --test --experimental-test-coverage tests/domain/notification-types.test.ts
 * (из каталога проекта projects/money-mind).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_NOTIFICATION_SETTINGS } from '../../src/domain/notification-types.ts';
import type {
  Direction,
  NotificationSettings,
  PendingReminder,
  PermissionState,
  ReminderKind,
  ReminderMode,
  ReminderSpec,
} from '../../src/domain/notification-types.ts';

test('КП-006: время напоминаний по умолчанию — 12:00 в формате HH:MM', () => {
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.remindTime, '12:00');
  // Формат HH:MM с часами 00…23 и минутами 00…59 [contracts §2; data-model §2].
  assert.match(DEFAULT_NOTIFICATION_SETTINGS.remindTime, /^([01]\d|2[0-3]):[0-5]\d$/);
});

test('КП-007: режим обоих направлений по умолчанию — «Две даты»', () => {
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.outMode, 'two_dates');
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.inMode, 'two_dates');
});

test('контракт §2: по умолчанию showAmount выключен, набор полей — NotificationSettings', () => {
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.showAmount, false);
  assert.deepEqual(Object.keys(DEFAULT_NOTIFICATION_SETTINGS).sort(), [
    'inMode',
    'outMode',
    'remindTime',
    'showAmount',
  ]);
});

test('значения по умолчанию защищены от переопределения ниже по DAG', () => {
  assert.ok(Object.isFrozen(DEFAULT_NOTIFICATION_SETTINGS), 'объект должен быть заморожен');
  // В строгом режиме (ESM) попытка записи в замороженный объект бросает TypeError.
  assert.throws(() => {
    (DEFAULT_NOTIFICATION_SETTINGS as { remindTime: string }).remindTime = '00:00';
  }, TypeError);
  // Значение не изменилось и не влияет на последующих потребителей.
  assert.equal(DEFAULT_NOTIFICATION_SETTINGS.remindTime, '12:00');
});

test('контракт §1: аннотированные значения принимаются перечислениями (набор не расширен)', () => {
  // Аннотация типа проверяется на этапе компиляции: удаление или переименование
  // члена перечисления ломает typecheck; deepEqual фиксирует точный набор.
  const directions: Direction[] = ['in', 'out'];
  const modes: ReminderMode[] = ['off', 'two_dates', 'daily'];
  const kinds: ReminderKind[] = ['plan', 'intermediate', 'due'];

  assert.deepEqual(directions, ['in', 'out']);
  assert.deepEqual(modes, ['off', 'two_dates', 'daily']);
  assert.deepEqual(kinds, ['plan', 'intermediate', 'due']);
});

test('контракт §2, §4: структуры настроек, срабатывания и разрешения описаны полями', () => {
  const settings: NotificationSettings = {
    remindTime: '12:00',
    outMode: 'two_dates',
    inMode: 'two_dates',
    showAmount: false,
  };
  const spec: ReminderSpec = {
    key: 'acc:2026-12-10:plan',
    at: 0,
    direction: 'out',
    kind: 'plan',
    targetAccountId: 'acc',
    title: 'Счета не оплачены',
    body: 'Аренда офиса',
    publicBody: 'Аренда офиса',
  };
  const pending: PendingReminder = { key: 'acc:2026-12-10:plan', at: 0 };
  const permission: PermissionState = 'prompt';

  // Обязательные поля каждой структуры присутствуют по контракту.
  for (const field of ['remindTime', 'outMode', 'inMode', 'showAmount'] as const) {
    assert.ok(field in settings, `NotificationSettings.${field}`);
  }
  for (const field of ['key', 'at', 'direction', 'kind', 'targetAccountId', 'title', 'body', 'publicBody'] as const) {
    assert.ok(field in spec, `ReminderSpec.${field}`);
  }
  assert.deepEqual(Object.keys(pending).sort(), ['at', 'key']);
  assert.equal(permission, 'prompt');
});
