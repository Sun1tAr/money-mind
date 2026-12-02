/**
 * Лист ОС PICK — выбор приложения в режиме «Приложение» — ЗД-027 (ИН-006).
 *
 * Источник: docs/ui/ИН-006/UI-спецификация.md §3 (PICK), §5 (тексты, компоненты),
 *           §6 (доступность); docs/tree.yaml ЗД-027, РШ-005, ТР-019, КП-020;
 *           customer/decisions/ИН-006-Q-answers.md (Q001 — доступные системе приложения);
 *           прототип docs/ui/ИН-006/prototype/ (лист `dlg-app-picker`).
 *
 * Лист собирается на компонентах дизайн-системы B⁴e Старт (`b4-modal`, `b4-btn`,
 * `mm-empty`) и новом компоненте `mm-sheet` (обоснование — UI-спецификация §5:
 * в ДС нет системного листа выбора приложения). Список приложений (иконка + имя)
 * приходит из `PaymentOpener.listInstalledApps()` (ЗД-022) — собственного справочника
 * приложений нет (ТР-019, Q001). Пустой ответ системы показывает состояние
 * «Система не вернула список приложений» с кнопкой «Повторить», повторяющей запрос.
 *
 * Доступность (§6): `role="dialog"` (нативный `<dialog>`), `aria-modal`, заголовок
 * связан через `aria-labelledby`; строки — кнопки с `aria-label`; выбранное приложение
 * отмечено текстовой отметкой (галочка), а не только цветом; закрытие по Esc — из
 * нативного `<dialog>`. Своих цветов и шрифтов вне токенов ДС нет.
 *
 * @param {object} options
 * @param {() => Promise<Array<{id: string, label: string, icon?: string}>>} options.listApps
 *   источник списка (обычно `ctx.paymentOpener.listInstalledApps`).
 * @param {string} [options.selectedId] — идентификатор текущего выбора (отметка в списке).
 * @param {(app: {id: string, label: string}) => void} [options.onSelect] — вызывается при выборе.
 * @returns {HTMLDialogElement} созданный диалог листа.
 */

/** Экранирование пользовательского текста (имя приложения, идентификатор) в разметке. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Разметка строки приложения: иконка + имя + отметка выбранного. [ТР-019, КП-020] */
function itemHtml(app, selectedId) {
  const id = String(app.id);
  const label = String(app.label);
  const selected = selectedId != null && selectedId !== '' && id === selectedId;
  const icon = app.icon
    ? `<span class="mm-applist__icon"><img src="${escapeHtml(app.icon)}" alt=""></span>`
    : '<span class="mm-applist__icon"><svg class="b4-icon"><use href="#i-grid"/></svg></span>';
  return `
      <li>
        <button class="mm-applist__item${selected ? ' is-selected' : ''}" type="button"
                data-app-pick="${escapeHtml(id)}"
                aria-label="Выбрать приложение «${escapeHtml(label)}»"${selected ? ' aria-current="true"' : ''}>
          ${icon}
          <span class="mm-applist__name">${escapeHtml(label)}</span>
          <span class="mm-applist__check" data-app-check${selected ? '' : ' hidden'}>
            <svg class="b4-icon"><use href="#i-check"/></svg>
          </span>
        </button>
      </li>`;
}

/**
 * Открывает лист PICK и добавляет его в `document.body`.
 * @param {object} options — см. описание модуля.
 * @returns {HTMLDialogElement}
 */
export function openPickSheet({ listApps, selectedId = '', onSelect } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal mm-sheet';
  dialog.setAttribute('aria-labelledby', 'mm-pick-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-pick-title">Выберите приложение</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p class="b4-small b4-muted">Приложения, доступные системе устройства. Список формирует система, собственного справочника нет.</p>
      <ul class="mm-applist" data-app-list hidden></ul>
      <div class="mm-empty" data-app-empty hidden>
        <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-grid"/></svg></span>
        <p class="mm-empty__title">Система не вернула список приложений</p>
        <p class="mm-empty__text">Разрешите доступ к списку приложений и повторите.</p>
        <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-app-retry>
          <svg class="b4-icon"><use href="#i-loader"/></svg> Повторить
        </button>
      </div>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
    </div>`;
  document.body.appendChild(dialog);

  const list = dialog.querySelector('[data-app-list]');
  const empty = dialog.querySelector('[data-app-empty]');

  const close = () => dialog.close();
  // Клик по подложке и кнопки «Отмена»/«Закрыть» закрывают лист без изменений.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }

  /** Запрашивает список у системы; пустой/недоступный ответ — пустое состояние (Q001). */
  async function load() {
    list.hidden = true;
    empty.hidden = true;
    let apps = null;
    try {
      apps = await (typeof listApps === 'function' ? listApps() : Promise.resolve([]));
    } catch {
      apps = null;
    }
    if (!Array.isArray(apps) || apps.length === 0) {
      list.innerHTML = '';
      empty.hidden = false;
      return;
    }
    list.innerHTML = apps.map((app) => itemHtml(app, selectedId)).join('');
    list.hidden = false;
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-app-pick]');
    if (!button) return;
    const id = button.dataset.appPick;
    const nameEl = button.querySelector('.mm-applist__name');
    const label = nameEl ? nameEl.textContent : id;
    if (typeof onSelect === 'function') onSelect({ id, label });
    close();
  });

  dialog.querySelector('[data-app-retry]').addEventListener('click', () => load());

  dialog.showModal();
  load();
  return dialog;
}
