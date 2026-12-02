/**
 * Экран S1 «Главный» — ЗД-006.
 *
 * Источник: docs/ui/ИН-001/UI-спецификация.md §3 (S1, компоненты), §4 (состояния),
 * §5 (тексты T-01..T-22); РШ-001..РШ-006; api/contracts.md §5.
 * ИН-003 (ЗД-013): заголовок дня над группой карточек — docs/ui/ИН-003/UI-спецификация.md
 * §3/§4/§5 (U-09), §13; ТР-010/КП-010; РШ-018; architecture §6.
 * ИН-003 (ЗД-018): заголовок верхней панели S1 — «Money Mind» — UI-спецификация §5 (U-01),
 * §11 (r2 п.3); ТР-012/КП-012; РШ-001.
 *
 * Разметка — классы дизайн-системы B⁴e Старт и компоненты префикса `mm-*`
 * (обоснованы в UI-спецификации §7). Цвета/шрифты — только токены ДС.
 * Данные — через `MonthViewService.build` и `ConfirmationService.confirm`.
 */

/** Краткие названия месяцев для дат на карточке («10 ноя»). [UI §3 S1, T-05] */
const MONTHS_ABBR = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

/** Полные названия месяцев для подзаголовка («Ноябрь 2026»). [T-02] */
const MONTHS_NOM = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

/** Названия месяцев в родительном падеже для заголовка дня («5 ноября»). [U-09, ТР-010] */
const MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

/** Русское склонение существительного по числу. */
function plural(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

/** Экранирование пользовательского текста перед вставкой в разметку. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

/** Строчное название месяца периода («ноябрь») для плашки списка. [T-03] */
function monthLabels(period) {
  const month = Number(period.split('-')[1]);
  return { lower: MONTHS_NOM[month - 1].toLowerCase() };
}

/** Дата вхождения `YYYY-MM-DD` → «день + 3 буквы месяца» (напр. «10 ноя»). [T-05, T-61] */
function formatDay(isoDate) {
  const [, month, day] = isoDate.split('-').map(Number);
  return `${day} ${MONTHS_ABBR[month - 1]}`;
}

/** Дата вхождения `YYYY-MM-DD` → «день + месяц целым словом» (напр. «5 ноября»). [U-09, ТР-010] */
function formatDayFull(isoDate) {
  const [, month, day] = isoDate.split('-').map(Number);
  return `${day} ${MONTHS_GEN[month - 1]}`;
}

/**
 * Группирует вхождения по дню планируемой даты, сохраняя порядок выдачи сервиса.
 * Вхождения отсортированы по дню, поэтому одинаковые даты идут подряд. [ТР-010, РШ-018]
 */
function groupByDay(occurrences) {
  const groups = [];
  for (const occurrence of occurrences) {
    const last = groups[groups.length - 1];
    if (last && last.date === occurrence.planDate) last.items.push(occurrence);
    else groups.push({ date: occurrence.planDate, items: [occurrence] });
  }
  return groups;
}

/**
 * Разметка группы дня: заголовок с датой дня над карточками одного дня. [ТР-010, КП-010, U-09]
 * `data-all-done` позволяет скрыть заголовок (вместе с группой), когда все карточки дня
 * подтверждены и скрыты режимом `hideDone`. [UI §4, РШ-018]
 */
function dayGroupMarkup(group) {
  const allDone = group.items.every((occurrence) => occurrence.done);
  const cards = group.items.map(cardMarkup).join('');
  return `
    <div class="mm-day" data-day="${escapeHtml(group.date)}"
         data-all-done="${allDone ? '1' : '0'}">
      <div class="mm-day-heading" data-day-heading>${escapeHtml(formatDayFull(group.date))}</div>
      ${cards}
    </div>`;
}

/**
 * Сумма со знаком: «+» для входящих, «−» (U+2212) для исходящих. [ТР-005, T-07]
 * Сумма хранится неотрицательной в копейках; знак — правило отображения. [РШ-015]
 */
function formatAmount(type, amountMinor) {
  const sign = type === 'in' ? '+' : '\u2212';
  const rubles = Math.trunc(amountMinor / 100);
  const kopecks = amountMinor % 100;
  const grouped = rubles.toLocaleString('ru-RU').replace(/\u00A0/g, ' ');
  const value = kopecks ? `${grouped},${String(kopecks).padStart(2, '0')}` : grouped;
  return `${sign} ${value} ₽`;
}

/** Разметка карточки счёта (UI §3 S1, РШ-002..РШ-005). */
function cardMarkup(occurrence) {
  const { account, done, planDate, dueDate } = occurrence;
  const isIncoming = account.type === 'in';
  const doneLabel = isIncoming ? 'Получено' : 'Оплачено';
  const confirmLabel = isIncoming
    ? `Подтвердить получение по счёту «${escapeHtml(account.title)}»`
    : `Подтвердить оплату счёта «${escapeHtml(account.title)}»`;
  const linkMarkup = account.link
    ? `<a class="mm-link" href="${escapeHtml(account.link)}" target="_blank" rel="noopener noreferrer">`
      + '<svg class="b4-icon"><use href="#i-external"/></svg> Перейти к оплате</a>'
    : '';
  const confirmVariant = isIncoming ? 'b4-btn--blue' : 'b4-btn--accent';

  return `
    <article class="mm-card ${isIncoming ? 'mm-card--in' : 'mm-card--out'}"
             data-id="${escapeHtml(account.id)}" data-type="${account.type}" data-done="${done ? '1' : '0'}">
      <div class="mm-card__main" data-open-edit tabindex="0" role="button"
           aria-label="Открыть счёт «${escapeHtml(account.title)}»">
        <span class="mm-card__title">${escapeHtml(account.title)}</span>
        <span class="mm-card__meta">
          <span>Планируемая: <span>${formatDay(planDate)}</span></span>
          <span>Крайняя: <span>${formatDay(dueDate)}</span></span>
        </span>
        ${linkMarkup}
      </div>
      <span class="mm-card__side">
        <span class="mm-amount">${formatAmount(account.type, account.amountMinor)}</span>
        <button class="b4-btn ${confirmVariant} b4-btn--round b4-btn--icon mm-confirm" data-confirm
                type="button" aria-label="${confirmLabel}">
          <svg class="b4-icon"><use href="#i-check"/></svg>
        </button>
        <span class="b4-badge b4-badge--success mm-done-badge">${doneLabel}</span>
      </span>
    </article>`;
}

/** Каркас экрана S1: панель, блоки состояний, список, кнопка создания. */
function screenMarkup(labels) {
  return `
    <section class="view" id="view-home" aria-label="Главный экран">
      <header class="app-bar">
        <span class="app-bar__title">Money Mind</span>
        <button class="b4-btn b4-btn--ghost b4-btn--icon mm-tip-below" type="button"
                data-tooltip="О приложении" aria-label="О приложении">
          <svg class="b4-icon"><use href="#i-info"/></svg>
        </button>
      </header>

      <div class="app-content">
        <!-- Состояние: загрузка [T-14] -->
        <div data-block="loading" hidden>
          <p class="b4-small b4-muted" role="status">Загрузка счетов…</p>
          <div class="mm-skel-card">
            <span class="b4-skeleton b4-skeleton--circle"></span>
            <span class="mm-skel-card__main">
              <span class="b4-skeleton"></span>
              <span class="b4-skeleton"></span>
            </span>
          </div>
          <div class="mm-skel-card">
            <span class="b4-skeleton b4-skeleton--circle"></span>
            <span class="mm-skel-card__main">
              <span class="b4-skeleton"></span>
              <span class="b4-skeleton"></span>
            </span>
          </div>
        </div>

        <!-- Состояние: пусто [T-11..T-13] -->
        <div data-block="empty" hidden>
          <div class="mm-empty">
            <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-file"/></svg></span>
            <p class="mm-empty__title">Счетов пока нет</p>
            <p class="mm-empty__text">Добавьте первый счёт — он будет повторяться каждый месяц в указанное число.</p>
            <button class="b4-btn b4-btn--primary" type="button" data-go="create">
              <svg class="b4-icon"><use href="#i-plus"/></svg> Создать счёт
            </button>
          </div>
        </div>

        <!-- Состояние: ошибка [T-15..T-17] -->
        <div data-block="error" hidden>
          <div class="b4-alert b4-alert--error" role="alert">
            <svg class="b4-icon"><use href="#i-s-error"/></svg>
            <div class="b4-alert__body">
              <div class="b4-alert__title">Не удалось загрузить счета</div>
              <div class="b4-alert__text">Данные хранятся на устройстве. Проверьте свободное место и повторите попытку.</div>
            </div>
          </div>
          <div class="mm-error-actions">
            <button class="b4-btn b4-btn--secondary" type="button" data-retry>
              <svg class="b4-icon"><use href="#i-loader"/></svg> Повторить
            </button>
          </div>
        </div>

        <!-- Состояние: все подтверждены [T-18, T-19] -->
        <div data-block="all-done" hidden>
          <div class="mm-success">
            <span class="mm-success__icon"><svg class="b4-icon"><use href="#i-check-circle"/></svg></span>
            <p class="mm-empty__title">Все счета подтверждены</p>
            <p class="mm-empty__text">За текущий месяц счета оплачены и получены. Подтверждённые можно посмотреть кнопкой ниже.</p>
          </div>
          <button class="b4-btn b4-btn--soft b4-btn--block" type="button" data-toggle-done>
            <svg class="b4-icon"><use href="#i-check-circle"/></svg> <span data-toggle-text>Отобразить подтверждённые</span>
          </button>
        </div>

        <!-- Состояние: список [T-03..T-10] -->
        <div data-block="list" hidden data-hide-done="1">
          <div class="mm-month">
            <span class="mm-month__title">Счета за ${escapeHtml(labels.lower)}</span>
            <span class="mm-month__count" data-month-count></span>
          </div>
          <div class="mm-cards" data-cards></div>
          <button class="b4-btn b4-btn--soft b4-btn--block" type="button" data-toggle-done>
            <svg class="b4-icon"><use href="#i-check-circle"/></svg> <span data-toggle-text>Отобразить подтверждённые</span>
          </button>
          <p class="b4-small b4-muted" data-done-count aria-live="polite"></p>
        </div>
      </div>

      <button class="b4-fab b4-fab--primary app-fab mm-tip-end" type="button" data-go="create"
              data-tooltip="Создать счёт" aria-label="Создать счёт">
        <svg class="b4-icon b4-icon--24"><use href="#i-plus"/></svg>
      </button>
    </section>`;
}

/**
 * Монтирует экран S1 в `root`.
 *
 * @param {HTMLElement} root — точка монтирования.
 * @param {object} ctx — { period, monthView, confirmation, params }.
 * @returns {Promise<void>}
 */
export async function mountHome(root, ctx) {
  const labels = monthLabels(ctx.period);
  root.innerHTML = screenMarkup(labels);

  const view = root.querySelector('#view-home');
  const blocks = [...view.querySelectorAll('[data-block]')];
  const cardsHost = view.querySelector('[data-cards]');
  const monthCount = view.querySelector('[data-month-count]');
  const doneCount = view.querySelector('[data-done-count]');
  const listBlock = view.querySelector('[data-block="list"]');

  /** @type {Array<object>} */
  let occurrences = [];
  let hideDone = true;   // подтверждённые скрыты по умолчанию [ТР-006, КП-008]
  let loading = true;
  let failed = false;

  /** Определяет состояние экрана по данным. [UI §4] */
  function stateOf() {
    if (loading) return 'loading';
    if (failed) return 'error';
    if (occurrences.length === 0) return 'empty';
    if (hideDone && occurrences.every((occurrence) => occurrence.done)) return 'all-done';
    return 'list';
  }

  /** Синхронизирует метку и иконку кнопки показа подтверждённых [T-09] и счётчик [T-10]. */
  function syncToggle() {
    const toggleText = hideDone ? 'Отобразить подтверждённые' : 'Скрыть подтверждённые';
    const icon = hideDone ? '#i-check-circle' : '#i-close';
    for (const button of view.querySelectorAll('[data-toggle-done]')) {
      button.querySelector('[data-toggle-text]').textContent = toggleText;
      button.querySelector('use').setAttribute('href', icon);
    }
    listBlock.dataset.hideDone = hideDone ? '1' : '0';

    const shownDone = hideDone ? 0 : occurrences.filter((occurrence) => occurrence.done).length;
    doneCount.textContent = shownDone ? `Показано подтверждённых: ${shownDone}` : '';
  }

  /** Отрисовывает текущее состояние. */
  function render() {
    const state = stateOf();
    for (const block of blocks) block.hidden = block.dataset.block !== state;

    if (state === 'list' || state === 'all-done') {
      if (state === 'list') {
        cardsHost.innerHTML = groupByDay(occurrences).map(dayGroupMarkup).join('');
        monthCount.textContent = `${occurrences.length} `
          + plural(occurrences.length, 'счёт', 'счёта', 'счетов');
      }
      syncToggle();
    }
  }

  /** Загружает вхождения периода через `MonthViewService`. [architecture §6.1] */
  async function load() {
    loading = true;
    failed = false;
    render();
    try {
      // Все вхождения месяца; видимость подтверждённых — режим экрана (hideDone). [РШ-016]
      occurrences = await ctx.monthView.build(ctx.period, { hideDone: false });
    } catch {
      failed = true;
      occurrences = [];
    }
    loading = false;
    render();
  }

  /** Тост подтверждения. [T-20, T-21] */
  function toast(type, title, text) {
    if (typeof window.b4Toast === 'function') window.b4Toast(type, title, text);
  }

  // Подтверждение счёта круглой кнопкой. [СЦ-001, ТР-003, КП-004, КП-005]
  view.addEventListener('click', async (event) => {
    const confirmButton = event.target.closest('[data-confirm]');
    if (confirmButton) {
      event.preventDefault();
      const card = confirmButton.closest('.mm-card');
      const id = card.dataset.id;
      const type = card.dataset.type;
      const title = card.querySelector('.mm-card__title').textContent;
      confirmButton.disabled = true;
      try {
        await ctx.confirmation.confirm(id, ctx.period);
        await load();
        toast('success', 'Готово', (type === 'in' ? 'Получение подтверждено: ' : 'Оплата подтверждена: ') + title);
      } catch {
        confirmButton.disabled = false;
        toast('error', 'Не удалось подтвердить', 'Повторите попытку.');
      }
      return;
    }

    const toggle = event.target.closest('[data-toggle-done]');
    if (toggle) {
      hideDone = !hideDone;
      render();
      return;
    }

    if (event.target.closest('[data-retry]')) {
      load();
      return;
    }

    const goButton = event.target.closest('[data-go]');
    if (goButton) {
      if (typeof window.mmApp !== 'undefined' && window.mmApp) window.mmApp.navigate(goButton.dataset.go);
      return;
    }

    const openEdit = event.target.closest('[data-open-edit]');
    if (openEdit && !event.target.closest('.mm-link')) {
      if (typeof window.mmApp !== 'undefined' && window.mmApp) {
        window.mmApp.navigate('edit', { id: openEdit.closest('.mm-card').dataset.id });
      }
    }
  });

  // Клавиатура: карточка открывает редактирование по Enter/Space.
  view.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const openEdit = event.target.closest('[data-open-edit]');
    if (!openEdit) return;
    event.preventDefault();
    if (typeof window.mmApp !== 'undefined' && window.mmApp) {
      window.mmApp.navigate('edit', { id: openEdit.closest('.mm-card').dataset.id });
    }
  });

  await load();
}
