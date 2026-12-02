/**
 * D3 «Новая категория» — модальный диалог создания категории счёта — ЗД-009.
 *
 * Нативный `<dialog class="b4-modal">` (ДС B⁴e Старт): фокус-ловушка и закрытие
 * по Escape — из браузера; клик вне диалога и кнопки «Отмена»/«Закрыть» —
 * обработчики ниже. Создание категории выполняет вызвавшая сторона через
 * переданный `create` (контракт `CategoryService.create`, ЗД-004); диалог только
 * собирает имя и показывает ошибку поля. При успехе вызывается `onCreated`.
 *
 * Тексты — UI-спецификация ИН-004 §3 (D3), §5: заголовок «Новая категория»,
 * «Название категории», подсказка, «Отмена»/«Создать»; сообщение об ошибке
 * приходит из `Validation` (`validateCategoryName`).
 */

/** Экранирование пользовательского текста (название категории) в разметке. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Тост через ДС, если он подключён (ds.js определяет `window.b4Toast`). */
function toast(type, title, text) {
  if (typeof window !== 'undefined' && typeof window.b4Toast === 'function') {
    window.b4Toast(type, title, text);
  }
}

/**
 * Открывает модальный диалог создания категории и добавляет его в `document.body`.
 *
 * @param {object} options
 * @param {(name: string) => Promise<{ok: true, value: object} | {ok: false, errors: {field: string, message: string}[]}>} options.create
 *   создание категории (обычно `ctx.category.create`).
 * @param {(category: object) => void} options.onCreated — вызывается с созданной категорией.
 * @returns {HTMLDialogElement} созданный диалог.
 */
export function openCategoryDialog({ create, onCreated }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal';
  dialog.setAttribute('aria-labelledby', 'mm-cat-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-cat-title">Новая категория</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <div class="b4-field">
        <label class="b4-label" for="mm-cat-name">Название категории <span class="req">*</span></label>
        <input class="b4-input" id="mm-cat-name" name="category_name" type="text" maxlength="40"
               placeholder="Например, Дом" required>
        <span class="b4-hint"><svg class="b4-icon"><use href="#i-info"/></svg> Категория появится в списке, и её можно будет назначить любому счёту.</span>
        <span class="mm-field-error" data-error hidden role="alert"></span>
      </div>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
      <button class="b4-btn b4-btn--primary" type="button" data-category-ok>
        <svg class="b4-icon"><use href="#i-check"/></svg> Создать
      </button>
    </div>`;
  document.body.appendChild(dialog);

  const input = dialog.querySelector('#mm-cat-name');
  const field = input.closest('.b4-field');
  const errorMessage = field.querySelector('[data-error]');
  const createButton = dialog.querySelector('[data-category-ok]');

  const close = () => dialog.close();
  const clearError = () => {
    field.classList.remove('is-error');
    errorMessage.hidden = true;
    errorMessage.textContent = '';
    input.removeAttribute('aria-invalid');
  };
  const showError = (message) => {
    field.classList.add('is-error');
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  };

  // Клик вне диалога (по подложке) закрывает его без изменений.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  // Удаление из DOM после закрытия (Escape, «Отмена», клик вне, успех).
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }
  input.addEventListener('input', clearError);

  createButton.addEventListener('click', async () => {
    clearError();
    createButton.classList.add('is-loading');
    createButton.disabled = true;

    let result;
    try {
      result = await create(input.value);
    } catch {
      createButton.classList.remove('is-loading');
      createButton.disabled = false;
      showError('Не удалось создать категорию. Повторите попытку.');
      return;
    }

    if (!result || !result.ok) {
      createButton.classList.remove('is-loading');
      createButton.disabled = false;
      const first = result && result.errors && result.errors[0];
      showError(first ? first.message : 'Укажите название категории');
      return;
    }

    const name = result.value && result.value.name ? result.value.name : input.value.trim();
    if (typeof onCreated === 'function') onCreated(result.value);
    toast('success', 'Категория создана', `Категория «${escapeHtml(name)}» добавлена в список.`);
    dialog.close();
  });

  dialog.showModal();
  input.focus();
  return dialog;
}
