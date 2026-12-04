/**
 * Экран S2 «Окно настроек» — ЗД-009 (ИН-002).
 *
 * Источник: docs/ui/ИН-002/UI-спецификация.md §3 (S2, компоненты), §4 (состояния),
 * §8 (тексты T-20…T-34, T-80); docs/tree.yaml (ЗД-009; РШ-001…РШ-005); ТР-006…ТР-009,
 * ТР-015; КП-006…КП-009, КП-015, КП-019.
 *
 * Самостоятельное модальное окно (`<dialog class="b4-modal mm-settings">`, `showModal`),
 * а не поповер «под» шестерёнкой (РШ-001): открывается шестерёнкой S1, закрывается
 * крестиком/«Отменой»/Esc/кликом по фону. Содержит перенесённый блок «Информация о
 * приложении» и раздел «Уведомления»: одно поле времени `<input type=time>` (по умолчанию
 * 12:00, РШ-004), чек-бокс суммы под временем и над «Исходящими счетами» (по умолчанию
 * выключен, РШ-005), радиогруппы режимов для исходящих и входящих с пояснением значения
 * каждого режима рядом с выбором (РШ-002/РШ-003).
 *
 * Разметка — классы дизайн-системы B⁴e Старт (`b4-*`) и компоненты приложения (`mm-*`);
 * цвета и шрифты — только токены ДС (`src/ui/ds/tokens.css`). Стили окна (`settings.css`)
 * подключаются лениво и идемпотентно при монтировании: `src/ui/index.html` не изменяется
 * (зона ЗД-009 — только файлы окна), поэтому модуль сам гарантирует наличие таблицы стилей.
 *
 * Сохранение — только через `NotificationSettingsService` (`ctx.settings`): `get()` читает
 * текущие настройки, `save()` валидирует время и пишет singleton. Ошибка формата времени
 * (T-34) показывается у поля, окно остаётся открытым; при успехе — тост T-80 и закрытие.
 * Модуль не знает о репозитории и планировщике: зависимости передаёт композиционный корень.
 */

/** Значения режимов и пояснения рядом с выбором. [UI §8, T-28…T-30; КП-009] */
const MODES = [
  { value: 'off', label: 'Отключено', hint: 'Уведомлений нет' },
  { value: 'two_dates', label: 'Две даты', hint: 'В планируемую и крайнюю даты' },
  { value: 'daily', label: 'Каждый день', hint: 'Ежедневно с планируемой по крайнюю включительно' },
];

/** Режим по умолчанию для обоих направлений. [ТР-007, КП-007] */
const DEFAULT_MODE = 'two_dates';

/** Время по умолчанию. [ТР-006, КП-006] */
const DEFAULT_TIME = '12:00';

/** Хвостовая часть названий и подписей. [UI §8, T-20…T-34] */
const TEXT = {
  title: 'Настройки',
  aboutSection: 'Информация о приложении',
  notificationsSection: 'Уведомления',
  timeLabel: 'Время напоминаний',
  outLabel: 'Исходящие счета',
  inLabel: 'Входящие счета',
  amountLabel: 'Показывать сумму в уведомлениях',
  amountHint: 'По умолчанию выключено. На заблокированном экране сумма не показывается никогда.',
  versionUnavailable: 'версия недоступна (web)',
  loadErrorTitle: 'Не удалось загрузить настройки',
  loadErrorText: 'Проверьте свободное место и повторите попытку.',
  saveToastTitle: 'Настройки сохранены',
  actionCancel: 'Отмена',
  actionSave: 'Сохранить',
};

/** Текст полевой ошибки времени T-34 (как в сервисе). [UI §8, T-34] */
const TIME_FORMAT_ERROR = 'Укажите время в формате ЧЧ:ММ';

/** Относительный адрес таблицы стилей окна (относительно `src/ui/index.html`). */
const STYLESHEET_HREF = './styles/settings.css';

/** Экранирование пользовательского/версионного текста перед вставкой в разметку. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Подключает `settings.css` один раз (идемпотентно): index.html этой зоной не правится. */
function ensureStylesheet() {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[href="${STYLESHEET_HREF}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = STYLESHEET_HREF;
  document.head.appendChild(link);
}

/** Разметка группы радиокнопок режима направления. [РШ-002, КП-007; UI §3 S2] */
function radioGroupHtml(name, label, legendId) {
  const options = MODES.map((mode) => `
        <label class="b4-choice">
          <input class="b4-radio" type="radio" name="${name}" value="${mode.value}">
          <span>${escapeHtml(mode.label)}<small>${escapeHtml(mode.hint)}</small></span>
        </label>`).join('');
  return `
      <fieldset class="mm-radio-group" role="radiogroup" aria-labelledby="${legendId}">
        <legend class="b4-label" id="${legendId}">${escapeHtml(label)}</legend>${options}
      </fieldset>`;
}

/** Разметка окна S2 (без значений настроек — они подставляются после загрузки). */
function dialogMarkup() {
  return `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-settings-title">${TEXT.title}</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <div class="mm-settings__status" data-settings-loading role="status">
        <span class="b4-skeleton mm-settings__skeleton"></span>
        <span class="b4-skeleton mm-settings__skeleton"></span>
        <span class="b4-skeleton mm-settings__skeleton"></span>
      </div>
      <div class="mm-settings__load-error" data-settings-load-error hidden>
        <div class="b4-alert b4-alert--error" role="alert">
          <svg class="b4-icon"><use href="#i-s-error"/></svg>
          <div class="b4-alert__body">
            <div class="b4-alert__title">${TEXT.loadErrorTitle}</div>
            <div class="b4-alert__text">${TEXT.loadErrorText}</div>
          </div>
        </div>
        <button class="b4-btn b4-btn--secondary" type="button" data-settings-retry>
          <svg class="b4-icon"><use href="#i-loader"/></svg> Повторить
        </button>
      </div>
      <form class="mm-settings__form" data-settings-form novalidate hidden>
        <section class="mm-settings__about" aria-label="${TEXT.aboutSection}">
          <h3 class="mm-settings__legend">${TEXT.aboutSection}</h3>
          <p class="mm-about__name">Money Mind</p>
          <p class="mm-about__version" data-about-version>${TEXT.versionUnavailable}</p>
        </section>
        <hr class="b4-divider">
        <section class="mm-settings__section" aria-label="${TEXT.notificationsSection}">
          <h3 class="mm-settings__legend">${TEXT.notificationsSection}</h3>
          <div class="b4-field mm-settings__time" data-time-field>
            <label class="b4-label" for="mm-settings-time">${TEXT.timeLabel}</label>
            <input class="b4-input" id="mm-settings-time" name="remindTime" type="time"
                   step="60" value="${DEFAULT_TIME}" data-settings-time
                   aria-invalid="false" autocomplete="off">
            <span class="b4-hint" data-time-hint></span>
          </div>
          <label class="b4-choice mm-settings__amount">
            <input class="b4-check" type="checkbox" name="showAmount" data-settings-amount
                   aria-describedby="mm-settings-amount-hint">
            <span>${TEXT.amountLabel}<small id="mm-settings-amount-hint">${TEXT.amountHint}</small></span>
          </label>${radioGroupHtml('outMode', TEXT.outLabel, 'mm-settings-out')}${radioGroupHtml('inMode', TEXT.inLabel, 'mm-settings-in')}
        </section>
      </form>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>${TEXT.actionCancel}</button>
      <button class="b4-btn b4-btn--primary" type="button" data-save>${TEXT.actionSave}</button>
    </div>`;
}

/** Название и версия сборки (T-22): «Версия {v} (сборка {b})» либо fallback (web). */
function versionHtml(info) {
  if (info && typeof info.version === 'string' && info.version) {
    const build = info.build ? ` (сборка ${escapeHtml(String(info.build))})` : '';
    return `Версия ${escapeHtml(info.version)}${build}`;
  }
  return TEXT.versionUnavailable;
}

/**
 * Монтирует окно настроек S2 и показывает его модально.
 *
 * @param {HTMLElement} root — точка монтирования (очищается, как в роутере).
 * @param {object} ctx — контекст экрана:
 *   `settings` — `NotificationSettingsService` (`get`/`save`);
 *   `aboutBuild()` — `Promise<{ info: {name?, version?, build?}|null }>` (перенос «О приложении»);
 *   `navigate(name)` — переход (закрытие ведёт на S1).
 * @returns {Promise<HTMLDialogElement>} созданный диалог окна.
 */
export async function mountSettings(root, ctx = {}) {
  ensureStylesheet();

  // Повторное открытие: старая копия окна удаляется, чтобы не было двух модальных слоёв.
  const previous = document.querySelector('dialog.mm-settings');
  if (previous) previous.remove();

  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal mm-settings';
  dialog.setAttribute('aria-labelledby', 'mm-settings-title');
  dialog.innerHTML = dialogMarkup();
  document.body.appendChild(dialog);

  const form = dialog.querySelector('[data-settings-form]');
  const loadingBlock = dialog.querySelector('[data-settings-loading]');
  const errorBlock = dialog.querySelector('[data-settings-load-error]');
  const timeField = dialog.querySelector('[data-time-field]');
  const timeInput = dialog.querySelector('[data-settings-time]');
  const timeHint = dialog.querySelector('[data-time-hint]');
  const amountInput = dialog.querySelector('[data-settings-amount]');
  const versionEl = dialog.querySelector('[data-about-version]');
  const saveButton = dialog.querySelector('[data-save]');
  const retryButton = dialog.querySelector('[data-settings-retry]');

  /** @type {{ get(): Promise<object> } | undefined} */
  const service = ctx.settings;
  let closing = false;

  /** Закрывает окно и возвращает на S1 (единожды за жизнь диалога). [РШ-001] */
  function dismiss() {
    if (closing) return;
    closing = true;
    if (dialog.open) dialog.close();
    const navigate = typeof ctx.navigate === 'function'
      ? ctx.navigate
      : (typeof window !== 'undefined' && window.mmApp ? window.mmApp.navigate : null);
    if (typeof navigate === 'function') navigate('home');
  }

  /** Показывает состояние загрузки: скелетон, поля недоступны до чтения. [UI §4 S2] */
  function showLoading() {
    loadingBlock.hidden = false;
    errorBlock.hidden = true;
    form.hidden = true;
    saveButton.disabled = true;
  }

  /** Ошибка загрузки (T-34): сообщение и повтор; подтверждённые значения не подменяются. */
  function showLoadError() {
    loadingBlock.hidden = true;
    errorBlock.hidden = false;
    form.hidden = true;
    saveButton.disabled = true;
  }

  /** Показывает форму с загруженными значениями и делает её доступной. */
  function showForm() {
    loadingBlock.hidden = true;
    errorBlock.hidden = true;
    form.hidden = false;
    saveButton.disabled = false;
  }

  /** Подставляет настройки в поля: время, чек-бокс суммы, режимы направлений. */
  function fill(settings) {
    timeInput.value = typeof settings.remindTime === 'string' && settings.remindTime
      ? settings.remindTime
      : DEFAULT_TIME;
    amountInput.checked = settings.showAmount === true;
    setMode('outMode', settings.outMode);
    setMode('inMode', settings.inMode);
    clearTimeError();
  }

  /** Устанавливает выбранный режим направления; неизвестное значение → режим по умолчанию. */
  function setMode(name, value) {
    const known = MODES.some((mode) => mode.value === value) ? value : DEFAULT_MODE;
    const input = dialog.querySelector(`input[name="${name}"][value="${known}"]`);
    if (input) input.checked = true;
  }

  /** Снимает/показывает полевую ошибку времени T-34. [UI §4 S2] */
  function showTimeError(message) {
    timeField.classList.toggle('is-error', true);
    timeInput.setAttribute('aria-invalid', 'true');
    timeHint.textContent = message || TIME_FORMAT_ERROR;
    timeInput.focus();
  }

  /** Снимает полевую ошибку времени. */
  function clearTimeError() {
    timeField.classList.remove('is-error');
    timeInput.setAttribute('aria-invalid', 'false');
    timeHint.textContent = '';
  }

  /** Читает настройки из полей в доменную модель. */
  function readInput() {
    return {
      remindTime: String(timeInput.value),
      outMode: checkedMode('outMode'),
      inMode: checkedMode('inMode'),
      showAmount: amountInput.checked === true,
    };
  }

  /** Значение выбранного режима направления (по умолчанию — «Две даты»). */
  function checkedMode(name) {
    const checked = dialog.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : DEFAULT_MODE;
  }

  /** Тост сохранения T-80 через дизайн-систему, если она подключена. */
  function toastSaved(remindTime) {
    if (typeof window.b4Toast === 'function') {
      window.b4Toast('success', TEXT.saveToastTitle, `Время напоминаний: ${remindTime}.`);
    }
  }

  /** Читает настройки через сервис; ошибка чтения → состояние «Ошибка загрузки». */
  async function load() {
    showLoading();
    if (!service || typeof service.get !== 'function') {
      showLoadError();
      return;
    }
    try {
      const settings = await service.get();
      fill(settings || {});
      showForm();
    } catch {
      showLoadError();
    }
  }

  /** Читает описание сборки для блока «Информация о приложении» (перенос с S1). */
  async function loadAbout() {
    versionEl.textContent = TEXT.versionUnavailable;
    if (typeof ctx.aboutBuild !== 'function') return;
    try {
      const result = await ctx.aboutBuild();
      versionEl.textContent = versionHtml(result && result.info ? result.info : null);
    } catch {
      versionEl.textContent = TEXT.versionUnavailable;
    }
  }

  /** Сохраняет настройки через сервис: ошибка T-34 у поля либо тост T-80 и закрытие. */
  async function save() {
    if (form.hidden) return;
    clearTimeError();
    const input = readInput();
    if (!service || typeof service.save !== 'function') {
      showTimeError(TIME_FORMAT_ERROR);
      return;
    }
    saveButton.disabled = true;
    let result;
    try {
      result = await service.save(input);
    } catch {
      saveButton.disabled = false;
      showTimeError(TIME_FORMAT_ERROR);
      return;
    }
    saveButton.disabled = false;
    if (!result || result.ok !== true) {
      const fieldError = result && Array.isArray(result.errors)
        ? result.errors.find((error) => error.field === 'remindTime')
        : null;
      showTimeError(fieldError ? fieldError.message : TIME_FORMAT_ERROR);
      return;
    }
    toastSaved((result.settings && result.settings.remindTime) || input.remindTime);
    dismiss();
  }

  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) {
      event.preventDefault();
      dismiss();
      return;
    }
    if (event.target === dialog) dismiss();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener('close', () => dialog.remove());
  saveButton.addEventListener('click', () => { save(); });
  retryButton.addEventListener('click', () => { load(); });
  timeInput.addEventListener('input', () => {
    if (timeField.classList.contains('is-error')) clearTimeError();
  });

  dialog.showModal();
  await Promise.all([load(), loadAbout()]);
  return dialog;
}
