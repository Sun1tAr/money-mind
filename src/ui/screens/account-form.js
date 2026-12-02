/**
 * Экраны S2 «Создание счёта» и S3 «Редактирование счёта» — ЗД-007, ЗД-009.
 *
 * Единая форма для создания и правки (РШ-007, РШ-009): сегмент типа
 * «входящий/исходящий» и поля — наименование, сумма ₽, категория, способ
 * оплаты, описание, планируемая и крайняя дата (числа месяца 1..31).
 * Сохранение — через `AccountService.create/update` (api/contracts.md §5);
 * ошибки валидации (`Validation`, §3) показываются под полями, введённые
 * значения сохраняются.
 *
 * ИН-004 (ЗД-009):
 * - селект категории (единственный выбор, РШ-008/РШ-009) и кнопка «Новая»,
 *   открывающая диалог D3 «Новая категория» (`category-dialog.js`);
 * - сегментированный переключатель «Способ оплаты» трёх режимов
 *   («Ссылка»/«Приложение»/«Банк», РШ-004/РШ-011/РШ-012) с полем реквизита
 *   под активный режим; выбранный режим сохраняется в `paymentMethod`, реквизит
 *   — в `paymentValue`;
 * - у дохода (`type=in`) блок «Способ оплаты» не рендерится (скрыт) — ТР-012,
 *   ТР-013, КП-013, КП-014;
 * - прежнее поле-гиперссылка «Где оплачивать» удалено — КП-011.
 *
 * ИН-006 (ЗД-027):
 * - в режиме «Приложение» — поле «Приложение» (выбранное приложение или «Не выбрано»)
 *   с кнопкой «Выбрать», открывающей лист PICK (`pick-sheet.js`); список приложений
 *   приходит из `PaymentOpener.listInstalledApps` (системный, Q001); идентификатор
 *   выбранного приложения сохраняется у счёта и предзаполняется при переоткрытии S3
 *   (ТР-019, ТР-020; КП-020, КП-021).
 *
 * Соответствие: КП-005, КП-006, КП-008..КП-011, КП-013, КП-014 (ИН-004),
 * КП-010/КП-012 (ИН-001, создание/правка), КП-008 (подписи дат от типа счёта —
 * «…поступления» для дохода, «…оплаты» для расхода). Тексты — UI-спецификация
 * ИН-004 §3, §5; разметка — классы дизайн-системы B⁴e Старт и компоненты
 * префикса `mm-*`; цвета/шрифты — только токены ДС.
 */
import { openDeleteDialog } from './delete-dialog.js';
import { openCategoryDialog } from './category-dialog.js';
import { openPickSheet } from './pick-sheet.js';

/* =========================================================================
   Вспомогательное
   ========================================================================= */

/** Экранирование пользовательского текста перед вставкой в разметку. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Сумма в копейках → строка рублей для поля ввода (45000 либо 45000.5). */
function formatRubles(amountMinor) {
  const rubles = amountMinor / 100;
  return Number.isInteger(rubles) ? String(rubles) : rubles.toFixed(2);
}

/** Значение поля «Сумма, ₽» → целое в копейках; нечисло/отрицательное → NaN (ошибка валидации). */
function rublesToMinor(raw) {
  const normalised = String(raw ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (normalised === '') return NaN;
  const value = Number(normalised);
  if (!Number.isFinite(value) || value < 0) return NaN;
  return Math.round(value * 100);
}

/**
 * Ввод числа месяца: только цифры (макс. 2 знака), значения > 31 обрезаются до 31.
 * [UI §8, §11 r2: строго 1..31]
 */
function sanitizeDay(raw) {
  const digits = String(raw).replace(/\D/g, '').slice(0, 2);
  if (digits === '') return '';
  return String(Math.min(Number(digits), 31));
}

/**
 * Соответствие имён полей ошибок сервиса (contracts §3) и имён полей формы.
 * Ошибки пары «способ оплаты» (`paymentMethod`/`paymentValue`) показываются в
 * общем блоке `data-field="paymentValue"` — режим задаётся радиогруппой и из UI
 * невалидным быть не может. [РШ-004; КП-009..КП-011]
 */
const FIELD_ALIAS = {
  title: 'title',
  amountMinor: 'amount',
  categoryId: 'categoryId',
  paymentMethod: 'paymentValue',
  paymentValue: 'paymentValue',
  description: 'description',
  planDay: 'planDay',
  dueDay: 'dueDay',
};

/**
 * Подписи полей даты в зависимости от типа счёта. [РШ-008, РШ-016; UI §3 U-05..U-08]
 * Для дохода — «…поступления», для расхода — «…оплаты»; поля `planDay`/`dueDay`
 * и их `id`/`for` не переименовываются — меняется только текст подписи.
 */
const DATE_LABELS = {
  in: {
    plan: 'Планируемая дата поступления (число месяца)',
    due: 'Крайняя дата поступления (число месяца)',
  },
  out: {
    plan: 'Планируемая дата оплаты (число месяца)',
    due: 'Крайняя дата оплаты (число месяца)',
  },
};

/** Подписи дат для типа счёта; неизвестный тип трактуется как расход. */
function dateLabels(type) {
  return type === 'in' ? DATE_LABELS.in : DATE_LABELS.out;
}

/** Тост через ДС, если он подключён (ds.js определяет `window.b4Toast`). */
function toast(type, title, text) {
  if (typeof window !== 'undefined' && typeof window.b4Toast === 'function') {
    window.b4Toast(type, title, text);
  }
}

/* =========================================================================
   Разметка формы
   ========================================================================= */

/**
 * Поле-строка формы: label + input + подсказка + блок ошибки.
 * `value` экранируется здесь; подсказка — доверенный текст UI-спецификации.
 */
function textField({
  name, label, value = '', type = 'text', placeholder = '',
  maxlength, min, max, step, inputmode, dayInput = false, hint = '', req = false, dateLabel = '',
}) {
  const attrs = [`class="b4-input"`, `id="f-${name}"`, `name="${name}"`, `type="${type}"`];
  if (value !== '' && value != null) attrs.push(`value="${escapeHtml(String(value))}"`);
  if (placeholder) attrs.push(`placeholder="${escapeHtml(placeholder)}"`);
  if (maxlength != null) attrs.push(`maxlength="${maxlength}"`);
  if (min != null) attrs.push(`min="${min}"`);
  if (max != null) attrs.push(`max="${max}"`);
  if (step != null) attrs.push(`step="${step}"`);
  if (inputmode) attrs.push(`inputmode="${inputmode}"`);
  if (dayInput) attrs.push('data-day-input');
  if (req) attrs.push('required');

  return `
        <div class="b4-field" data-field="${name}">
          <label class="b4-label" for="f-${name}">${dateLabel ? `<span data-date-label="${dateLabel}">${label}</span>` : label}${req ? ' <span class="req">*</span>' : ''}</label>
          <input ${attrs.join(' ')}>
          ${hint ? `<span class="b4-hint">${hint}</span>` : ''}
          <span class="mm-field-error" data-error hidden role="alert"></span>
        </div>`;
}

/** Верхняя панель формы: назад; в режиме правки — ещё и кнопка удаления. */
function appBarMarkup(isEdit, subtitle) {
  const back = `
        <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-back aria-label="Назад">
          <svg class="b4-icon"><use href="#i-arrow-left"/></svg>
        </button>`;
  if (isEdit) {
    return `
      <header class="app-bar">
        ${back}
        <span class="app-bar__title">Счёт${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ''}</span>
        <button class="b4-btn b4-btn--ghost b4-btn--icon mm-tip-below" type="button" data-delete
                data-tooltip="Удалить счёт" aria-label="Удалить счёт">
          <svg class="b4-icon"><use href="#i-trash"/></svg>
        </button>
      </header>`;
  }
  return `
      <header class="app-bar">
        ${back}
        <span class="app-bar__title">Новый счёт</span>
      </header>`;
}

/** Опции селекта категорий: «Без категории» + категории пользователя. [РШ-009; КП-005] */
function categoryOptions(categories, selectedId) {
  const options = ['<option value="">Без категории</option>'];
  for (const category of categories) {
    const selected = selectedId != null && selectedId !== '' && category.id === selectedId ? ' selected' : '';
    options.push(`<option value="${escapeHtml(category.id)}"${selected}>${escapeHtml(category.name)}</option>`);
  }
  return options.join('');
}

/**
 * Блок «Категория»: селект (одна категория на счёт) и кнопка «Новая» (D3).
 * Кнопка показывается только при доступном `CategoryService` (иначе список
 * пуст — экран не ломается до композиции сервиса в `app.js`, ЗД-010).
 * [РШ-008/РШ-009; КП-005, КП-006]
 */
function categoryField(account, categories, categoryAvailable) {
  const selectedId = account && account.categoryId ? account.categoryId : '';
  const newButton = categoryAvailable
    ? `
                <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-new-category>
                  <svg class="b4-icon"><use href="#i-plus"/></svg> Новая
                </button>`
    : '';
  return `
          <div class="b4-field" data-field="categoryId">
            <label class="b4-label" for="f-categoryId">Категория</label>
            <div class="mm-inline">
              <span class="b4-select mm-inline__select">
                <select class="b4-input" id="f-categoryId" name="categoryId" data-category-select>
                  ${categoryOptions(categories, selectedId)}
                </select>
                <svg class="b4-icon"><use href="#i-chevron-down"/></svg>
              </span>${newButton}
            </div>
            <span class="b4-hint"><svg class="b4-icon"><use href="#i-info"/></svg> Одна категория на счёт. Список ведёте вы.</span>
            <span class="mm-field-error" data-error hidden role="alert"></span>
          </div>`;
}

/** Начальный режим способа оплаты счёта: сохранённый или «ссылка». [РШ-012; КП-008] */
function initialPaymentMethod(account) {
  const method = account && account.paymentMethod;
  return method === 'app' || method === 'bank' ? method : 'link';
}

/**
 * Поле «Приложение» режима «Приложение» (НК-011; ТР-019, ТР-020): виджет-строка
 * (иконка + имя выбранного приложения либо «Не выбрано») и кнопка «Выбрать»,
 * открывающая лист PICK (`pick-sheet.js`). Идентификатор выбранного приложения
 * хранится в скрытом поле `paymentValueApp` и попадает в `paymentValue` при сборе
 * формы — он сохраняется у счёта и восстанавливается при переоткрытии S3 (КП-021).
 * Список приложений — системный, собственного справочника нет (Q001).
 * [UI-спецификация §3 S2/S3, §5; РШ-005, РШ-006]
 */
function appPickerField(appValue) {
  const selected = appValue != null && String(appValue) !== '';
  const name = selected ? escapeHtml(String(appValue)) : 'Не выбрано';
  return `
              <div class="b4-field" data-field="paymentApp">
                <span class="b4-label">Приложение</span>
                <div class="mm-inline">
                  <span class="mm-app-display${selected ? '' : ' is-empty'}" data-app-display aria-live="polite">
                    <svg class="b4-icon"><use href="#i-grid"/></svg>
                    <span data-app-name>${name}</span>
                  </span>
                  <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-pick-app aria-label="Выбрать приложение">
                    <svg class="b4-icon"><use href="#i-plus"/></svg> Выбрать
                  </button>
                </div>
                <input type="hidden" name="paymentValueApp" value="${selected ? escapeHtml(String(appValue)) : ''}">
                <span class="b4-hint">Приложение запустится при нажатии кнопки-стрелки на карточке счёта.</span>
              </div>`;
}

/**
 * Блок «Способ оплаты»: сегментированный переключатель трёх режимов и поле
 * реквизита под активный режим. В режиме «Приложение» — поле выбора приложения
 * (`appPickerField`, лист PICK). У дохода блок скрывается в `syncPayVisibility`.
 * [РШ-004, РШ-005, РШ-011, РШ-012; КП-008..КП-011, КП-020]
 */
function paymentField(account) {
  const method = initialPaymentMethod(account);
  const value = account && account.paymentValue ? String(account.paymentValue) : '';
  const linkValue = method === 'link' ? value : '';
  const bankValue = method === 'bank' ? value : '';
  const appValue = method === 'app' ? value : '';
  const checked = (mode) => (method === mode ? ' checked' : '');
  const hidden = (mode) => (method === mode ? '' : ' hidden');
  return `
          <div class="b4-field" data-field="paymentValue" data-pay-field>
            <span class="b4-label">Способ оплаты</span>
            <div class="b4-segmented mm-pay-seg" role="radiogroup" aria-label="Способ оплаты">
              <label><input type="radio" name="paymentMethod" value="link"${checked('link')}><span><svg class="b4-icon"><use href="#i-link"/></svg> Ссылка</span></label>
              <label><input type="radio" name="paymentMethod" value="app"${checked('app')}><span><svg class="b4-icon"><use href="#i-grid"/></svg> Приложение</span></label>
              <label><input type="radio" name="paymentMethod" value="bank"${checked('bank')}><span><svg class="b4-icon"><use href="#i-wallet"/></svg> Банк</span></label>
            </div>
            <div data-pay-input="link"${hidden('link')}>
              <input class="b4-input" id="f-paymentValueLink" name="paymentValueLink" type="url" placeholder="https://…"${linkValue ? ` value="${escapeHtml(linkValue)}"` : ''}>
              <span class="b4-hint">Ссылка открывается во внешнем браузере или приложении.</span>
            </div>
            <div data-pay-input="app"${hidden('app')}>
              ${appPickerField(appValue)}
            </div>
            <div data-pay-input="bank"${hidden('bank')}>
              <input class="b4-input" id="f-paymentValueBank" name="paymentValueBank" type="text" inputmode="numeric" placeholder="Номер карты или телефона"${bankValue ? ` value="${escapeHtml(bankValue)}"` : ''}>
              <span class="b4-hint">Данные откроются в приложении банка. Хранятся только на устройстве.</span>
            </div>
            <span class="mm-field-error" data-error hidden role="alert"></span>
          </div>`;
}

/** Полная разметка формы S2 (create) / S3 (edit). */
function formMarkup(mode, account, categories = [], categoryAvailable = false) {
  const isEdit = mode === 'edit';
  const inChecked = !account || account.type === 'in' ? ' checked' : '';
  const outChecked = account && account.type === 'out' ? ' checked' : '';
  // Начальные подписи дат — от типа счёта (по умолчанию «входящий»). [РШ-016]
  const labels = dateLabels(account && account.type === 'out' ? 'out' : 'in');
  const typeHint = isEdit
    ? ''
    : '<span class="b4-hint"><svg class="b4-icon"><use href="#i-info"/></svg> Входящий — вы получаете; исходящий — вы оплачиваете.</span>';

  const actions = isEdit
    ? `
            <div class="mm-form__actions">
              <button class="b4-btn b4-btn--primary b4-btn--block b4-btn--l" type="submit">
                <svg class="b4-icon"><use href="#i-check"/></svg> Сохранить изменения
              </button>
              <button class="b4-btn b4-btn--danger b4-btn--block" type="button" data-delete>
                <svg class="b4-icon"><use href="#i-trash"/></svg> Удалить счёт
              </button>
            </div>`
    : `
            <div class="mm-form__actions">
              <p class="mm-required-note">Поля со знаком <span class="req">*</span> обязательны.</p>
              <button class="b4-btn b4-btn--primary b4-btn--block b4-btn--l" type="submit">
                <svg class="b4-icon"><use href="#i-check"/></svg> Сохранить счёт
              </button>
            </div>`;

  return `
    <section class="view" id="view-${mode}" aria-label="${isEdit ? 'Редактирование счёта' : 'Создание счёта'}">
      ${appBarMarkup(isEdit, account ? account.title : '')}
      <div class="app-content">
        <form class="mm-form" novalidate>
          <div class="b4-field" data-field="type">
            <span class="b4-label">Тип счёта <span class="req">*</span></span>
            <div class="b4-segmented mm-segmented" role="radiogroup" aria-label="Тип счёта">
              <label><input type="radio" name="type" value="in"${inChecked}><span>Входящий</span></label>
              <label><input type="radio" name="type" value="out"${outChecked}><span>Исходящий</span></label>
            </div>
            ${typeHint}
          </div>

          ${textField({
            name: 'title', label: 'Наименование', value: account ? account.title : '',
            maxlength: 80, req: true,
            placeholder: isEdit ? '' : 'Например, аренда офиса',
            hint: isEdit ? '' : 'Как счёт будет называться на карточке.',
          })}

          ${textField({
            name: 'amount', label: 'Сумма, ₽', value: account ? formatRubles(account.amountMinor) : '',
            type: 'number', min: 0, step: '0.01', inputmode: 'decimal', req: true, placeholder: isEdit ? '' : '0',
            hint: isEdit ? '' : 'Знак на карточке ставится автоматически: «−» для исходящих, «+» для входящих.',
          })}

          ${categoryField(account, categories, categoryAvailable)}

          ${paymentField(account)}

          <div class="b4-field" data-field="description">
            <label class="b4-label" for="f-description">Описание</label>
            <textarea class="b4-input" id="f-description" name="description" maxlength="300"
                      placeholder="${isEdit ? '' : 'Короткая заметка о счёте'}">${account && account.description ? escapeHtml(account.description) : ''}</textarea>
            <span class="mm-field-error" data-error hidden role="alert"></span>
          </div>

          ${textField({
            name: 'planDay', label: labels.plan, dateLabel: 'plan',
            value: account ? account.planDay : '', type: 'number', min: 1, max: 31,
            inputmode: 'numeric', dayInput: true, req: true, placeholder: isEdit ? '' : '5',
            hint: isEdit ? '' : 'Счёт будет повторяться каждый месяц в это число.',
          })}

          ${textField({
            name: 'dueDay', label: labels.due, dateLabel: 'due',
            value: account ? account.dueDay : '', type: 'number', min: 1, max: 31,
            inputmode: 'numeric', dayInput: true, req: true, placeholder: isEdit ? '' : '10',
          })}

          <div data-form-result hidden></div>
          ${actions}
        </form>
      </div>
    </section>`;
}

/**
 * Обновляет подписи полей даты по выбранному типу счёта. [РШ-008, РШ-016]
 * Меняется только текст подписи; `id`/`for` и поля сохраняются (доступность).
 */
function syncDateLabels(form) {
  const checked = form.querySelector('input[name="type"]:checked');
  const labels = dateLabels(checked ? checked.value : 'in');
  const plan = form.querySelector('[data-date-label="plan"]');
  const due = form.querySelector('[data-date-label="due"]');
  if (plan) plan.textContent = labels.plan;
  if (due) due.textContent = labels.due;
}

/**
 * Показывает поле реквизита активного режима способа оплаты и скрывает прочие.
 * [РШ-004; КП-009, КП-010]
 */
function syncPayMode(form) {
  const field = form.querySelector('[data-pay-field]');
  if (!field) return;
  const checked = field.querySelector('input[name="paymentMethod"]:checked');
  const mode = checked ? checked.value : 'link';
  for (const input of field.querySelectorAll('[data-pay-input]')) {
    input.hidden = input.dataset.payInput !== mode;
  }
}

/**
 * Скрывает блок «Способ оплаты» у дохода (`type=in`). [ТР-012, ТР-013; КП-013, КП-014]
 */
function syncPayVisibility(form) {
  const field = form.querySelector('[data-pay-field]');
  if (!field) return;
  const checked = form.querySelector('input[name="type"]:checked');
  field.hidden = checked ? checked.value === 'in' : false;
}

/** Добавляет категорию в селект формы, если её там ещё нет, и выбирает её. [КП-006] */
function appendCategoryOption(form, category) {
  const select = form.querySelector('[data-category-select]');
  if (!select || !category) return;
  if (!select.querySelector(`option[value="${CSS.escape(String(category.id))}"]`)) {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = category.name;
    select.appendChild(option);
  }
  select.value = category.id;
}

/* =========================================================================
   Ошибки формы
   ========================================================================= */

/** Снимает все признаки ошибок и скрывает общую ошибку формы. */
function clearErrors(form) {
  for (const field of form.querySelectorAll('.b4-field.is-error')) field.classList.remove('is-error');
  for (const message of form.querySelectorAll('[data-error]')) {
    message.hidden = true;
    message.textContent = '';
  }
  for (const control of form.querySelectorAll('[aria-invalid]')) control.removeAttribute('aria-invalid');
  const result = form.querySelector('[data-form-result]');
  if (result) {
    result.hidden = true;
    result.innerHTML = '';
  }
}

/** Показывает ошибки полей по списку `FieldError[]` от сервиса. [T-55..T-58] */
function showFieldErrors(form, errors) {
  for (const error of errors) {
    const name = FIELD_ALIAS[error.field] || error.field;
    const field = form.querySelector(`[data-field="${name}"]`);
    if (!field) continue;
    field.classList.add('is-error');
    const message = field.querySelector('[data-error]');
    if (message) {
      message.textContent = error.message;
      message.hidden = false;
    }
    const control = field.querySelector('input, textarea, select');
    if (control) control.setAttribute('aria-invalid', 'true');
  }
}

/** Общая ошибка формы. [T-53, T-54] */
function showFormError(form, title = 'Не удалось сохранить', text = 'Проверьте поля, отмеченные красным, и попробуйте снова.') {
  const result = form.querySelector('[data-form-result]');
  if (!result) return;
  result.hidden = false;
  result.innerHTML = `
            <div class="b4-alert b4-alert--error" role="alert">
              <svg class="b4-icon"><use href="#i-s-error"/></svg>
              <div class="b4-alert__body">
                <div class="b4-alert__title">${escapeHtml(title)}</div>
                <div class="b4-alert__text">${escapeHtml(text)}</div>
              </div>
            </div>`;
}

/* =========================================================================
   Сбор данных формы
   ========================================================================= */

/**
 * Собирает значения формы в доменный ввод (`amountMinor` — копейки).
 *
 * Способ оплаты: активный режим — `paymentMethod`; реквизит берётся из поля
 * активного режима (`link`/`bank`/`app`), у режима «Приложение» — идентификатор
 * выбранного приложения (`paymentValueApp`), пусто — приложение не выбрано. [contracts §3;
 * РШ-012]. Пустой реквизит в режиме «Ссылка» означает, что способ оплаты не задан
 * (`null`) — расход можно сохранить без реквизита, как прежде (КП-015); значение
 * режимов «Банк»/«Приложение» остаётся как выбрано (валидация пары — в `Validation`).
 * `categoryId` пустой строкой означает «Без категории».
 */
function collect(form) {
  const data = new FormData(form);
  const checked = form.querySelector('input[name="type"]:checked');
  const methodRadio = form.querySelector('input[name="paymentMethod"]:checked');
  const method = methodRadio ? methodRadio.value : 'link';
  let paymentValue = '';
  if (method === 'link') paymentValue = String(data.get('paymentValueLink') ?? '').trim();
  else if (method === 'app') paymentValue = String(data.get('paymentValueApp') ?? '').trim();
  else if (method === 'bank') paymentValue = String(data.get('paymentValueBank') ?? '').trim();
  const paymentMethod = method === 'link' && paymentValue === '' ? '' : method;
  return {
    type: checked ? checked.value : 'in',
    title: String(data.get('title') ?? ''),
    amountMinor: rublesToMinor(data.get('amount')),
    // Пусто → '' (не undefined): при правке это очищает необязательное поле,
    // при создании `optionalText` отбросит пустое значение. [contracts §5]
    categoryId: String(data.get('categoryId') ?? ''),
    paymentMethod,
    paymentValue,
    description: String(data.get('description') ?? '').trim(),
    planDay: toDay(data.get('planDay')),
    dueDay: toDay(data.get('dueDay')),
  };
}

/** Значение поля-числа месяца → целое или NaN (для ошибки валидации). */
function toDay(raw) {
  const value = String(raw ?? '').trim();
  if (value === '') return NaN;
  const day = Number(value);
  return Number.isInteger(day) ? day : NaN;
}

/* =========================================================================
   Монтирование экрана
   ========================================================================= */

/**
 * Монтирует форму создания (S2) или правки (S3) в `root`.
 *
 * @param {HTMLElement} root — точка монтирования.
 * @param {object} ctx — { mode: 'create'|'edit', params, period, monthView, account, navigate }.
 * @returns {Promise<void>}
 */
export async function mountAccountForm(root, ctx) {
  const isEdit = ctx.mode === 'edit';
  const id = ctx.params && ctx.params.id;

  let account = null;
  if (isEdit) {
    if (!id) {
      ctx.navigate('home');
      return;
    }
    // Предзаполнение из read-модели периода: шаблон счёта присутствует в каждом
    // периоде (MonthViewService, contracts §5) — обращение только через сервис. [РШ-009]
    try {
      const occurrences = await ctx.monthView.build(ctx.period, { hideDone: false });
      account = occurrences.find((occurrence) => occurrence.account.id === id)?.account ?? null;
    } catch {
      account = null;
    }
    if (!account) {
      ctx.navigate('home');
      return;
    }
  }

  // Категории пользователя для селекта; без `CategoryService` (до композиции
  // в app.js, ЗД-010) список пуст — экран остаётся рабочим. [РШ-009]
  const categoryService = ctx.category;
  let categories = [];
  if (categoryService && typeof categoryService.list === 'function') {
    try {
      categories = await categoryService.list();
    } catch {
      categories = [];
    }
  }

  root.innerHTML = formMarkup(isEdit ? 'edit' : 'create', account, categories, Boolean(categoryService));
  const view = root.querySelector(isEdit ? '#view-edit' : '#view-create');
  const form = view.querySelector('form');

  // Подписи дат зависят от типа счёта, способ оплаты у дохода скрыт; оба
  // обновляются при переключении сегмента типа. [НК-008, КП-008; ТР-012, КП-013]
  for (const typeRadio of form.querySelectorAll('input[name="type"]')) {
    typeRadio.addEventListener('change', () => {
      syncDateLabels(form);
      syncPayVisibility(form);
    });
  }
  syncDateLabels(form);
  syncPayVisibility(form);

  // Переключатель режима способа оплаты: показ поля активного режима. [КП-009, КП-010]
  const payField = form.querySelector('[data-pay-field]');
  if (payField) {
    for (const methodRadio of payField.querySelectorAll('input[name="paymentMethod"]')) {
      methodRadio.addEventListener('change', () => syncPayMode(form));
    }
    syncPayMode(form);
  }

  // Поле «Приложение» (режим app): кнопка «Выбрать» открывает лист PICK со списком
  // приложений системы (`PaymentOpener.listInstalledApps`); выбор обновляет поле и
  // скрытый `paymentValueApp` (сохраняется у счёта, КП-020, КП-021). [ТР-019, ТР-020]
  const paymentOpener = ctx.paymentOpener;
  const appDisplay = view.querySelector('[data-app-display]');
  const appValueInput = view.querySelector('input[name="paymentValueApp"]');
  const pickButton = view.querySelector('[data-pick-app]');
  if (pickButton && appValueInput) {
    const listApps = () => (
      paymentOpener && typeof paymentOpener.listInstalledApps === 'function'
        ? paymentOpener.listInstalledApps()
        : Promise.resolve([])
    );
    pickButton.addEventListener('click', () => {
      openPickSheet({
        listApps,
        selectedId: appValueInput.value,
        onSelect: (app) => {
          appValueInput.value = app.id;
          if (appDisplay) {
            appDisplay.classList.remove('is-empty');
            const nameEl = appDisplay.querySelector('[data-app-name]');
            if (nameEl) nameEl.textContent = app.label;
          }
        },
      });
    });

    // Предзаполнение названия выбранного приложения при переоткрытии S3: у счёта
    // хранится только идентификатор (РШ-006), имя резолвим по системному списку;
    // если список недоступен, остаётся идентификатор — выбор не теряется. [КП-021]
    if (appValueInput.value !== '') {
      const selectedId = appValueInput.value;
      Promise.resolve()
        .then(listApps)
        .then((apps) => {
          const found = Array.isArray(apps) ? apps.find((app) => app && app.id === selectedId) : null;
          if (found && appDisplay) {
            const nameEl = appDisplay.querySelector('[data-app-name]');
            if (nameEl) nameEl.textContent = found.label;
          }
        })
        .catch(() => { /* имя необязательно — остаётся идентификатор */ });
    }
  }

  // D3 «Новая категория»: создание через CategoryService, категория сразу
  // добавляется в селект и выбирается. [ТР-005, КП-006]
  const newCategoryButton = view.querySelector('[data-new-category]');
  if (newCategoryButton && categoryService && typeof categoryService.create === 'function') {
    newCategoryButton.addEventListener('click', () => {
      openCategoryDialog({
        create: (name) => categoryService.create(name),
        onCreated: (category) => appendCategoryOption(form, category),
      });
    });
  }

  // Назад → главный экран. [S2/S3 «Назад»]
  for (const back of view.querySelectorAll('[data-back]')) {
    back.addEventListener('click', () => ctx.navigate('home'));
  }

  // Числа месяца: только цифры, максимум 31. [UI §8, §11 r2]
  for (const dayInput of form.querySelectorAll('[data-day-input]')) {
    dayInput.addEventListener('input', () => {
      const clean = sanitizeDay(dayInput.value);
      if (clean !== dayInput.value) dayInput.value = clean;
    });
  }

  // Удаление счёта: диалог D1 → каскадное удаление → возврат на S1. [КП-013, РШ-010, РШ-020]
  if (isEdit) {
    for (const deleteButton of view.querySelectorAll('[data-delete]')) {
      deleteButton.addEventListener('click', () => {
        openDeleteDialog({
          title: account.title,
          onConfirm: async () => {
            await ctx.account.remove(account.id);
            ctx.navigate('home');
            toast('success', 'Счёт удалён', 'Счёт удалён с устройства.');
          },
        });
      });
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors(form);

    const submitButton = form.querySelector('[type="submit"]');
    submitButton.classList.add('is-loading');
    submitButton.disabled = true;

    const input = collect(form);
    let result;
    try {
      result = isEdit
        ? await ctx.account.update(account.id, input)
        : await ctx.account.create(input);
    } catch {
      submitButton.classList.remove('is-loading');
      submitButton.disabled = false;
      showFormError(form, 'Не удалось сохранить', 'Данные хранятся на устройстве. Проверьте свободное место и повторите попытку.');
      return;
    }

    if (!result.ok) {
      submitButton.classList.remove('is-loading');
      submitButton.disabled = false;
      showFieldErrors(form, result.errors);
      showFormError(form);
      return;
    }

    if (isEdit) {
      ctx.navigate('home');
      toast('success', 'Изменения сохранены', 'Карточка счёта обновлена.'); // [T-50, T-51]
    } else {
      ctx.navigate('success');
      toast('success', 'Счёт сохранён', 'Счёт добавлен и будет повторяться каждый месяц в указанное число.'); // [T-43, T-44]
    }
  });
}
