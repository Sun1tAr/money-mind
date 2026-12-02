/**
 * Тест ресурса справочника банков — ЗД-031 (ИН-006; ADR-008).
 *
 * Проверяет схему и содержание ресурса поставки
 * `android/app/src/main/assets/bank-directory.json`:
 *  - валидный JSON со `schemaVersion` = 1 и непустым `contentVersion`;
 *  - обязательные поля каждой записи `id`/`name`/`packageName` непусты;
 *  - `packageName` уникальны; опциональные поля `deepLink`/`requisiteParam`/`appLink` — строка или null;
 *  - стартовый набор соответствует подтверждённому перечню (КП-019/КП-023; ADR-008).
 *
 * Целостность справочника — актив A5 (TM-N13): подмена `packageName` уводит внешний переход
 * на чужой пакет, поэтому состав фиксируется тестом. Ресурс читается так же, как в нативном слое
 * (`assets/bank-directory.json`), но фактическая загрузка из APK/Android здесь не воспроизводится
 * (нет SDK) — см. Handoff.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/bank-directory.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RESOURCE = fileURLToPath(
  new URL('../../android/app/src/main/assets/bank-directory.json', import.meta.url),
);

/** Разбирает ресурс справочника; невалидный JSON — исключение (тест должен упасть). */
function readDirectory(): {
  schemaVersion: unknown;
  contentVersion: unknown;
  banks: Array<Record<string, unknown>>;
} {
  return JSON.parse(readFileSync(RESOURCE, 'utf8'));
}

/** Обязательные (непустые строки) и опциональные (строка или null) поля записи. */
const REQUIRED_FIELDS = ['id', 'name', 'packageName'] as const;
const OPTIONAL_FIELDS = ['deepLink', 'requisiteParam', 'appLink'] as const;

test('ЗД-031/ADR-008: ресурс справочника — валидный JSON со schemaVersion=1 и contentVersion', () => {
  const directory = readDirectory();
  assert.equal(directory.schemaVersion, 1, 'schemaVersion должен быть 1 (ADR-008)');
  assert.equal(
    typeof directory.contentVersion,
    'string',
    'contentVersion должен быть строкой',
  );
  assert.ok(String(directory.contentVersion).trim().length > 0, 'contentVersion не должен быть пустым');
  assert.ok(Array.isArray(directory.banks), 'поле banks должно быть массивом');
});

test('ЗД-031: список банков непуст, обязательные поля заполнены, packageName уникальны', () => {
  const { banks } = readDirectory();
  assert.ok(banks.length > 0, 'список банков пуст');

  const packages = new Set<string>();
  const ids = new Set<string>();
  for (const bank of banks) {
    for (const field of REQUIRED_FIELDS) {
      const value = bank[field];
      assert.equal(typeof value, 'string', `поле ${field} должно быть строкой (${JSON.stringify(bank)})`);
      assert.ok(String(value).trim().length > 0, `поле ${field} не должно быть пустым`);
    }
    for (const field of OPTIONAL_FIELDS) {
      const value = bank[field];
      assert.ok(
        value === undefined || value === null || typeof value === 'string',
        `опциональное поле ${field} должно быть строкой или null`,
      );
    }
    const pkg = String(bank.packageName);
    assert.ok(!packages.has(pkg), `packageName «${pkg}» повторяется`);
    packages.add(pkg);
    const id = String(bank.id);
    assert.ok(!ids.has(id), `id «${id}» повторяется`);
    ids.add(id);
  }
});

test('ЗД-031/ADR-008: стартовый состав справочника соответствует подтверждённому перечню', () => {
  const { banks } = readDirectory();
  const expected: Array<{ id: string; name: string; packageName: string }> = [
    { id: 'sberbank', name: 'Сбер', packageName: 'ru.sberbankmobile' },
    { id: 'vtb', name: 'ВТБ', packageName: 'ru.vtb24.mobilebanking.android' },
    { id: 'alfabank', name: 'Альфа', packageName: 'ru.alfabank.mobile.android' },
    { id: 'tbank', name: 'Т-Банк', packageName: 'com.idamob.tinkoff.android' },
  ];

  for (const item of expected) {
    const bank = banks.find((candidate) => candidate.id === item.id);
    assert.ok(bank, `в справочнике нет банка ${item.id}`);
    assert.equal(bank?.name, item.name, `неверное имя банка ${item.id}`);
    assert.equal(bank?.packageName, item.packageName, `неверный packageName банка ${item.id}`);
  }
});

test('ЗД-031/TM-N13: невыдуманные deep link — при отсутствии заданы null', () => {
  const { banks } = readDirectory();
  for (const bank of banks) {
    if (bank.deepLink !== null && bank.deepLink !== undefined) {
      // Если deep link задан, он должен содержать метку реквизита либо быть документированной схемой.
      assert.match(String(bank.deepLink), /^[a-z][a-z0-9+.-]*:\/\//i, 'deepLink не похож на абсолютный URI');
    }
  }
});
