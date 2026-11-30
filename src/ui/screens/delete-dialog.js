/**
 * D1 «Удалить счёт?» — модальный диалог подтверждения удаления — ЗД-007.
 *
 * Нативный `<dialog class="b4-modal">` (ДС B⁴e Старт): фокус-ловушка и закрытие
 * по Escape — из браузера; клик вне диалога и кнопки «Отмена»/«Закрыть» —
 * обработчики ниже. Диалог только подтверждает намерение: само удаление
 * выполняет вызвавшая сторона через переданный `onConfirm`. [РШ-010]
 *
 * Тексты — UI-спецификация §5 (T-46..T-49): заголовок, пояснение о необратимости,
 * «Отмена» и «Удалить».
 */

/** Экранирование пользовательского текста (наименование счёта) в разметке. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/**
 * Открывает модальный диалог удаления и добавляет его в `document.body`.
 *
 * @param {object} options
 * @param {string} options.title — наименование удаляемого счёта (подставляется в пояснение).
 * @param {() => Promise<void>} options.onConfirm — действие подтверждения (удаление + переход).
 * @returns {HTMLDialogElement} созданный диалог.
 */
export function openDeleteDialog({ title, onConfirm }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal';
  dialog.setAttribute('aria-labelledby', 'mm-del-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-del-title">Удалить счёт?</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p>Счёт «${escapeHtml(title)}» будет удалён с устройства. Это действие нельзя отменить, и счёт больше не появится в следующих месяцах.</p>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
      <button class="b4-btn b4-btn--danger" type="button" data-confirm-delete>
        <svg class="b4-icon"><use href="#i-trash"/></svg> Удалить
      </button>
    </div>`;
  document.body.appendChild(dialog);

  const close = () => dialog.close();
  // Клик вне диалога (по подложке) закрывает его без изменений.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  // Удаление из DOM после закрытия (Escape, «Отмена», клик вне, подтверждение).
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }

  const confirmButton = dialog.querySelector('[data-confirm-delete]');
  confirmButton.addEventListener('click', async () => {
    confirmButton.classList.add('is-loading');
    confirmButton.disabled = true;
    try {
      await onConfirm();
      dialog.close();
    } catch {
      confirmButton.classList.remove('is-loading');
      confirmButton.disabled = false;
      if (typeof window !== 'undefined' && typeof window.b4Toast === 'function') {
        window.b4Toast('error', 'Не удалось удалить', 'Повторите попытку.');
      }
    }
  });

  dialog.showModal();
  return dialog;
}
