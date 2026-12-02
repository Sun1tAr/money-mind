/**
 * Тесты конфигурации безопасности Android-оболочки — ЗД-011 (ИН-004).
 *
 * Трассировка: КП-009 (режим «Ссылка» — переход по URL) и КП-012 (внешний переход
 * с карточки способа оплаты). Оболочка обеспечивает безопасность этого перехода:
 * ссылка открывается вне WebView, а сам WebView не может навигировать на опасные схемы.
 *
 * Контроли (threat-model ИН-004 §4):
 *  - TM-N2: `android:allowBackup="false"` — реквизиты (PII: номер карты/телефона)
 *           не уходят в облачный auto-backup.
 *  - TM-N3: реквизиты `payment_value` не пишутся в логи и сообщения об ошибках.
 *  - TM-N4: allow-list схем `http(s)`; WebView не навигирует на `javascript:`/`file:`
 *           (и прочие схемы); внешние переходы — вне WebView (системным браузером).
 *
 * Граница проверки. Android SDK/эмулятор/WebView в этой среде отсутствуют, поэтому
 * фактическая навигация на устройстве здесь **не воспроизводится** (см. Handoff).
 * Проверяются **источники, задающие политику**: манифест и `MainActivity.java`.
 * Набор разрешённых схем вынесен в отдельную константу `ALLOWED_SCHEMES`; тест
 * извлекает его и сверяет с ожидаемой политикой, а также проверяет наличие ветки
 * блокировки не-http(s)-схем и делегирование внешнего перехода Capacitor
 * (`Bridge.launchIntent` — открытие системным браузером, вне WebView).
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/security-config.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function sourcePath(rel: string): string {
  return fileURLToPath(new URL(rel, import.meta.url));
}

const MANIFEST = sourcePath('../../android/app/src/main/AndroidManifest.xml');
const MAIN_ACTIVITY = sourcePath('../../android/app/src/main/java/com/b4e/moneymind/MainActivity.java');

const manifest = readFileSync(MANIFEST, 'utf8');
const mainActivity = readFileSync(MAIN_ACTIVITY, 'utf8');

/** Литеральный набор разрешённых схем из константы `ALLOWED_SCHEMES` в MainActivity. */
function allowedSchemes(source: string): Set<string> {
  const decl = source.match(/ALLOWED_SCHEMES\s*=[^;]+;/s);
  assert.ok(decl, 'в MainActivity не найдена константа ALLOWED_SCHEMES');
  return new Set([...decl[0].matchAll(/"([a-z][a-z0-9+.-]*)"/gi)].map((m) => m[1].toLowerCase()));
}

/** Тело метода навигации — для проверки ветки блокировки (не-http(s) → true). */
function secureNavigationBody(source: string): string {
  // Закрывающая скобка метода — на отступе 8 пробелов (вложенный класс → метод).
  const method = source.match(/boolean\s+secureNavigation\s*\([^)]*\)\s*\{([\s\S]*?)\n {8}\}/);
  assert.ok(method, 'в MainActivity не найден метод secureNavigation');
  return method[1];
}

// --- TM-N2: auto-backup отключён (PII не покидает устройство) ----------------

test('TM-N2: манифест запрещает auto-backup (android:allowBackup="false")', () => {
  assert.match(manifest, /android:allowBackup="false"/, 'allowBackup=false не задан в манифесте');
  assert.doesNotMatch(manifest, /android:allowBackup="true"/, 'allowBackup=true недопустим (PII в облаке)');
});

// --- TM-N4: allow-list схем и запрет навигации WebView ----------------------

test('TM-N4: allow-list схем навигации — ровно http и https', () => {
  const schemes = allowedSchemes(mainActivity);
  assert.deepEqual([...schemes].sort(), ['http', 'https'], `неверный allow-list: ${[...schemes].join(', ')}`);
  for (const dangerous of ['javascript', 'file', 'data', 'blob', 'content', 'intent']) {
    assert.ok(!schemes.has(dangerous), `опасная схема «${dangerous}» не должна входить в allow-list`);
  }
});

test('TM-N4: WebView не навигирует на не-http(s)-схемы (javascript:/file:/data:)', () => {
  // Перехват навигации переопределён для обеих сигнатур WebViewClient.
  assert.match(mainActivity, /extends\s+BridgeWebViewClient/, 'клиент WebView не усилен');
  assert.match(mainActivity, /boolean\s+shouldOverrideUrlLoading\s*\(\s*WebView\s+\w+\s*,\s*WebResourceRequest\s+\w+\s*\)/, 'нет перехвата (WebResourceRequest)');
  assert.match(mainActivity, /boolean\s+shouldOverrideUrlLoading\s*\(\s*WebView\s+\w+\s*,\s*String\s+\w+\s*\)/, 'нет перехвата (String, legacy)');

  // Не-http(s) схемы блокируются: метод возвращает true, WebView не грузит их.
  const body = secureNavigationBody(mainActivity);
  assert.match(body, /ALLOWED_SCHEMES\.contains\s*\(/, 'решение не опирается на allow-list');
  assert.match(body, /return\s+true\s*;/, 'нет ветки блокировки не-разрешённых схем');
});

// --- TM-N4 / КП-012: внешние переходы — вне WebView -------------------------

test('КП-012: внешние http(s)-переходы открываются вне WebView (Bridge.launchIntent)', () => {
  assert.match(mainActivity, /setWebViewClient\s*\(/, 'усиленный WebViewClient не установлен');
  assert.match(mainActivity, /bridge\.launchIntent\s*\(/, 'внешний переход не делегирован Capacitor (вне WebView)');
});

// --- TM-N3: реквизиты не логируются -----------------------------------------

test('TM-N3: реквизиты не пишутся в логи и сообщения об ошибках', () => {
  assert.doesNotMatch(mainActivity, /\bLog\s*\./, 'в оболочке есть вызовы Log.* (риск утечки реквизитов)');
  assert.doesNotMatch(mainActivity, /System\s*\.\s*(out|err)\s*\./, 'в оболочке есть вывод в System.out/err');
  assert.doesNotMatch(mainActivity, /printStackTrace\s*\(/, 'трассировка стека может раскрыть URL/реквизиты');
  assert.doesNotMatch(mainActivity, /Toast\.makeText/, 'сообщение об ошибке может содержать реквизиты');
});
