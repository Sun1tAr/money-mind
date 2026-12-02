/**
 * Экран S1 «Главный» — ЗД-006; ИН-004 (ЗД-008): диалог подтверждения с суммой,
 * категория-чип, фильтр по категориям, кнопка-стрелка способа оплаты.
 *
 * Источник: docs/ui/ИН-001/UI-спецификация.md §3 (S1, компоненты), §4 (состояния),
 * §5 (тексты T-01..T-22); РШ-001..РШ-006; api/contracts.md §5.
 * ИН-003 (ЗД-013/ЗД-018): заголовок дня над группой карточек, заголовок панели
 * «Money Mind».
 * ИН-004 (ЗД-008): docs/ui/ИН-004/UI-спецификация.md §3 (S1, D2), §5 (тексты),
 * §6 (доступность); ТР-001…ТР-003, ТР-006, ТР-011, ТР-012; КП-001…КП-004,
 * КП-007, КП-012; РШ-001, РШ-003, РШ-005, РШ-006; прототип
 * `docs/ui/ИН-004/prototype/`.
 * ИН-006 (ЗД-028): docs/ui/ИН-006/UI-спецификация.md §3 (S1, CHOOSE), §5 (тексты),
 * §6 (доступность); ТР-015…ТР-018, ТР-021, ТР-022; КП-016…КП-019, КП-022, КП-023;
 * РШ-004, РШ-008; ADR-008; прототип `docs/ui/ИН-006/prototype/`. Кнопка-стрелка вызывает
 * `PaymentOpener.open` по типу счёта (link → браузер, app → приложение, bank → собственный
 * лист CHOOSE из встроенного справочника, ADR-008); выбор банка → внешний переход по пакету;
 * «Моего банка нет в списке»/пустой справочник → копирование реквизита и подсказка;
 * способ не настроен → тост и переход к форме; кнопка «Категории» ведёт к S5.
 * По нажатию кнопки «О приложении» (S1) открывается диалог с версией сборки
 * (`ctx.aboutBuild` → `App.getInfo()`) и строкой доступности нативного моста
 * `ExternalNavigation`; при недоступности нативного слоя (web) — fallback
 * «версия недоступна (web)» без падения (диагностика ДФ-002/003/004).
 * Диалог содержит блок «Диагностика» (`ctx.diagnostics` → `createNativeDiagnostics`):
 * `Capacitor.getPlatform()`/`isNativePlatform()`/`PluginHeaders` и кнопки, вызывающие
 * плагин `ExternalNavigation` напрямую (`openUrl`/`listInstalledApps`/`listBanks`) с показом
 * «сырого» результата/ошибки прямо на экране (самопроверка без adb/Chrome).
 *
 * Разметка — классы дизайн-системы B⁴e Старт и компоненты префикса `mm-*`
 * (обоснованы в UI-спецификации). Цвета/шрифты — только токены ДС.
 * Данные — через `MonthViewService.build` (фильтр по категории),
 * `ConfirmationService.confirm` (фактическая сумма), `CategoryService.list`
 * (список категорий для чипа и фильтра) и `PaymentOpener` (открытие способа
 * оплаты, ЗД-022).
 */
import { createConfirmDialog } from './confirm-dialog.js';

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

/** Подписи режимов способа оплаты для `aria-label` кнопки-стрелки. [UI §5] */
const PAY_MODE_LABEL = {
  link: 'ссылка',
  app: 'приложение',
  bank: 'банк',
};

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
function dayGroupMarkup(group, categoryNames) {
  const allDone = group.items.every((occurrence) => occurrence.done);
  const cards = group.items.map((occurrence) => cardMarkup(occurrence, categoryNames)).join('');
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

/** Сумма без знака для тоста подтверждения («970 ₽»). [UI §5] */
function formatRub(amountMinor) {
  const rubles = Math.trunc(amountMinor / 100);
  const kopecks = amountMinor % 100;
  const grouped = rubles.toLocaleString('ru-RU').replace(/\u00A0/g, ' ');
  return kopecks ? `${grouped},${String(kopecks).padStart(2, '0')} ₽` : `${grouped} ₽`;
}

/**
 * Разметка карточки счёта (UI §3 S1; ИН-004 РШ-002, РШ-005, РШ-006).
 *
 * - чип категории показывается, если у счёта назначена известная категория (НК-003);
 * - кнопка-стрелка способа оплаты — только у расхода с заданным `payment_method`
 *   (ТР-011, КП-012); у дохода и без режима кнопки нет (ТР-012, НК-007);
 * - прежней гиперссылки «где оплачивать» нет (ТР-010/ТР-011).
 */
function cardMarkup(occurrence, categoryNames) {
  const { account, done, planDate, dueDate } = occurrence;
  const isIncoming = account.type === 'in';
  const doneLabel = isIncoming ? 'Получено' : 'Оплачено';
  const confirmLabel = isIncoming
    ? `Подтвердить получение по счёту «${escapeHtml(account.title)}»`
    : `Подтвердить оплату счёта «${escapeHtml(account.title)}»`;
  const confirmVariant = isIncoming ? 'b4-btn--blue' : 'b4-btn--accent';

  const categoryName = account.categoryId ? categoryNames.get(account.categoryId) : null;
  const categoryMarkup = categoryName
    ? `<span class="mm-card__tags"><span class="mm-chip mm-chip--sm">${escapeHtml(categoryName)}</span></span>`
    : '';

  const modeLabel = PAY_MODE_LABEL[account.paymentMethod];
  const payJumpMarkup = (!isIncoming && modeLabel)
    ? `<button class="b4-btn b4-btn--blue b4-btn--round b4-btn--icon mm-payjump" data-pay-jump
               type="button" aria-label="Способ оплаты счёта «${escapeHtml(account.title)}»: ${modeLabel}. Открыть способ оплаты">
         <svg class="b4-icon"><use href="#i-arrow-right"/></svg>
       </button>`
    : '';

  return `
    <article class="mm-card ${isIncoming ? 'mm-card--in' : 'mm-card--out'}"
             data-id="${escapeHtml(account.id)}" data-type="${account.type}" data-done="${done ? '1' : '0'}"
             data-amount-minor="${account.amountMinor}"
             data-pay-method="${escapeHtml(account.paymentMethod || '')}"
             data-pay-value="${escapeHtml(account.paymentValue || '')}">
      <div class="mm-card__main" data-open-edit tabindex="0" role="button"
           aria-label="Открыть счёт «${escapeHtml(account.title)}»">
        <span class="mm-card__title">${escapeHtml(account.title)}</span>
        <span class="mm-card__meta">
          <span>Планируемая: <span>${formatDay(planDate)}</span></span>
          <span>Крайняя: <span>${formatDay(dueDate)}</span></span>
          ${categoryMarkup}
        </span>
      </div>
      <span class="mm-card__side">
        <span class="mm-amount">${formatAmount(account.type, account.amountMinor)}</span>
        <span class="mm-card__actions">
          ${payJumpMarkup}
          <button class="b4-btn ${confirmVariant} b4-btn--round b4-btn--icon mm-confirm" data-confirm
                  type="button" aria-label="${confirmLabel}">
            <svg class="b4-icon"><use href="#i-check"/></svg>
          </button>
        </span>
        <span class="b4-badge b4-badge--success mm-done-badge">${doneLabel}</span>
      </span>
    </article>`;
}

/* =========================================================================
   Лист CHOOSE — выбор банка из встроенного справочника (ЗД-028, ADR-008).
   -------------------------------------------------------------------------
   Собственный HTML-лист (`mm-sheet`, как PICK), а не системный chooser ОС.
   Список формируется из `BankInfo[]`, полученного от `PaymentOpener` (из
   встроенного справочника): установленные банки активны, остальные неактивны
   с видимой текстовой подсказкой «Приложение не установлено»; сортировка
   «установленные первыми». Пустой/нечитаемый справочник и действие «Моего
   банка нет в списке» копируют реквизит в буфер — внешнего перехода нет.
   ========================================================================= */

/**
 * Копирует реквизит в буфер обмена. Точка подстановки `window.__MM_CLIPBOARD__`
 * (как `__MM_SEED__`) — для сквозной проверки без реального буфера; вне неё используется
 * `navigator.clipboard`. Недоступность буфера не мешает показать подсказку (реквизит
 * пользователь может вставить вручную). Реквизит в логи не пишется (TM-N3).
 */
function copyRequisite(value) {
  const text = String(value ?? '');
  if (typeof window === 'undefined') return;
  if (typeof window.__MM_CLIPBOARD__ === 'function') {
    window.__MM_CLIPBOARD__(text);
    return;
  }
  try {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
    if (clipboard && typeof clipboard.writeText === 'function') {
      const result = clipboard.writeText(text);
      if (result && typeof result.catch === 'function') result.catch(() => {});
    }
  } catch {
    /* буфер недоступен — реквизит всё равно можно вставить вручную */
  }
}

/** Разметка строки банка в листе CHOOSE: имя + подсказка у неустановленных. [ТР-018, КП-019/023] */
function bankRowHtml(bank) {
  const installed = bank.installed === true;
  return `
      <li>
        <button class="mm-applist__item${installed ? '' : ' is-disabled'}" type="button"
                data-bank-pick="${escapeHtml(bank.id)}"${installed ? '' : ' disabled aria-disabled="true"'}>
          <span class="mm-applist__icon mm-applist__icon--bank"><svg class="b4-icon"><use href="#i-wallet"/></svg></span>
          <span class="mm-applist__name">
            <span>${escapeHtml(bank.name)}</span>
            ${installed ? '' : '<span class="mm-applist__hint">Приложение не установлено</span>'}
          </span>
        </button>
      </li>`;
}

/**
 * Открывает лист CHOOSE и добавляет его в `document.body`.
 *
 * @param {object} options
 * @param {Array<{id: string, name: string, installed: boolean}>} options.banks — список из справочника.
 * @param {(bankId: string) => void} [options.onPick] — выбор установленного банка.
 * @param {() => void} [options.onMissing] — «Моего банка нет в списке» / пустой справочник (копирование).
 * @returns {HTMLDialogElement} созданный диалог листа.
 */
function openBankSheet({ banks = [], onPick, onMissing } = {}) {
  const list = Array.isArray(banks) ? banks.slice() : [];
  // «Установленные первыми» (contracts §2) — устойчивая сортировка сохраняет порядок справочника.
  list.sort((a, b) => Number(b.installed === true) - Number(a.installed === true));

  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal mm-sheet';
  dialog.setAttribute('aria-labelledby', 'mm-bank-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-bank-title">Выберите банк</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p class="b4-small b4-muted">Банки из встроенного справочника приложения. Список работает офлайн.</p>
      <ul class="mm-applist mm-banklist" data-bank-list${list.length ? '' : ' hidden'}></ul>
      <div class="mm-empty" data-bank-empty${list.length ? ' hidden' : ''}>
        <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-wallet"/></svg></span>
        <p class="mm-empty__title">Список банков недоступен</p>
        <p class="mm-empty__text">Скопируйте реквизит и вставьте его в приложении своего банка.</p>
        <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-bank-copy>
          <svg class="b4-icon"><use href="#i-file"/></svg> Скопировать реквизит
        </button>
      </div>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--ghost b4-btn--block mm-bank-missing" type="button" data-bank-missing>
        Моего банка нет в списке
      </button>
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Отмена</button>
    </div>`;
  document.body.appendChild(dialog);

  const listEl = dialog.querySelector('[data-bank-list]');
  if (list.length) {
    listEl.innerHTML = list.map(bankRowHtml).join('');
  }

  const close = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  for (const button of dialog.querySelectorAll('[data-close]')) {
    button.addEventListener('click', close);
  }
  listEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-bank-pick]');
    if (!button || button.disabled) return;
    if (typeof onPick === 'function') onPick(button.dataset.bankPick);
    close();
  });
  const missing = () => {
    if (typeof onMissing === 'function') onMissing();
    close();
  };
  dialog.querySelector('[data-bank-missing]').addEventListener('click', missing);
  dialog.querySelector('[data-bank-copy]').addEventListener('click', missing);

  dialog.showModal();
  return dialog;
}

/** Подписи кнопок самопроверки нативного моста. [ИН-006, ДФ-002/003/004] */
const DIAG_LABELS = {
  openUrl: 'Переход',
  listInstalledApps: 'Список приложений',
  listBanks: 'Банки',
};

/** Текст ошибки из произвольного исключения (без стека). */
function errorText(error) {
  if (error && typeof error.message === 'string' && error.message) return error.message;
  return String(error);
}

/** «Сырое» значение для показа: JSON или строка, усечённая до разумной длины. */
function stringifyRaw(value) {
  let text;
  if (typeof value === 'string') {
    text = value;
  } else {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  }
  if (typeof text !== 'string') text = String(value);
  return text.length > 800 ? `${text.slice(0, 800)}…` : text;
}

/** Краткое «N шт · » для списков `.apps`/`.banks`/массива — чтобы видеть количество. */
function rawSummary(value) {
  const list = value && typeof value === 'object'
    ? (Array.isArray(value) ? value : value.apps || value.banks || null)
    : null;
  return Array.isArray(list) ? `${list.length} шт · ` : '';
}

/** Разметка снимка среды (`getPlatform`, `isNativePlatform`, `PluginHeaders`) для блока «Диагностика». */
function diagnosticsEnvMarkup(diagnostics) {
  let env = null;
  try {
    if (diagnostics && typeof diagnostics.environment === 'function') {
      env = diagnostics.environment();
    }
  } catch {
    env = null;
  }
  if (!env) return '<p class="b4-small b4-muted">Среда недоступна.</p>';
  const plugins = Array.isArray(env.pluginNames) && env.pluginNames.length
    ? env.pluginNames.join(', ')
    : '(нет)';
  return `
        <p class="mm-diag__line">платформа: <b data-diag-platform>${escapeHtml(String(env.platform))}</b></p>
        <p class="mm-diag__line">нативная платформа: <b data-diag-native>${env.native ? 'да' : 'нет'}</b></p>
        <p class="mm-diag__line">мост ExternalNavigation: <b data-diag-available>${env.available ? 'есть' : 'нет'}</b></p>
        <p class="mm-diag__line">PluginHeaders: <b data-diag-plugins>${escapeHtml(plugins)}</b></p>`;
}

/**
 * Выполняет выбранную самопроверку и пишет результат/ошибку в область вывода.
 * Любой сбой (в т.ч. самого объекта диагностики) остаётся текстом, без падения. [КП-шаг: самопроверка]
 */
async function runDiagnostic(diagnostics, action, output) {
  const label = DIAG_LABELS[action] || action;
  if (!output) return;
  if (!diagnostics || typeof diagnostics.call !== 'function') {
    output.textContent = `${label}: диагностика недоступна в этой сборке`;
    return;
  }
  output.textContent = `${label}: …выполняется…`;
  try {
    const result = await diagnostics.call(action);
    if (result && result.ok === true) {
      output.textContent = `${label}: ${rawSummary(result.value)}${stringifyRaw(result.value)}`;
    } else {
      output.textContent = `${label}: ошибка — ${(result && result.error) || 'неизвестная'}`;
    }
  } catch (error) {
    output.textContent = `${label}: ошибка — ${errorText(error)}`;
  }
}

/**
 * Открывает диалог «О приложении» (S1) с версией сборки и доступностью нативного моста.
 *
 * Версия/сборка приходят из композиции (`ctx.aboutBuild` → `App.getInfo()`); если нативный
 * слой недоступен (веб/предпросмотр), `info` = `null` и показывается fallback
 * «версия недоступна (web)» без падения. Строка диагностики моста — из
 * `Capacitor.PluginHeaders` (есть ли `ExternalNavigation`, ДФ-002/003/004).
 *
 * Блок «Диагностика» (ИН-006) даёт самопроверку прямо на устройстве без adb/Chrome:
 * показывает `platform`/`isNativePlatform`/`PluginHeaders` и кнопки, которые вызывают плагин
 * `ExternalNavigation` напрямую (`ctx.diagnostics`, `Capacitor.Plugins.*`) и выводят «сырой»
 * результат/ошибку. В web-предпросмотре плагина нет — показывается понятное сообщение.
 * Диалог — тот же компонент `b4-modal`, что и лист CHOOSE. [UI §3 S1]
 *
 * @param {object} [about]
 * @param {{name?: string, version?: string, build?: string}|null} [about.info] — данные сборки.
 * @param {boolean} [about.bridge] — доступен ли нативный мост `ExternalNavigation`.
 * @param {object|null} [about.diagnostics] — самопроверка (`createNativeDiagnostics()`).
 * @returns {HTMLDialogElement} созданный диалог.
 */
function openAboutDialog({ info = null, bridge = false, diagnostics = null } = {}) {
  const name = info && info.name ? String(info.name) : 'Money Mind';
  const versionLine = info && info.version
    ? `Версия ${escapeHtml(String(info.version))}`
      + (info.build ? ` (сборка ${escapeHtml(String(info.build))})` : '')
    : 'версия недоступна (web)';

  const dialog = document.createElement('dialog');
  dialog.className = 'b4-modal mm-about';
  dialog.setAttribute('aria-labelledby', 'mm-about-title');
  dialog.innerHTML = `
    <div class="b4-modal__head">
      <h2 class="b4-modal__title" id="mm-about-title">О приложении</h2>
      <button class="b4-btn b4-btn--ghost b4-btn--icon" type="button" data-close aria-label="Закрыть">
        <svg class="b4-icon"><use href="#i-close"/></svg>
      </button>
    </div>
    <div class="b4-modal__body">
      <p class="mm-about__name">${escapeHtml(name)}</p>
      <p class="mm-about__version" data-about-version>${versionLine}</p>
      <p class="b4-small b4-muted mm-about__bridge" data-about-bridge>Нативный мост: ${bridge ? 'есть' : 'нет'}</p>

      <!-- Самопроверка нативного моста прямо на устройстве (ИН-006, ДФ-002/003/004) -->
      <section class="mm-diag" aria-labelledby="mm-diag-title">
        <h3 class="mm-diag__title" id="mm-diag-title">Диагностика</h3>
        <p class="b4-small b4-muted">Проверка моста без adb и Chrome: кнопки вызывают плагин напрямую и показывают «сырой» ответ.</p>
        ${diagnosticsEnvMarkup(diagnostics)}
        <div class="mm-diag__actions">
          <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-diag="openUrl">Проверить переход</button>
          <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-diag="listInstalledApps">Проверить список приложений</button>
          <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-diag="listBanks">Проверить банки</button>
        </div>
        <pre class="mm-diag__output" data-diag-output aria-live="polite"></pre>
      </section>
    </div>
    <div class="b4-modal__foot">
      <button class="b4-btn b4-btn--secondary" type="button" data-close>Закрыть</button>
    </div>`;
  document.body.appendChild(dialog);

  const close = () => dialog.close();
  const output = dialog.querySelector('[data-diag-output]');
  dialog.addEventListener('click', async (event) => {
    const diagButton = event.target.closest('[data-diag]');
    if (diagButton) {
      event.preventDefault();
      await runDiagnostic(diagnostics, diagButton.dataset.diag, output);
      return;
    }
    if (event.target === dialog || event.target.closest('[data-close]')) close();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', () => dialog.remove());

  dialog.showModal();
  return dialog;
}

/** Каркас экрана S1: панель, блоки состояний, фильтр, список, кнопка создания. */
function screenMarkup(labels) {
  return `
    <section class="view" id="view-home" aria-label="Главный экран">
      <header class="app-bar">
        <span class="app-bar__title">Money Mind</span>
        <button class="b4-btn b4-btn--ghost b4-btn--icon mm-tip-below" type="button"
                data-tooltip="О приложении" aria-label="О приложении" data-about>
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

        <!-- Состояние: список [T-03..T-10]; фильтр по категориям (НК-003, ТР-006, КП-007) -->
        <div data-block="list" hidden data-hide-done="1">
          <div class="mm-month">
            <span class="mm-month__title">Счета за ${escapeHtml(labels.lower)}</span>
            <span class="mm-month__count" data-month-count></span>
          </div>
          <div class="mm-filter-row">
            <button class="b4-btn b4-btn--soft b4-btn--s mm-filter-toggle" type="button"
                    data-filter-toggle aria-expanded="false" aria-controls="mm-category-filter">
              <svg class="b4-icon"><use href="#i-funnel"/></svg> <span data-filter-toggle-text>Фильтр по категориям</span>
            </button>
            <button class="b4-btn b4-btn--soft b4-btn--s" type="button" data-go="categories"
                    aria-label="Управление категориями">
              <svg class="b4-icon"><use href="#i-grid"/></svg> Категории
            </button>
          </div>
          <div class="mm-filter" id="mm-category-filter" data-category-filter hidden
               role="group" aria-label="Фильтр счетов по категории">
            <span class="mm-filter__label"><svg class="b4-icon"><use href="#i-funnel"/></svg> Категория</span>
            <div class="mm-filter__chips" data-filter-chips></div>
          </div>
          <div class="mm-cards" data-cards></div>
          <button class="b4-btn b4-btn--soft b4-btn--block" type="button" data-toggle-done>
            <svg class="b4-icon"><use href="#i-check-circle"/></svg> <span data-toggle-text>Отобразить подтверждённые</span>
          </button>
          <p class="b4-small b4-muted" data-done-count aria-live="polite"></p>
          <!-- Пустой результат фильтра по категории (КП-007, краевое) -->
          <div class="mm-empty mm-filter-empty" data-filter-empty hidden>
            <span class="b4-icon-tile"><svg class="b4-icon b4-icon--24"><use href="#i-funnel"/></svg></span>
            <p class="mm-empty__title">Нет счетов с этой категорией</p>
            <p class="mm-empty__text">Измените фильтр или назначьте категорию счетам в форме счёта.</p>
            <button class="b4-btn b4-btn--secondary b4-btn--s" type="button" data-filter-reset>Показать все счета</button>
          </div>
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
 * @param {object} ctx — { period, monthView, confirmation, categories?, params }.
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
  const filterPanel = view.querySelector('[data-category-filter]');
  const filterToggle = view.querySelector('[data-filter-toggle]');
  const filterChips = view.querySelector('[data-filter-chips]');
  const filterEmpty = view.querySelector('[data-filter-empty]');
  const confirmDialog = createConfirmDialog();

  /** @type {Array<object>} */
  let occurrences = [];
  /** @type {Array<{id: string, name: string}>} */
  let categories = [];
  /** @type {Map<string, string>} */
  let categoryNames = new Map();
  let hideDone = true;         // подтверждённые скрыты по умолчанию [ТР-006, КП-008]
  let categoryFilter = null;   // null — «Все»; id категории; 'none' — без категории [РШ-010]
  let loading = true;
  let failed = false;

  /** Определяет состояние экрана по данным. [UI §4] */
  function stateOf() {
    if (loading) return 'loading';
    if (failed) return 'error';
    if (occurrences.length === 0 && categoryFilter === null) return 'empty';
    if (categoryFilter === null && hideDone && occurrences.every((occurrence) => occurrence.done)) {
      return 'all-done';
    }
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

  /** Перерисовывает чипы фильтра и подпись кнопки-переключателя. [РШ-003, КП-007, UI §6] */
  function renderFilter() {
    const items = [{ value: 'all', label: 'Все' }]
      .concat(categories.map((category) => ({ value: category.id, label: category.name })))
      .concat([{ value: 'none', label: 'Без категории' }]);
    filterChips.innerHTML = items.map((item) => {
      const active = (categoryFilter === null && item.value === 'all')
        || (categoryFilter !== null && categoryFilter === item.value);
      return `<button class="mm-chip${active ? ' is-active' : ''}" type="button"
                data-filter="${escapeHtml(item.value)}" aria-pressed="${active}">${escapeHtml(item.label)}</button>`;
    }).join('');

    let text = 'Фильтр по категориям';
    if (categoryFilter === 'none') text = 'Категория: Без категории';
    else if (categoryFilter !== null) {
      const category = categories.find((item) => item.id === categoryFilter);
      if (category) text = `Категория: ${category.name}`;
    }
    filterToggle.querySelector('[data-filter-toggle-text]').textContent = text;
    filterToggle.classList.toggle('is-active', categoryFilter !== null);
  }

  /** Отрисовывает текущее состояние. */
  function render() {
    const state = stateOf();
    for (const block of blocks) block.hidden = block.dataset.block !== state;

    if (state === 'list' || state === 'all-done') {
      if (state === 'list') {
        renderFilter();
        cardsHost.innerHTML = groupByDay(occurrences)
          .map((group) => dayGroupMarkup(group, categoryNames)).join('');
        monthCount.textContent = `${occurrences.length} `
          + plural(occurrences.length, 'счёт', 'счёта', 'счетов');
        filterEmpty.hidden = !(categoryFilter !== null && occurrences.length === 0);
      }
      syncToggle();
    }
  }

  /** Загружает вхождения периода через `MonthViewService` с текущим фильтром. [architecture §6.1] */
  async function load() {
    loading = true;
    failed = false;
    render();
    try {
      // Фильтр по категории — условие чтения представления (РШ-010); подтверждённые
      // включаются в выдачу, их видимость — режим экрана (hideDone). [КП-007]
      occurrences = await ctx.monthView.build(ctx.period, { hideDone: false }, categoryFilter);
    } catch {
      failed = true;
      occurrences = [];
    }
    loading = false;
    render();
  }

  /** Загружает список категорий пользователя для чипов и фильтра. [CategoryService.list] */
  async function loadCategories() {
    if (!ctx.categories || typeof ctx.categories.list !== 'function') {
      categories = [];
    } else {
      try {
        categories = await ctx.categories.list();
      } catch {
        categories = [];
      }
    }
    categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  }

  /** Тост подтверждения. [T-20, T-21] */
  function toast(type, title, text) {
    if (typeof window.b4Toast === 'function') window.b4Toast(type, title, text);
  }

  /** Вызывает `PaymentOpener.open` по типу; отсутствие сервиса/сбой → безопасный результат. */
  async function openPayment(method, value, options) {
    const opener = ctx.paymentOpener;
    if (!opener || typeof opener.open !== 'function') return { ok: false, reason: 'no-handler' };
    try {
      const result = await opener.open(method, value, options);
      return result && typeof result === 'object' ? result : { ok: false, reason: 'no-handler' };
    } catch {
      return { ok: false, reason: 'denied' };
    }
  }

  /** Краевое «способ не настроен»: тост и переход к форме счёта. [UI §3 S1, §5; ТР-015] */
  function payNotConfigured(id, title) {
    toast('warning', 'Способ оплаты не настроен',
      `У счёта «${title}» не задан способ оплаты. Откройте форму счёта и укажите способ.`);
    if (typeof window.mmApp !== 'undefined' && window.mmApp) window.mmApp.navigate('edit', { id });
  }

  /**
   * Тосты отказа внешнего перехода в банк (`no-handler`). [КП-022, КП-023, TM-N10]
   * Реквизит нативный слой уже положил в буфер (ADR-008) — подсказываем вставить вручную.
   */
  function bankNoHandler() {
    toast('error', 'Нет приложения, обрабатывающего переход',
      'Реквизит скопирован — вставьте его в приложении банка.');
  }

  /** «Моего банка нет в списке»/пустой справочник: копирование реквизита и подсказка (внешнего перехода нет). */
  function copyRequisiteAndNotify(value) {
    copyRequisite(value);
    toast('success', 'Реквизит скопирован', 'Вставьте его в приложении банка.');
  }

  /**
   * Кнопка-стрелка: открыть способ оплаты по типу счёта. [ТР-015…ТР-018, ТР-021/022, КП-016…КП-023]
   *
   * Действие однозначно определяется `paymentMethod`: link → системный браузер, app → приложение,
   * bank → `open('bank', value)` возвращает `choose` со списком банков из встроенного справочника —
   * открывается собственный лист CHOOSE (не системный chooser; ADR-008, DEF-01/DEF-05). Выбор банка
   * → `open('bank', value, {bankId})` выполняет внешний переход по пакету; нет обработчика →
   * тост с напоминанием о скопированном реквизите. Пустой реквизит → `not-configured`
   * (тост и форма счёта).
   */
  async function openPayMethod(method, value, id, title) {
    const result = await openPayment(method, value);
    if (result.ok === true) return;
    if (result.reason === 'choose') {
      // Список банков из справочника: установленные активны, остальные неактивны (КП-019/023).
      openBankSheet({
        banks: Array.isArray(result.options) ? result.options : [],
        onPick: (bankId) => openSelectedBank(value, bankId, id, title),
        onMissing: () => copyRequisiteAndNotify(value),
      });
      return;
    }
    if (result.reason === 'not-configured') {
      payNotConfigured(id, title);
      return;
    }
    if (method === 'bank') {
      bankNoHandler();
      return;
    }
    toast('error', 'Не удалось открыть способ оплаты',
      'На устройстве нет приложения, обрабатывающего этот переход.');
  }

  /** Внешний переход по выбранному банку (`open('bank', value, {bankId})`). [КП-022] */
  async function openSelectedBank(value, bankId, id, title) {
    const result = await openPayment('bank', value, { bankId });
    if (result.ok === true) return;
    if (result.reason === 'not-configured') {
      payNotConfigured(id, title);
      return;
    }
    bankNoHandler();
  }

  // Клики экрана: подтверждение, способ оплаты, фильтр, показ подтверждённых, создание.
  view.addEventListener('click', async (event) => {
    if (event.target.closest('[data-about]')) {
      event.preventDefault();
      let about = { info: null, bridge: false };
      try {
        if (typeof ctx.aboutBuild === 'function') about = await ctx.aboutBuild();
      } catch {
        about = { info: null, bridge: false };
      }
      openAboutDialog({ ...about, diagnostics: ctx.diagnostics });
      return;
    }

    const confirmButton = event.target.closest('[data-confirm]');
    if (confirmButton) {
      event.preventDefault();
      const card = confirmButton.closest('.mm-card');
      const id = card.dataset.id;
      const type = card.dataset.type;
      const amountMinor = Number(card.dataset.amountMinor);
      const title = card.querySelector('.mm-card__title').textContent;
      // D2: диалог с полем фактической суммы, предзаполненным плановой. [ТР-001, КП-001]
      const actualAmountMinor = await confirmDialog.open({ title, amountMinor });
      if (actualAmountMinor === null) return; // «Отмена» — счёт не меняется
      try {
        const result = await ctx.confirmation.confirm(id, ctx.period, actualAmountMinor);
        if (result && result.ok === false) {
          toast('error', 'Не удалось подтвердить', 'Проверьте сумму и повторите попытку.');
          return;
        }
        await load();
        const label = type === 'in' ? 'Получено' : 'Оплачено';
        const prefix = type === 'in' ? 'Получение подтверждено: ' : 'Оплата подтверждена: ';
        toast('success', `${label} · ${formatRub(actualAmountMinor)}`,
          `${prefix}${title} — фактическая сумма ${formatRub(actualAmountMinor)}.`);
      } catch {
        toast('error', 'Не удалось подтвердить', 'Повторите попытку.');
      }
      return;
    }

    const payJump = event.target.closest('[data-pay-jump]');
    if (payJump) {
      event.preventDefault();
      const card = payJump.closest('.mm-card');
      const title = card.querySelector('.mm-card__title').textContent;
      await openPayMethod(card.dataset.payMethod, card.dataset.payValue, card.dataset.id, title);
      return;
    }

    if (event.target.closest('[data-filter-toggle]')) {
      const willShow = filterPanel.hidden;
      filterPanel.hidden = !willShow;
      filterToggle.setAttribute('aria-expanded', String(willShow));
      if (willShow) {
        const active = filterPanel.querySelector('.mm-chip.is-active');
        if (active) active.focus();
      }
      return;
    }

    const filterChip = event.target.closest('[data-filter]');
    if (filterChip) {
      const value = filterChip.dataset.filter;
      categoryFilter = value === 'all' ? null : value;
      await load();
      return;
    }

    if (event.target.closest('[data-filter-reset]')) {
      categoryFilter = null;
      await load();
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
    if (openEdit) {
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

  await loadCategories();
  await load();
}
