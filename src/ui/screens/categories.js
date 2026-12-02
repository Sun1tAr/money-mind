/**
 * Экран S5 «Категории» и диалоги D4/D5 — ЗД-026 (ИН-006).
 *
 * Источник: docs/ui/ИН-006/UI-спецификация.md §3 (S5/D4/D5), §5 (тексты, компоненты),
 *           §6 (доступность); docs/tree.yaml ЗД-026, РШ-009…РШ-011, КП-024…КП-026;
 *           прототип docs/ui/ИН-006/prototype/.
 *
 * Экран собирает разметку на токенах и компонентах дизайн-системы B⁴e Старт
 * (`b4-modal`, `b4-btn`, `b4-field`, `b4-alert`, `mm-empty`) и новом компоненте
 * `mm-cat-row` (обоснование — UI-спецификация §5). Список категорий приходит из
 * `CategoryService.listWithCounts()` (ЗД-024); переименование и удаление выполняет
 * сервис (`rename`, `remove`) — экран только собирает ввод, показывает ошибку поля
 * и последствия, а после успеха обновляет список и показывает тост. Правило
 * подтверждения удаления (КП-026) обеспечивает сервис: экран передаёт `confirmed=true`
 * только после нажатия «Удалить» в D5.
 *
 * Интеграция в `app.js` (маршрут, кнопка «Категории», подключение CSS) — ЗД-029.
 *
 * @param {HTMLElement} root — точка монтирования.
 * @param {object} ctx — контекст экрана: `category` (`CategoryService`), `navigate`.
 */

import { openCategoryDialog } from './category-dialog.js';

/** Экранирование пользовательского текста (имя категории) в разметке. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Тост через дизайн-систему, если он подключён (`ds.js` → `window.b4Toast`). */
function toast(type, title, text) {
  if (typeof window !== 'undefined' && typeof window.b4Toast === 'function') {
    window.b4Toast(type, title, text);
  }
}

/**
 * Русская форма «N счёт / N счёта / N счетов» для строки категории.
 * [UI-спецификация §5: «N счёт / N счёта / N счетов»]
 */
export function pluralAccounts(value) {
  const count = Number.isFinite(value) ? Math.trunc(value) : 0;
  const n10 = count % 10;
  const n100 = count % 100;
  if (n10 === 1 && n100 !== 11) return `${count} счёт`;
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return `${count} счёта`;
  return `${count} счетов`;
}

/** Разметка строки категории: имя, число счетов, действия «переименовать»/«удалить». */
function rowHtml(category) {
  const name = escapeHtml(category.name);
  const count = Number.isFinite(category.accountCount) ? category.accountCount : 0;
  return `
    <li class="mm-cat-row" data-cat="${escapeHtml(category.id)}" data-count="${count}">
      <span class="mm-cat-row__main">
        <span class="mm-cat-row__name" data-cat-name>${name}</span>
        <span class="mm-cat-row__count" data-cat-count>${pluralAccounts(count)}</span>
      </span>
      <span class="mm-cat-row__actions">
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-cat-rename
                aria-label="Переименовать категорию «${name}»">
          <svg class="b4-icon"><use href="#i-edit"/></svg>
        </button>
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-cat-delete
                aria-label="Удалить категорию «${name}»">
          <svg class="b4-icon"><use href="#i-trash"/></svg>
        </button>
      </span>
    </li>`;
}

/**
 * Диалог D4 «Переименовать категорию»: предзаполняет текущее имя, при пустом или
 * дублирующем имени показывает ошибку поля (фокус, `aria-invalid`), при успехе
 * вызывает `onRenamed(имя)`. [UI-спецификация §3 D4, §5; ТР-023; КП-024]
 */
function openRenameDialog(service, category, onRenamed) {
  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal';
  dialog.setAttribute('aria-labelledby', 'mm-rename-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-rename-title">Переименовать категорию</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <div class="b4-field">
        <label class="b4-label" for="mm-rename-name">Название категории <span class="req">*</span></label>
        <input class="b4-input" id="mm-rename-name" name="rename_name" type="text" maxlength="40" required>
        <span class="b4-hint">Новое имя увидят все счета этой категории.</span>
        <span class="mm-field-error" data-error hidden role="alert"></span>
      </div>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
      <button class="b4-btn b4-btn--primary" type="button" data-rename-ok>
        <svg class="b4-icon"><use href="#i-check"/></svg> Сохранить
      </button>
    </div>`;
  document.body.appendChild(dialog);

  const input = dialog.querySelector('#mm-rename-name');
  const field = input.closest('.b4-field');
  const errorMessage = field.querySelector('[data-error]');
  const saveButton = dialog.querySelector('[data-rename-ok]');
  input.value = category.name;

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

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }
  input.addEventListener('input', clearError);

  saveButton.addEventListener('click', async () => {
    clearError();
    saveButton.classList.add('is-loading');
    saveButton.disabled = true;

    let result;
    try {
      result = await service.rename(category.id, input.value);
    } catch {
      saveButton.classList.remove('is-loading');
      saveButton.disabled = false;
      showError('Не удалось переименовать категорию. Повторите попытку.');
      return;
    }

    if (!result || !result.ok) {
      saveButton.classList.remove('is-loading');
      saveButton.disabled = false;
      const first = result && result.errors && result.errors[0];
      showError(first ? first.message : 'Укажите название категории');
      return;
    }

    const name = result.value && result.value.name ? result.value.name : input.value.trim();
    if (typeof onRenamed === 'function') onRenamed(name);
    toast('success', 'Категория переименована', 'Новое имя отображается у категории и связанных счетов.');
    dialog.close();
  });

  dialog.showModal();
  input.focus();
  return dialog;
}

/**
 * Диалог D5 «Удалить категорию?»: при связанных счетах предупреждает, что счета
 * останутся «Без категории» и не удаляются; без счетов сообщает о необратимости.
 * Само удаление выполняет `onConfirm` (вызов `CategoryService.remove(id, true)`)
 * только после нажатия «Удалить». [UI-спецификация §3 D5, §5; ТР-024, ТР-025; КП-025, КП-026]
 */
function openDeleteDialog(category, onConfirm) {
  const count = Number.isFinite(category.accountCount) ? category.accountCount : 0;
  const text = count > 0
    ? `Категория «${category.name}» будет удалена. Связанные счета (${pluralAccounts(count)}) `
      + 'останутся «Без категории»; счета не удаляются.'
    : `Категория «${category.name}» будет удалена. Это действие нельзя отменить.`;

  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal';
  dialog.setAttribute('aria-labelledby', 'mm-delcat-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-delcat-title">Удалить категорию?</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p data-delcat-text>${escapeHtml(text)}</p>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
      <button class="b4-btn b4-btn--danger" type="button" data-delcat-ok>
        <svg class="b4-icon"><use href="#i-trash"/></svg> Удалить
      </button>
    </div>`;
  document.body.appendChild(dialog);

  const close = () => dialog.close();
  const confirmButton = dialog.querySelector('[data-delcat-ok]');

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }

  confirmButton.addEventListener('click', async () => {
    confirmButton.classList.add('is-loading');
    confirmButton.disabled = true;
    try {
      await onConfirm();
      dialog.close();
    } catch {
      confirmButton.classList.remove('is-loading');
      confirmButton.disabled = false;
      toast('error', 'Не удалось удалить категорию', 'Повторите попытку.');
    }
  });

  dialog.showModal();
  return dialog;
}

/**
 * Монтирует экран S5 «Категории» в `root`.
 *
 * @param {HTMLElement} root — точка монтирования.
 * @param {object} ctx — контекст: `category` (`CategoryService`), `navigate`.
 * @returns {void}
 */
export function mountCategories(root, ctx = {}) {
  const service = ctx.category || ctx.categories;
  const navigate = (name) => {
    if (typeof ctx.navigate === 'function') {
      ctx.navigate(name);
    } else if (typeof window !== 'undefined' && window.mmApp) {
      window.mmApp.navigate(name);
    }
  };

  root.innerHTML = `
    <section class="view" id="view-categories" aria-label="Категории">
      <header class="app-bar">
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-back aria-label="Назад">
          <svg class="b4-icon"><use href="#i-arrow-left"/></svg>
        </button>
        <span class="app-bar__title">Категории</span>
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-add aria-label="Добавить категорию">
          <svg class="b4-icon"><use href="#i-plus"/></svg>
        </button>
      </header>
      <div class="app-content">
        <p class="b4-small b4-muted">Категории счетов. Одна категория на счёт. Здесь их можно переименовать и удалить.</p>

        <p class="b4-small b4-muted" data-state="loading" role="status">Загрузка категорий…</p>

        <ul class="mm-cat-list" data-cat-list hidden></ul>

        <div class="mm-empty" data-cat-empty hidden>
          <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-grid"/></svg></span>
          <p class="mm-empty__title">Категорий пока нет</p>
          <p class="mm-empty__text">Создайте категорию, чтобы группировать счета и фильтровать их на главном экране.</p>
          <button class="b4-btn b4-btn--primary" type="button" data-add>
            <svg class="b4-icon"><use href="#i-plus"/></svg> Добавить категорию
          </button>
        </div>

        <div data-state="error" hidden>
          <div class="b4-alert b4-alert--error" role="alert">
            <svg class="b4-icon"><use href="#i-alert"/></svg>
            <div class="b4-alert__body">
              <div class="b4-alert__title">Не удалось загрузить категории</div>
              <div class="b4-alert__text">Данные хранятся на устройстве. Проверьте свободное место и повторите попытку.</div>
            </div>
          </div>
          <div class="mm-cat-error-actions">
            <button class="b4-btn b4-btn--secondary" type="button" data-retry>
              <svg class="b4-icon"><use href="#i-loader"/></svg> Повторить
            </button>
          </div>
        </div>
      </div>
    </section>`;

  const list = root.querySelector('[data-cat-list]');
  const empty = root.querySelector('[data-cat-empty]');
  const loading = root.querySelector('[data-state="loading"]');
  const error = root.querySelector('[data-state="error"]');

  /** @type {Array<{id: string, name: string, accountCount: number}>} */
  let items = [];

  function setState(state) {
    loading.hidden = state !== 'loading';
    error.hidden = state !== 'error';
    list.hidden = state !== 'list';
    empty.hidden = state !== 'empty';
  }

  function renderRows() {
    list.innerHTML = items.map(rowHtml).join('');
    setState(items.length === 0 ? 'empty' : 'list');
  }

  async function load() {
    if (!service || typeof service.listWithCounts !== 'function') {
      setState('error');
      return;
    }
    setState('loading');
    try {
      items = (await service.listWithCounts()) || [];
    } catch {
      setState('error');
      return;
    }
    renderRows();
  }

  function findCategory(id) {
    return items.find((category) => category.id === id);
  }

  list.addEventListener('click', (event) => {
    const row = event.target.closest('.mm-cat-row');
    if (!row) return;
    const category = findCategory(row.dataset.cat);
    if (!category) return;

    if (event.target.closest('[data-cat-rename]')) {
      openRenameDialog(service, category, (name) => {
        category.name = name;
        renderRows();
      });
      return;
    }

    if (event.target.closest('[data-cat-delete]')) {
      const count = Number.isFinite(category.accountCount) ? category.accountCount : 0;
      const name = category.name;
      openDeleteDialog(category, async () => {
        const result = await service.remove(category.id, true);
        if (!result || !result.ok) throw new Error('Не удалось удалить категорию');
        items = items.filter((item) => item.id !== category.id);
        renderRows();
        if (count > 0) {
          toast('warning', 'Категория удалена', `Счета (${pluralAccounts(count)}) переведены в «Без категории». Счета не удалены.`);
        } else {
          toast('warning', 'Категория удалена', `Категория «${name}» удалена.`);
        }
      });
    }
  });

  root.querySelector('[data-back]').addEventListener('click', () => navigate('home'));
  root.querySelector('[data-retry]').addEventListener('click', () => load());
  for (const button of root.querySelectorAll('[data-add]')) {
    button.addEventListener('click', () => {
      if (!service || typeof service.create !== 'function') return;
      openCategoryDialog({
        create: (name) => service.create(name),
        onCreated: () => load(),
      });
    });
  }

  load();
}
