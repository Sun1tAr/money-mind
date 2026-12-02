/**
 * Лист ОС CHOOSE — системный выбор приложения банка (режим «Банк») — ЗД-028 (ИН-006).
 *
 * Источник: docs/ui/ИН-006/UI-спецификация.md §3 (CHOOSE), §5 (тексты, компоненты),
 *           §6 (доступность); docs/tree.yaml ЗД-028, РШ-004/РШ-008, ТР-018/ТР-022,
 *           КП-019, КП-023; docs/arch/ИН-006/architecture.md §6.1, §6.3, §6.6;
 *           docs/arch/ИН-006/contracts.md §3, §6; customer/decisions/ИН-006-Q-answers.md
 *           (Q002 — системный выбор); прототип docs/ui/ИН-006/prototype/ (лист
 *           `dlg-bank-chooser`).
 *
 * Лист собирается на компонентах дизайн-системы B⁴e Старт (`b4-modal`, `b4-btn`,
 * `mm-empty`) и новом компоненте `mm-sheet` (обоснование — UI-спецификация §5:
 * в ДС нет системного листа выбора). Лист представляет **системный выбор**
 * приложений банка (РШ-004, РШ-008): собственного справочника банков нет (КП-023),
 * список приложений банка формирует система (тот же PackageManager-запрос, что и
 * для листа PICK; см. ADR-002) и передаётся в `listBanks`. Пустой ответ системы
 * показывает состояние «Нет приложений банков, доступных системе» с кнопкой
 * «Повторить», повторяющей запрос (Q002).
 *
 * Доступность (§6): `role="dialog"` (нативный `<dialog>`), `aria-modal`, заголовок
 * связан через `aria-labelledby`; строки — кнопки с `aria-label`; закрытие по Esc —
 * из нативного `<dialog>`; фокус возвращается на кнопку-источник силами `home.js`
 * (после `close`). Своих цветов и шрифтов вне токенов ДС нет.
 *
 * @param {object} options
 * @param {() => Promise<Array<{id: string, label: string, icon?: string}>>} options.listBanks
 *   источник системного списка приложений банка (в композиции — перечисление
 *   приложений, доступных системе).
 * @param {(bank: {id: string, label: string}) => void} [options.onSelect]
 *   вызывается при выборе приложения банка (внешний переход инициирует ОС через
 *   `PaymentOpener.open('bank', value)`, см. `home.js`).
 * @returns {HTMLDialogElement} созданный диалог листа.
 */

/** Экранирование пользовательского текста (имя приложения, идентификатор) в разметке. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Разметка строки приложения банка: иконка + имя. [ТР-018, ТР-022, КП-019, КП-023] */
function itemHtml(bank) {
  const id = String(bank.id);
  const label = String(bank.label);
  const icon = bank.icon
    ? `<span class="mm-applist__icon mm-applist__icon--bank"><img src="${escapeHtml(bank.icon)}" alt=""></span>`
    : '<span class="mm-applist__icon mm-applist__icon--bank"><svg class="b4-icon"><use href="#i-wallet"/></svg></span>';
  return `
      <li>
        <button class="mm-applist__item" type="button" data-bank-pick="${escapeHtml(id)}"
                aria-label="Выбрать приложение банка «${escapeHtml(label)}»">
          ${icon}
          <span class="mm-applist__name">${escapeHtml(label)}</span>
        </button>
      </li>`;
}

/**
 * Открывает лист CHOOSE и добавляет его в `document.body`.
 * @param {object} options — см. описание модуля.
 * @returns {HTMLDialogElement}
 */
export function openChooseSheet({ listBanks, onSelect } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal mm-sheet';
  dialog.setAttribute('aria-labelledby', 'mm-choose-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-choose-title">Выберите приложение банка</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p class="b4-small b4-muted">Системный выбор приложений, установленных на устройстве. Список формирует система, собственного справочника банков нет.</p>
      <ul class="mm-applist" data-bank-list hidden></ul>
      <div class="mm-empty" data-bank-empty hidden>
        <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-wallet"/></svg></span>
        <p class="mm-empty__title">Нет приложений банков, доступных системе</p>
        <p class="mm-empty__text">Установите приложение банка или повторите попытку.</p>
        <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-bank-retry>
          <svg class="b4-icon"><use href="#i-loader"/></svg> Повторить
        </button>
      </div>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
    </div>`;
  document.body.appendChild(dialog);

  const list = dialog.querySelector('[data-bank-list]');
  const empty = dialog.querySelector('[data-bank-empty]');

  const close = () => dialog.close();
  // Клик по подложке и кнопки «Отмена»/«Закрыть» закрывают лист без изменений.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }

  /** Запрашивает системный список приложений банка; пустой/недоступный ответ — пустое состояние (Q002). */
  async function load() {
    list.hidden = true;
    empty.hidden = true;
    let banks = null;
    try {
      banks = await (typeof listBanks === 'function' ? listBanks() : Promise.resolve([]));
    } catch {
      banks = null;
    }
    if (!Array.isArray(banks) || banks.length === 0) {
      list.innerHTML = '';
      empty.hidden = false;
      return;
    }
    list.innerHTML = banks.map((bank) => itemHtml(bank)).join('');
    list.hidden = false;
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-bank-pick]');
    if (!button) return;
    const id = button.dataset.bankPick;
    const nameEl = button.querySelector('.mm-applist__name');
    const label = nameEl ? nameEl.textContent : id;
    if (typeof onSelect === 'function') onSelect({ id, label });
    close();
  });

  dialog.querySelector('[data-bank-retry]').addEventListener('click', () => load());

  dialog.showModal();
  load();
  return dialog;
}
