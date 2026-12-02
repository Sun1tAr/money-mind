/**
 * Статические проверки UI формы счёта — ДФ-005 (ИН-006, H7).
 *
 * Дефект ДФ-005 (проверка заказчиком на устройстве): высота поля «Категория» в
 * формах создания/редактирования счёта не соответствует кнопкам, а управление
 * категориями перенесено на отдельный экран S5, поэтому кнопка «Новая» в форме
 * не нужна.
 *
 * Граница проверки. Android SDK/устройство недоступны, поэтому фактическая
 * геометрия селекта на устройстве здесь не измеряется. Проверяются источники,
 * задающие политику:
 *  1) правило высоты в `src/ui/styles/form.css` (перенесено из прототипа,
 *     правка H4a-r2): селект приводится к высоте кнопок тем же токеном
 *     `--control-h-s`, что и `.b4-btn--s`;
 *  2) отсутствие кнопки «Новая» (`data-new-category`) и диалога D3 в форме счёта.
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/form-ui.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FORM_CSS = fileURLToPath(new URL('../../src/ui/styles/form.css', import.meta.url));
const ACCOUNT_FORM = fileURLToPath(new URL('../../src/ui/screens/account-form.js', import.meta.url));

const formCss = readFileSync(FORM_CSS, 'utf8');
const accountForm = readFileSync(ACCOUNT_FORM, 'utf8');

test('ДФ-005: селект «Категория» приведён к высоте кнопок (--control-h-s)', () => {
  assert.match(
    formCss,
    /\.mm-inline\s+\.b4-select\s*>\s*\.b4-input\s*\{[^}]*height:\s*var\(--control-h-s\)/s,
    'нет правила `.mm-inline .b4-select > .b4-input { height: var(--control-h-s) }` (ДФ-005; правка H4a-r2)',
  );
});

test('ДФ-005: в форме счёта нет кнопки «Новая» (управление категориями — на S5)', () => {
  assert.doesNotMatch(
    accountForm,
    /data-new-category/,
    'в форме осталась кнопка «Новая» (data-new-category) — категориями управляют на S5 (ДФ-005)',
  );
  assert.doesNotMatch(
    accountForm,
    /openCategoryDialog/,
    'форма счёта всё ещё открывает диалог D3 «Новая категория» (ДФ-005)',
  );
});
