/**
 * Тесты брендинга оболочки — ЗД-010. Покрывают КП-001.
 *
 * КП-001: на Android-устройстве ярлык и список приложений показывают «Money Mind».
 * Подпись на устройстве складывается из конфигурации оболочки: `appName` Capacitor →
 * `app_name`/`title_activity_main` в Android-ресурсах → `android:label` манифеста.
 * Проверяются источники, задающие подпись; фактический рендер ярлыка на самом
 * устройстве в этой среде недоступен (см. Handoff).
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/app-name.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Утверждённое название приложения (ТР-001/КП-001, РШ-001/РШ-009, U-01). */
const APP_NAME = 'Money Mind';

function sourcePath(rel: string): string {
  return fileURLToPath(new URL(rel, import.meta.url));
}

/** Имя приложения из конфигурации Capacitor — то, что попадает в ярлык оболочки. */
async function loadAppName(): Promise<string | undefined> {
  const mod = await import('../../capacitor.config.ts');
  return mod.default.appName;
}

/** Значение строкового ресурса Android по имени. */
function stringResource(resource: string): string {
  const xml = readFileSync(sourcePath('../../android/app/src/main/res/values/strings.xml'), 'utf8');
  const match = xml.match(new RegExp(`<string name="${resource}">([^<]*)</string>`));
  assert.ok(match, `строка ${resource} не найдена в strings.xml`);
  return match[1];
}

test('КП-001: appName оболочки Capacitor — «Money Mind»', async () => {
  assert.equal(await loadAppName(), APP_NAME);
});

test('КП-001: app_name и title_activity_main в Android-ресурсах — «Money Mind»', () => {
  assert.equal(stringResource('app_name'), APP_NAME);
  assert.equal(stringResource('title_activity_main'), APP_NAME);
});

test('КП-001: манифест берёт подпись приложения и активности из этих строк', () => {
  const manifest = readFileSync(sourcePath('../../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:label="@string\/app_name"/);
  assert.match(manifest, /android:label="@string\/title_activity_main"/);
});
