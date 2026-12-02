/**
 * Диалог D2 «Подтвердить счёт?» с полем фактической суммы — ЗД-008 (ИН-004).
 *
 * Источник: docs/ui/ИН-004/UI-спецификация.md §3 (D2), §5 (тексты), §6 (доступность);
 * docs/initiatives/ИН-004/ТЗ.md §4.1 (НК-002); РШ-001; прототип
 * docs/ui/ИН-004/prototype/ (dlg-confirm).
 *
 * Разметка — компонент `b4-modal` дизайн-системы B⁴e Старт; цвета и шрифты — только
 * токены ДС. Модуль не знает о сервисах: он возвращает введённую фактическую сумму
 * в копейках, а запись подтверждения выполняет экран S1 через `ConfirmationService`
 * (единственный путь записи CONFIRMATION, F4).
 */

/** Текст ошибки поля суммы. [UI §5 «D2 ошибка»] */
const AMOUNT_ERROR = 'Укажите сумму в рублях';

/** Подсказка поля суммы. [UI §5 «D2 поле»] */
const AMOUNT_HINT = 'Поле предзаполнено плановой суммой счёта. При необходимости укажите фактическую сумму.';

/** Копейки → значение поля ввода (рубли; без копеек — целое). */
function minorToInput(amountMinor) {
  const value = Number(amountMinor) / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/**
 * Создаёт переиспользуемый диалог подтверждения.
 *
 * @returns {{ open(opts: { title: string, amountMinor: number }): Promise<number|null> }}
 *   `open` показывает диалог и возвращает фактическую сумму в копейках (целое `≥ 0`)
 *   при нажатии «Подтвердить» либо `null`, если пользователь отменил ввод.
 */
export function createConfirmDialog() {
  let dialog = null;
  let field = null;
  let input = null;
  let hint = null;
  /** @type {((value: number|null) => void) | null} */
  let settle = null;

  /** Ленивая сборка разметки диалога (один раз на экран). */
  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'b4-modal mm-confirm-dialog';
    dialog.setAttribute('aria-labelledby', 'mm-confirm-title');
    dialog.innerHTML = `
      <div class="b4-modal__head">
        <h2 class="b4-modal__title" id="mm-confirm-title">Подтвердить счёт?</h2>
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
          <svg class="b4-icon"><use href="#i-close"/></svg>
        </button>
      </div>
      <div class="b4-modal__body">
        <p data-confirm-card></p>
        <div class="b4-field" data-confirm-field>
          <label class="b4-label" for="mm-confirm-amount">Фактическая сумма, ₽ <span class="req">*</span></label>
          <input class="b4-input" id="mm-confirm-amount" name="confirm_amount" type="number"
                 min="0" step="0.01" inputmode="decimal" required aria-invalid="false"
                 data-confirm-amount data-err-msg="${AMOUNT_ERROR}">
          <span class="b4-hint" data-confirm-hint>${AMOUNT_HINT}</span>
        </div>
      </div>
      <div class="b4-modal__foot">
        <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
        <button class="b4-btn b4-btn--primary" type="button" data-confirm-ok>
          <svg class="b4-icon"><use href="#i-check"/></svg> Подтвердить
        </button>
      </div>`;
    document.body.appendChild(dialog);

    field = dialog.querySelector('[data-confirm-field]');
    input = dialog.querySelector('[data-confirm-amount]');
    hint = dialog.querySelector('[data-confirm-hint]');

    // Отмена (крестик и кнопка) — закрыть без изменения счёта. [UI §3 D2 «Отмена»]
    dialog.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) {
        event.preventDefault();
        finish(null);
        return;
      }
      if (event.target.closest('[data-confirm-ok]')) {
        event.preventDefault();
        const amountMinor = readAmountMinor();
        if (amountMinor === null) {
          showError(true);
          return;
        }
        finish(amountMinor);
      }
    });

    // Повторная проверка поля после исправления: ошибка снимается, значение сохраняется.
    input.addEventListener('input', () => {
      if (field.classList.contains('is-error')) showError(false);
    });

    // Esc и системное закрытие — как «Отмена».
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(null);
    });
    dialog.addEventListener('close', () => {
      if (settle) finish(null);
    });
  }

  /** Читает введённую сумму в копейках; `null` — пусто, отрицательно или не число. */
  function readAmountMinor() {
    const raw = String(input.value).trim();
    if (!raw) return null;
    const rubles = Number(raw.replace(',', '.'));
    if (!Number.isFinite(rubles) || rubles < 0) return null;
    return Math.round(rubles * 100);
  }

  /** Показывает/снимает ошибку поля: красная рамка, `aria-invalid`, фокус. [UI §6] */
  function showError(bad) {
    field.classList.toggle('is-error', bad);
    input.setAttribute('aria-invalid', String(bad));
    hint.textContent = bad ? AMOUNT_ERROR : AMOUNT_HINT;
    if (bad) input.focus();
  }

  /** Закрывает диалог и возвращает результат ожидающему `open`. */
  function finish(value) {
    const done = settle;
    settle = null;
    if (dialog.open) dialog.close();
    if (done) done(value);
  }

  return {
    open({ title, amountMinor }) {
      if (!dialog) build();
      return new Promise((resolve) => {
        settle = resolve;
        dialog.querySelector('[data-confirm-card]').textContent = `Счёт «${title}»`;
        input.value = minorToInput(amountMinor);
        showError(false);
        dialog.showModal();
        input.focus();
      });
    },
  };
}
