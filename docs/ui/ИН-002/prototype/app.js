/* =========================================================================
   Прототип ИН-002 — интерактив.
   Переключение экранов и состояний, окно настроек (шестерёнка), пояснение
   режимов рядом с выбором, чек-бокс суммы, симуляция поверхностей уведомлений,
   подтверждение через диалог D2 ИН-004 (с фактической суммой); после подтверждения —
   прекращение напоминаний (cancelForAccount).
   Зависит от ds/ds.js (тема, закрытие диалогов по [data-close], тосты).
   ========================================================================= */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var homeView = $('#view-home');
  var notifsView = $('#view-notifs');
  var blocks = $$('#view-home [data-block]');

  var state = { screen: 'home', homeState: 'list', dir: 'out', date: 'plan' };

  /* ---------- Экраны ---------- */
  function showScreen(name) {
    state.screen = name;
    homeView.hidden = name !== 'home';
    notifsView.hidden = name !== 'notifs';
    $$('[data-show]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-show') === name);
    });
    if (name === 'notifs') renderNotifs();
  }

  /* ---------- Состояния главного ---------- */
  function showHomeState(name) {
    state.homeState = name;
    blocks.forEach(function (b) { b.hidden = b.getAttribute('data-block') !== name; });
    $$('[data-state]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-state') === name);
    });
  }

  /* ---------- Окно настроек (S2) ---------- */
  function currentMode(dir) {
    var r = $('input[name="mode-' + dir + '"]:checked');
    return r ? r.value : 'two';
  }

  function openSettings() { $('#dlg-settings').showModal(); }

  function saveSettings() {
    var input = $('[data-time-input]');
    var field = $('[data-time-field]');
    var ok = /^\d{2}:\d{2}$/.test(input.value);
    field.classList.toggle('is-error', !ok);
    if (!ok) return;
    $('#dlg-settings').close();
    toast('success', 'Настройки сохранены', 'Время напоминаний: ' + input.value + '. Режимы обновлены.');
    renderNotifs();
  }

  /* ---------- Тема прототипа (демонстрация палитры, не функция приложения) ---------- */
  function syncDemoTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    $$('[data-demo-theme]').forEach(function (b) {
      b.textContent = dark ? 'Тема прототипа: тёмная' : 'Тема прототипа: светлая';
      b.setAttribute('data-tooltip', 'Демонстрация палитры прототипа, а не настройка приложения');
      b.setAttribute('aria-label', 'Демонстрация темы прототипа');
    });
  }

  /* ---------- Уведомления (S4) ---------- */
  var TEXTS = {
    out: { plan: 'Счета не оплачены', mid: 'Счета не оплачены', due: 'Счета не оплачены',
           names: 'Интернет, Подписка', amount: 'Сумма: − 16 000 ₽' },
    in:  { plan: 'Вы получили поступления?', mid: 'Вы получили поступления?', due: 'Вы еще не получили?',
           names: 'Зарплата, Перевод от Ивана', amount: 'Сумма: + 67 000 ₽' }
  };

  function renderNotifs() {
    var granted = $('[data-permission-toggle]').checked;
    var mode = currentMode(state.dir);
    var off = mode === 'off';
    var showAmount = $('[data-setting-amount]').checked;

    $('[data-notif-perm-banner]').hidden = granted;
    $('[data-notif-off]').hidden = !off;
    $('[data-notifs]').hidden = !granted || off;
    if (!granted || off) return;

    var t = TEXTS[state.dir][state.date];
    $$('[data-ncard-title]').forEach(function (el) { el.textContent = t; });
    $$('[data-ncard-names]').forEach(function (el) { el.textContent = TEXTS[state.dir].names; });
    $$('[data-ncard-amount]').forEach(function (el) { el.hidden = !showAmount; el.textContent = TEXTS[state.dir].amount; });
    $$('[data-ncard-hidden]').forEach(function (el) { el.hidden = showAmount; });
  }

  /* ---------- Подтверждение — через диалог D2 (переиспользуется из ИН-004, ЗД-008) ----------
     Кнопка на карточке открывает существующий диалог подтверждения с полем фактической суммы
     (D2, без изменений из ИН-004). После «Подтвердить» карточка становится серой, напоминания
     по счёту прекращаются (в приложении вызывается NotificationScheduler.cancelForAccount).
     Обратная связь — состояние карточки (серая + метка) и невизуальное объявление для
     вспомогательных технологий; видимый тост убран (H4a-r2, замечание 5). */
  var confirmDialog = $('#dlg-confirm');
  var confirmInput = confirmDialog ? $('[data-confirm-amount]', confirmDialog) : null;
  var confirmField = confirmDialog ? $('[data-confirm-field]', confirmDialog) : null;
  var confirmHint = confirmDialog ? $('[data-confirm-hint]', confirmDialog) : null;
  var AMOUNT_HINT = 'Поле предзаполнено плановой суммой счёта. При необходимости укажите фактическую сумму.';
  var pendingCard = null;

  function setConfirmError(bad) {
    if (!confirmField) return;
    confirmField.classList.toggle('is-error', bad);
    confirmInput.setAttribute('aria-invalid', String(bad));
    confirmHint.textContent = bad ? 'Укажите сумму в рублях' : AMOUNT_HINT;
    if (bad) confirmInput.focus();
  }

  function readAmountValid() {
    var raw = String(confirmInput.value).trim().replace(',', '.');
    if (!raw) return false;
    var rubles = Number(raw);
    return isFinite(rubles) && rubles >= 0;
  }

  /* Открывает диалог D2: заголовок со счётом, поле предзаполнено плановой суммой. */
  function openConfirm(card) {
    pendingCard = card;
    var titleEl = card.querySelector('.mm-card__title');
    var amountMinor = Number(card.getAttribute('data-amount-minor')) || 0;
    $('[data-confirm-card]', confirmDialog).textContent = 'Счёт «' + (titleEl ? titleEl.textContent : '') + '»';
    confirmInput.value = String(amountMinor / 100);
    setConfirmError(false);
    confirmDialog.showModal();
    confirmInput.focus();
  }

  /* Закрывает диалог; при confirmed=true применяет подтверждение к счёту. */
  function settleConfirm(confirmed) {
    var card = pendingCard;
    pendingCard = null;
    if (confirmDialog.open) confirmDialog.close();
    if (confirmed && card) applyConfirm(card);
  }

  /* Применяет подтверждение: карточка серая, напоминания прекращаются (cancelForAccount). */
  function applyConfirm(card) {
    var type = card.getAttribute('data-type');
    card.setAttribute('data-done', '1');
    card.classList.remove('mm-card--highlight');
    var live = $('[data-confirm-live]');
    if (live) {
      live.textContent = (type === 'in' ? 'Получение подтверждено' : 'Оплата подтверждена')
        + '. Напоминания по этому счёту прекращаются.';
    }
  }

  if (confirmDialog) {
    confirmDialog.addEventListener('click', function (event) {
      if (event.target === confirmDialog) { settleConfirm(false); return; }
      if (event.target.closest('[data-confirm-close]')) { settleConfirm(false); return; }
      if (event.target.closest('[data-confirm-ok]')) {
        if (!readAmountValid()) { setConfirmError(true); return; }
        settleConfirm(true);
      }
    });
    confirmInput.addEventListener('input', function () {
      if (confirmField.classList.contains('is-error')) setConfirmError(false);
    });
    confirmDialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      settleConfirm(false);
    });
    /* Закрытие диалога (Esc, клик по фону, системное) без подтверждения — счёт не меняется. */
    confirmDialog.addEventListener('close', function () { pendingCard = null; });
  }

  /* ---------- Тост ---------- */
  function toast(type, title, text) {
    if (typeof window.b4Toast === 'function') window.b4Toast(type, title, text);
  }

  /* ---------- Обработчики демо-панели ---------- */
  document.addEventListener('click', function (event) {
    var el;

    if ((el = event.target.closest('[data-show]'))) { showScreen(el.getAttribute('data-show')); return; }
    if ((el = event.target.closest('[data-state]'))) { showHomeState(el.getAttribute('data-state')); return; }
    if (event.target.closest('[data-open-settings]')) { openSettings(); return; }
    if (event.target.closest('[data-demo-theme]')) {
      var root = document.documentElement;
      root.setAttribute('data-theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
      syncDemoTheme(); return;
    }
    if (event.target.closest('[data-save-settings]')) { saveSettings(); return; }

    if ((el = event.target.closest('[data-dir]'))) {
      state.dir = el.getAttribute('data-dir');
      $$('[data-dir]').forEach(function (b) { b.classList.toggle('is-active', b === el); });
      renderNotifs(); return;
    }
    if ((el = event.target.closest('[data-date]'))) {
      state.date = el.getAttribute('data-date');
      $$('[data-date]').forEach(function (b) { b.classList.toggle('is-active', b === el); });
      renderNotifs(); return;
    }
    if (event.target.closest('[data-amount-toggle]')) {
      var on = $('[data-amount-toggle]').checked;
      $('[data-setting-amount]').checked = on;
      renderNotifs(); return;
    }
    if (event.target.closest('[data-permission-toggle]')) { renderNotifs(); return; }
    if (event.target.closest('[data-setting-amount]')) {
      $('[data-amount-toggle]').checked = $('[data-setting-amount]').checked;
      return;
    }

    if (event.target.closest('[data-retry]')) { showHomeState('list'); return; }
    if (event.target.closest('[data-toggle-done]')) {
      var listBlock = $('[data-block="list"]');
      var hide = listBlock.getAttribute('data-hide-done') !== '0';
      listBlock.setAttribute('data-hide-done', hide ? '0' : '1');
      $$('[data-toggle-text]').forEach(function (t) { t.textContent = hide ? 'Скрыть подтверждённые' : 'Показать подтверждённые'; });
      return;
    }

    if (event.target.closest('[data-open-from-notif]')) {
      showScreen('home');
      showHomeState('list');
      var first = $('#view-home .mm-card[data-done="0"]');
      if (first) { first.classList.add('mm-card--highlight'); first.scrollIntoView({ block: 'center' }); }
      return;
    }

    var confirmBtn = event.target.closest('[data-confirm]');
    if (confirmBtn) { openConfirm(confirmBtn.closest('.mm-card')); return; }

    // Клик по карточке — открытие редактирования (в прототипе: пояснение).
    var openEdit = event.target.closest('[data-open-edit]');
    if (openEdit) { toast('info', 'Карточка счёта', 'В приложении открывается форма счёта (ИН-001/ИН-004).'); return; }
  });

  /* Клавиатура: Enter/Space на уведомлении, открываемом тапом (H4a-r2, замечания 6–7). */
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var open = event.target.closest('[data-open-from-notif]');
    if (!open) return;
    event.preventDefault();
    open.click();
  });

  /* ---------- Инициализация ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    showScreen('home');
    showHomeState('list');
    // В прототипе показаны все цветовые состояния, поэтому подтверждённые не скрыты.
    $('[data-block="list"]').setAttribute('data-hide-done', '0');
    renderNotifs();
    syncDemoTheme();
  });
})();
