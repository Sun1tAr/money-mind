/* =========================================================================
   ИН-003 «Money Mind» — интерактив прототипа (vanilla, без зависимостей).
   Наследует ИН-001 и добавляет четыре правки:
   • НК-001 брендинг — статическая витрина launcher (только HTML/CSS);
   • НК-004 порядок в дне — статический порядок в списке (доход выше расхода);
   • НК-005 системная «назад» — обработчик mmBack() для S1–S4, D1;
   • НК-008 подписи дат — переключение подписей по типу счёта в S2/S3.
   Тексты — из UI-спецификации ИН-003.
   ========================================================================= */
(function () {
  'use strict';

  /* Иконки: инлайним спрайт ДС, чтобы <use href="#i-*"> работал в любом браузере */
  fetch('ds/assets/icons.svg')
    .then(function (r) { return r.text(); })
    .then(function (svg) {
      var host = document.createElement('div');
      host.style.display = 'none';
      host.setAttribute('aria-hidden', 'true');
      host.innerHTML = svg;
      document.body.insertBefore(host, document.body.firstChild);
    })
    .catch(function () { /* иконки необязательны для работы прототипа */ });

  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (s, c) { return (c || document).querySelector(s); };
    var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

    /* ---------- Навигация по экранам ---------- */
    var onCreate = { home: null }; // функция, вызываемая при показе экрана
    function show(viewId) {
      $$('.view').forEach(function (v) { v.hidden = v.id !== viewId; });
      $$('[data-nav]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.nav === viewId); });
      var v = document.getElementById(viewId);
      if (v) v.scrollTop = 0;
    }
    $$('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function () { show(b.dataset.nav); });
    });
    window.mmShow = show;

    /* ---------- Состояния главного экрана ---------- */
    var home = document.getElementById('view-home');
    function setHomeState(state) {
      home.dataset.state = state;
      $$('[data-state-btn]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.stateBtn === state); });
      $$('[data-block]', home).forEach(function (el) { el.hidden = el.dataset.block !== state; });
      if (state === 'empty') home.dataset.hideDone = '0';
    }
    $$('[data-state-btn]').forEach(function (b) {
      b.addEventListener('click', function () { setHomeState(b.dataset.stateBtn); });
    });
    setHomeState('list');

    /* ---------- Показ/скрытие подтверждённых ---------- */
    function syncToggleLabel() {
      var hidden = home.dataset.hideDone === '1';
      $$('[data-toggle-done]', home).forEach(function (b) {
        b.querySelector('[data-toggle-text]').textContent = hidden ? 'Отобразить подтверждённые' : 'Скрыть подтверждённые';
        b.querySelector('use').setAttribute('href', hidden ? '#i-check-circle' : '#i-close');
      });
      var visible = $$('.mm-card[data-done="1"]', home).filter(function (c) { return !c.hidden; }).length;
      var counter = $('[data-done-count]', home);
      if (counter) counter.textContent = visible ? ('Показано подтверждённых: ' + visible) : '';
      syncDayHeadings();
    }
    home.dataset.hideDone = '1';
    $$('[data-toggle-done]', home).forEach(function (b) {
      b.addEventListener('click', function () {
        home.dataset.hideDone = home.dataset.hideDone === '1' ? '0' : '1';
        syncToggleLabel();
      });
    });
    syncToggleLabel();

    /* ---------- Подтверждение счёта (круглая кнопка справа) ---------- */
    $$('[data-confirm]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var card = btn.closest('.mm-card');
        var title = $('.mm-card__title', card).textContent;
        card.dataset.done = '1';
        var badge = $('.mm-done-badge', card);
        if (badge) badge.textContent = card.dataset.type === 'in' ? 'Получено' : 'Оплачено';
        window.b4Toast && window.b4Toast(
          'success',
          'Готово',
          (card.dataset.type === 'in' ? 'Получение подтверждено: ' : 'Оплата подтверждена: ') + title
        );
        syncToggleLabel();
      });
    });

    /* ---------- Создание счёта ---------- */
    var createForm = document.getElementById('form-create');
    if (createForm) {
      createForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (validateForm(createForm)) {
          var btn = $('[type="submit"]', createForm);
          btn.classList.add('is-loading');
          setTimeout(function () {
            btn.classList.remove('is-loading');
            createForm.reset();
            show('view-success-create');
            window.b4Toast && window.b4Toast('success', 'Счёт сохранён', 'Счёт добавлен и будет повторяться каждый месяц.');
          }, 700);
        }
      });
    }

    /* ---------- Редактирование счёта ---------- */
    var editForm = document.getElementById('form-edit');
    if (editForm) {
      editForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (validateForm(editForm)) {
          var btn = $('[type="submit"]', editForm);
          btn.classList.add('is-loading');
          setTimeout(function () {
            btn.classList.remove('is-loading');
            show('view-home');
            window.b4Toast && window.b4Toast('success', 'Изменения сохранены', 'Карточка счёта обновлена.');
          }, 700);
        }
      });
      var delBtn = $('[data-delete]', editForm);
      if (delBtn) delBtn.addEventListener('click', function () { $('#dlg-delete').showModal(); });
    }

    /* ---------- Диалог удаления ---------- */
    var dlg = document.getElementById('dlg-delete');
    if (dlg) {
      $$('[data-close]', dlg).forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
      var ok = $('[data-confirm-delete]', dlg);
      if (ok) ok.addEventListener('click', function () {
        dlg.close();
        show('view-home');
        window.b4Toast && window.b4Toast('warning', 'Счёт удалён', 'Счёт удалён с устройства.');
      });
    }

    /* ---------- Валидация форм (тексты из спецификации) ----------
       Обязательность — по атрибуту required (замечание H4a №5: необязательные
       поля «ссылка»/«описание» не блокируют сохранение). Диапазон — по min/max. */
    function validateForm(form) {
      var ok = true;
      $$('.b4-field', form).forEach(function (field) {
        var input = $('input:not([type="radio"]), textarea, select', field);
        if (!input) return; // группа радиокнопок «Тип счёта» — значение выбрано всегда
        var hint = $('.b4-hint', field);
        var value = input.value.trim();
        var bad = false;
        var msg = input.dataset.errMsg || 'Заполните поле';
        if (input.required && !value) { bad = true; }
        if (!bad && value && input.type === 'number') {
          var n = parseFloat(value);
          var min = input.min !== '' ? parseFloat(input.min) : -Infinity;
          var max = input.max !== '' ? parseFloat(input.max) : Infinity;
          if (isNaN(n) || n < min || n > max) bad = true;
        }
        input.dataset.invalid = bad ? '1' : '0';
        field.classList.toggle('is-error', bad);
        field.classList.toggle('is-success', !bad && !!value && input.type !== 'radio');
        if (bad) ok = false;
        if (hint) {
          if (bad) {
            if (!hint.dataset.base) hint.dataset.base = hint.textContent;
            hint.textContent = msg;
          } else if (hint.dataset.base) {
            hint.textContent = hint.dataset.base;
          }
        }
        input.setAttribute('aria-invalid', String(bad));
      });
      var out = $('[data-form-result]', form);
      if (!ok && out) {
        out.hidden = false;
        out.innerHTML = '<div class="b4-alert b4-alert--error" role="alert">' +
          '<svg class="b4-icon"><use href="#i-s-error"/></svg>' +
          '<div class="b4-alert__body"><div class="b4-alert__title">Не удалось сохранить</div>' +
          '<div class="b4-alert__text">Проверьте поля, отмеченные красным, и попробуйте снова.</div></div></div>';
      } else if (out) {
        out.hidden = true; out.innerHTML = '';
      }
      return ok;
    }

    /* ---------- Числа месяца: строго 1..31 (замечание H4a №2) ---------- */
    $$('[data-day-input]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var digits = inp.value.replace(/\D/g, '').slice(0, 2);
        if (digits !== '' && parseInt(digits, 10) > 31) digits = '31';
        if (digits === '0') digits = '';
        inp.value = digits;
      });
    });

    /* ---------- Даты на карточке: «день + сокращённый месяц» (замечание H4a №3) ----------
       Замечание H4a-r2 №2: если число крайней даты меньше планируемой, крайняя
       относится к следующему месяцу (напр. планируемая 28 ноя, крайняя 5 дек).
       У крайней даты указан data-plan — число планируемой даты той же карточки. */
    var MONTHS_ABBR = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    var BASE_MONTH = 10; // ноябрь (0-based) — месяц списка (демо)
    $$('[data-date]').forEach(function (el) {
      var day = parseInt(el.dataset.date, 10);
      var plan = parseInt(el.dataset.plan, 10);
      var month = BASE_MONTH + (!isNaN(plan) && day < plan ? 1 : 0);
      el.textContent = day + ' ' + MONTHS_ABBR[((month % 12) + 12) % 12];
    });

    /* Перепроверка поля после исправления */
    $$('.b4-field input:not([type="radio"]), .b4-field textarea, .b4-field select').forEach(function (i) {
      i.addEventListener('input', function () {
        var f = i.closest('.b4-field');
        if (f && f.classList.contains('is-error')) validateForm(i.closest('form'));
      });
    });

    /* ---------- Кнопки-заглушки в списках ---------- */
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.go); }); });

    /* ==================== ИН-003: правки поверх ИН-001 ==================== */

    /* ---------- НК-008. Подписи полей даты по типу счёта ----------
       У счёта-дохода — «…поступления», у расхода — «…оплаты».
       Поля plan_day/due_day не меняются — меняется только подпись. */
    var DATE_LABELS = {
      in:  { plan: 'Планируемая дата поступления (число месяца)', due: 'Крайняя дата поступления (число месяца)' },
      out: { plan: 'Планируемая дата оплаты (число месяца)',      due: 'Крайняя дата оплаты (число месяца)' }
    };
    function syncDateLabels(form) {
      if (!form) return;
      var checked = $('input[name="type"]:checked', form);
      var type = checked ? checked.value : 'out';
      var set = DATE_LABELS[type] || DATE_LABELS.out;
      $$('[data-date-label="plan"]', form).forEach(function (el) { el.textContent = set.plan; });
      $$('[data-date-label="due"]', form).forEach(function (el) { el.textContent = set.due; });
    }
    ['form-create', 'form-edit'].forEach(function (id) {
      var form = document.getElementById(id);
      if (!form) return;
      $$('input[name="type"]', form).forEach(function (r) {
        r.addEventListener('change', function () { syncDateLabels(form); });
      });
      syncDateLabels(form); // начальное состояние: создание — «Доход», редактирование — «Расход»
    });

    /* ---------- НК-005. Системная кнопка «назад» на всех экранах S1–S4, D1 ----------
       На устройстве ту же роль играет аппаратная/жестовая кнопка ОС.
       Здесь она смоделирована кнопкой в системной панели телефона. */
    function activeView() {
      var v = $$('.view').filter(function (el) { return !el.hidden; })[0];
      return v ? v.id : 'view-home';
    }
    var backLog = document.getElementById('back-log');
    function updateBackLog() {
      if (!backLog) return;
      var name = { 'view-home': 'S1', 'view-create': 'S2', 'view-edit': 'S3', 'view-success-create': 'S4', 'view-categories': 'S5', 'view-browser': 'BR', 'view-app-launch': 'AP', 'view-bank-app': 'BA', 'view-closed': 'закрыто' };
      backLog.textContent = name[activeView()] || 'S1';
    }
    function mmBack() {
      var dlgEl = document.getElementById('dlg-delete');
      if (dlgEl && dlgEl.open) {            // D1: закрыть диалог, остаться на S3
        dlgEl.close();
        window.b4Toast && window.b4Toast('info', 'Диалог закрыт', 'Приложение не закрыто — вы остаётесь на экране счёта.');
        updateBackLog();
        return;
      }
      var v = activeView();
      if (v === 'view-home') {              // S1: «назад» закрывает приложение, без тоста (ДФ-002)
        show('view-closed');
        try { window.close(); } catch (e) {}
      } else if (v === 'view-closed') {     // приложение уже закрыто — ничего не делаем
        /* no-op */
      } else {                              // S2/S3/S4 → предыдущий экран (главный)
        show('view-home');
      }
      updateBackLog();
    }
    window.mmBack = mmBack;
    var sysBack = document.getElementById('sys-back');
    if (sysBack) sysBack.addEventListener('click', mmBack);
    var navBack = document.getElementById('nav-sys-back');
    if (navBack) navBack.addEventListener('click', mmBack);
    var sysHome = document.getElementById('sys-home');
    if (sysHome) sysHome.addEventListener('click', function () { show('view-home'); updateBackLog(); });

    /* Аппаратная/браузерная кнопка «назад» на устройстве — тот же обработчик.
       Ведём историю по экранам, чтобы popstate не закрывал вкладку. */
    var _origShow = show;
    show = function (viewId) {
      _origShow(viewId);
      try { history.pushState({ mm: viewId }, ''); } catch (e) {}
      updateBackLog();
    };
    try {
      history.replaceState({ mm: 'view-home' }, '');
      window.addEventListener('popstate', function () {
        var current = activeView();
        if (current === 'view-closed') { return; }  // приложение закрыто — не возвращаемся в него
        if (current !== 'view-home') {
          _origShow('view-home');           // без pushState — не плодим записи истории
        } else {
          history.pushState({ mm: 'view-home' }, ''); // S1: не выпускаем из приложения
        }
        updateBackLog();
      });
    } catch (e) { /* history недоступна — необязательно */ }
    window.mmShow = show;
    updateBackLog();

    /* ---------- НК-004. Заголовки дней (r4) ----------
       Над каждой группой карточек одного дня — заголовок с датой дня
       (месяц целым словом: «5 ноября»). Заголовок скрыт, если все карточки
       этого дня скрыты (подтверждённые при выключенном показе). */
    function syncDayHeadings() {
      var hideDone = home.dataset.hideDone === '1';
      var allCards = $$('.mm-card', home);
      $$('[data-day-heading]', home).forEach(function (h) {
        var day = h.dataset.dayHeading;
        var anyVisible = allCards.some(function (c) {
          return c.dataset.day === day && !(c.dataset.done === '1' && hideDone);
        });
        h.hidden = !anyVisible;
      });
    }
    window.mmSyncDayHeadings = syncDayHeadings;

    /* ---------- НК-004. Порядок в дне: доход выше расхода ----------
       Стабильная проверка: в пределах одного дня (data-day) карточки типа
       «доход» (data-order=1) стоят выше карточек «расход» (data-order=2).
       Модель данных и порядок дней по дате не меняются. */
    var listBlock = $('[data-block="list"]', home);
    if (listBlock) {
      var cards = $$('.mm-card', listBlock);
      var prevDay = null, prevOrder = 0, sortedOk = true;
      cards.forEach(function (c) {
        var day = parseInt(c.dataset.day, 10);
        var order = parseInt(c.dataset.order || '0', 10);
        if (day === prevDay && order < prevOrder) sortedOk = false;
        prevDay = day; prevOrder = order;
      });
      if (!sortedOk) console.warn('ИН-003: нарушен порядок «доход выше расхода» в одном дне');
    }

    /* =========================================================================
       ИН-004 «Money Mind» — четыре правки поверх ИН-001/ИН-003:
       • НК-002 — диалог подтверждения счёта с полем суммы (предзаполнение плановой);
       • НК-003 — категория на счёт и фильтр по категориям;
       • НК-006 — поле «способ оплаты»: переключатель трёх режимов; переход с карточки;
       • НК-007 — скрытие способа оплаты у доходов (входящих).
       Тексты — из UI-спецификации ИН-004.
       ========================================================================= */

    /* ---------- Форматирование суммы ---------- */
    function fmtRub(n) {
      var s = (Math.round(n * 100) / 100).toLocaleString('ru-RU');
      return s + ' ₽';
    }

    /* ---------- НК-006. Переключатель режимов способа оплаты ----------
       ТР-007…ТР-010, КП-008…КП-011: активен ровно один режим из трёх. */
    function syncPayMode(field) {
      if (!field) return;
      var checked = field.querySelector('input[name="pay"]:checked');
      var mode = checked ? checked.value : 'link';
      $$('[data-pay-input]', field).forEach(function (el) {
        el.hidden = el.dataset.payInput !== mode;
      });
    }

    /* ---------- НК-007. Скрытие способа оплаты у доходов ----------
       ТР-012, ТР-013, КП-013, КП-014. */
    function syncPayVisibility(form) {
      if (!form) return;
      var payField = $('[data-pay-field]', form);
      if (!payField) return;
      var checked = form.querySelector('input[name="type"]:checked');
      var isIncome = !!checked && checked.value === 'in';
      payField.hidden = isIncome;
    }

    ['form-create', 'form-edit'].forEach(function (id) {
      var form = document.getElementById(id);
      if (!form) return;
      var payField = $('[data-pay-field]', form);
      if (payField) {
        $$('input[name="pay"]', payField).forEach(function (r) {
          r.addEventListener('change', function () { syncPayMode(payField); });
        });
        syncPayMode(payField);
      }
      $$('input[name="type"]', form).forEach(function (r) {
        r.addEventListener('change', function () { syncPayVisibility(form); });
      });
      syncPayVisibility(form);
    });

    /* ---------- НК-002. Диалог подтверждения счёта с суммой ----------
       ТР-001…ТР-003, КП-001…КП-004. Круглая кнопка на карточке открывает диалог. */
    var confirmDlg = document.getElementById('dlg-confirm');
    var pendingCard = null;
    function openConfirm(card) {
      if (!confirmDlg) return;
      pendingCard = card;
      var title = $('.mm-card__title', card).textContent;
      var amount = card.dataset.amount || '';
      $('[data-confirm-card]', confirmDlg).textContent = 'Счёт «' + title + '»';
      $('[data-confirm-amount]', confirmDlg).value = amount; /* предзаполнение плановой суммой */
      confirmDlg.showModal();
    }
    if (confirmDlg) {
      $$('[data-close]', confirmDlg).forEach(function (b) {
        b.addEventListener('click', function () { confirmDlg.close(); });
      });
      var confirmOk = $('[data-confirm-ok]', confirmDlg);
      if (confirmOk) confirmOk.addEventListener('click', function () {
        var input = $('[data-confirm-amount]', confirmDlg);
        var field = input.closest('.b4-field');
        var v = input.value.trim();
        var n = parseFloat(v);
        var bad = !v || isNaN(n) || n < 0;
        field.classList.toggle('is-error', bad);
        input.setAttribute('aria-invalid', String(bad));
        if (bad) { input.focus(); return; }
        var card = pendingCard;
        confirmDlg.close();
        if (!card) return;
        card.dataset.done = '1';
        var label = card.dataset.type === 'in' ? 'Получено' : 'Оплачено';
        var badge = $('.mm-done-badge', card);
        if (badge) badge.textContent = label;
        var title = $('.mm-card__title', card).textContent;
        window.b4Toast && window.b4Toast('success', label + ' · ' + fmtRub(n),
          (card.dataset.type === 'in' ? 'Получение подтверждено: ' : 'Оплата подтверждена: ')
          + title + ' — фактическая сумма ' + fmtRub(n) + '.');
        syncToggleLabel();
        applyCategoryFilter();
      });
    }

    /* Перехват круглой кнопки: клонируем узел, чтобы снять прежний обработчик ИН-001
       (мгновенное подтверждение) и открыть диалог D2. */
    $$('[data-confirm]').forEach(function (btn) {
      var clone = btn.cloneNode(true);
      btn.parentNode.replaceChild(clone, btn);
      clone.addEventListener('click', function (e) {
        e.stopPropagation();
        openConfirm(clone.closest('.mm-card'));
      });
    });

    /* =========================================================================
       ИН-006 «Money Mind» — четыре правки поверх ИН-001/ИН-003/ИН-004:
       • НК-014 — открытие способа оплаты по кнопке-стрелке по типу счёта;
       • НК-011 — выбор приложения в режиме «Приложение» (системный список, Q001);
       • НК-012 — управление категориями: переименование и удаление (Q003);
       • НК-013 — внешний переход в приложение банка (системный выбор, Q002).
       НК-010 (e2e в CI) UI не затрагивает.
       Тексты — из UI-спецификации ИН-006.
       ========================================================================= */

    /* ---------- НК-014/НК-013. Открытие способа оплаты с карточки ----------
       ТР-015…ТР-018, КП-016…КП-019: действие определяется типом способа оплаты.
       Ссылка → BR (браузер); приложение → AP (запуск приложения); банк → CHOOSE
       (системный выбор приложения банка). Механизм deep link/intent — архитектура
       ИН-006; здесь имитируется внешними экранами. */
    function openBrowser(url) {
      $('[data-browser-url]').textContent = url;
      $('[data-browser-host]').textContent = url.replace(/^https?:\/\//, '').split('/')[0];
      show('view-browser');
    }
    function openApp(name) {
      $('[data-app-launch-name]').textContent = name;
      $('[data-app-launch-sub]').textContent = name;
      show('view-app-launch');
    }
    function openBankApp(name) {
      $('[data-bank-app-name]').textContent = name;
      $('[data-bank-app-sub]').textContent = name;
      show('view-bank-app');
    }
    function openPayNotSet(title) {
      window.b4Toast && window.b4Toast('warning', 'Способ оплаты не настроен',
        'У счёта «' + title + '» не задан способ оплаты. Откройте форму счёта и укажите способ.');
      show('view-edit');
    }

    /* CHOOSE — собственный лист со списком банков из встроенного справочника (ADR-008).
       Установленные банки активны (тап → BA); остальные неактивны с видимой подсказкой
       «Приложение не установлено». «Моего банка нет в списке» и пустое состояние → копирование
       реквизита (внешнего перехода нет). Системный chooser ОС не используется. */
    var bankDlg = document.getElementById('dlg-bank-chooser');
    var bankLoading = bankDlg ? $('[data-bank-loading]', bankDlg) : null;
    var bankList = bankDlg ? $('[data-bank-list]', bankDlg) : null;
    var bankEmpty = bankDlg ? $('[data-bank-empty]', bankDlg) : null;
    var bankRequisite = '';
    var bankLoadTimer = null;

    function bankShowState(state) {
      if (bankLoading) bankLoading.hidden = state !== 'loading';
      if (bankList) bankList.hidden = state !== 'list';
      if (bankEmpty) bankEmpty.hidden = state !== 'empty';
    }
    function copyRequisite() {
      if (bankRequisite && navigator.clipboard) {
        try { navigator.clipboard.writeText(bankRequisite); } catch (e) { /* буфер недоступен — необязательно */ }
      }
      if (bankDlg && bankDlg.open) bankDlg.close();
      window.b4Toast && window.b4Toast('info', 'Реквизит скопирован',
        'Реквизит скопирован — вставьте его в приложении банка.');
    }
    function openBankChooser(value) {
      bankRequisite = value || '';
      bankShowState('loading');
      if (bankDlg && !bankDlg.open) bankDlg.showModal();
      if (bankLoadTimer) clearTimeout(bankLoadTimer);
      bankLoadTimer = setTimeout(function () { bankShowState('list'); }, 650);
    }

    $$('[data-pay-jump]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var card = btn.closest('.mm-card');
        var mode = card.dataset.pay;
        var title = $('.mm-card__title', card).textContent;
        if (mode === 'link') {
          openBrowser(card.dataset.payValue || 'https://example.ru/pay/arenda');
        } else if (mode === 'app') {
          openApp(card.dataset.payApp || 'Кошелёк');
        } else if (mode === 'bank') {
          openBankChooser(card.dataset.payValue || '');
        } else {
          openPayNotSet(title);
        }
      });
    });

    if (bankDlg) {
      $$('[data-close]', bankDlg).forEach(function (b) { b.addEventListener('click', function () { bankDlg.close(); }); });
      $$('[data-bank-pick]', bankDlg).forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.disabled || b.getAttribute('aria-disabled') === 'true') return; // неактивный банк
          var name = b.dataset.bankPick;
          if (bankRequisite && navigator.clipboard) { try { navigator.clipboard.writeText(bankRequisite); } catch (e) {} }
          bankDlg.close();
          openBankApp(name);
        });
      });
      $$('[data-bank-copy]', bankDlg).forEach(function (b) { b.addEventListener('click', copyRequisite); });
      $$('[data-bank-state]', bankDlg).forEach(function (b) {
        b.addEventListener('click', function () { bankShowState(b.dataset.bankState); });
      });
      var bankNoHandler = $('[data-bank-nohandler]', bankDlg);
      if (bankNoHandler) bankNoHandler.addEventListener('click', function () {
        if (bankRequisite && navigator.clipboard) { try { navigator.clipboard.writeText(bankRequisite); } catch (e) {} }
        bankDlg.close();
        show('view-home');
        window.b4Toast && window.b4Toast('warning', 'Нет приложения, обрабатывающего переход',
          'Нет приложения, обрабатывающего переход. Реквизит скопирован — вставьте его в приложении банка.');
      });
    }

    /* ---------- НК-011. Выбор приложения в режиме «Приложение» ----------
       ТР-019, ТР-020, КП-020, КП-021: список приложений предоставляет система (Q001);
       собственного справочника приложений нет. */
    var pickDlg = document.getElementById('dlg-app-picker');
    var pickTargetForm = null;
    var appList = pickDlg ? $('[data-app-list]', pickDlg) : null;
    var appEmpty = pickDlg ? $('[data-app-empty]', pickDlg) : null;
    function syncAppChecks(selected) {
      $$('[data-app-pick]', pickDlg).forEach(function (b) {
        var on = b.dataset.appPick === selected;
        b.classList.toggle('is-selected', on);
        var chk = $('[data-app-check]', b);
        if (chk) chk.hidden = !on;
      });
    }
    $$('[data-pick-app]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pickTargetForm = btn.closest('form');
        var display = $('[data-app-display]', pickTargetForm);
        if (appList) appList.hidden = false;
        if (appEmpty) appEmpty.hidden = true;
        syncAppChecks(display && display.dataset.appValue);
        if (pickDlg) pickDlg.showModal();
      });
    });
    if (pickDlg) {
      $$('[data-close]', pickDlg).forEach(function (b) { b.addEventListener('click', function () { pickDlg.close(); }); });
      $$('[data-app-pick]', pickDlg).forEach(function (b) {
        b.addEventListener('click', function () {
          var name = b.dataset.appPick;
          if (pickTargetForm) {
            var display = $('[data-app-display]', pickTargetForm);
            var nameEl = $('[data-app-name]', pickTargetForm);
            if (display) { display.dataset.appValue = name; display.classList.remove('is-empty'); }
            if (nameEl) nameEl.textContent = name;
          }
          pickDlg.close();
          window.b4Toast && window.b4Toast('success', 'Приложение выбрано',
            'При сохранении счёта приложение «' + name + '» будет использоваться при открытии способа оплаты.');
        });
      });
      var appRetry = $('[data-app-retry]', pickDlg);
      if (appRetry) appRetry.addEventListener('click', function () { appEmpty.hidden = true; appList.hidden = false; });
      var appDemo = $('[data-app-empty-demo]', pickDlg);
      if (appDemo) appDemo.addEventListener('click', function () { appList.hidden = true; appEmpty.hidden = false; });
    }

    /* ---------- НК-012. Управление категориями: переименование и удаление ----------
       ТР-023…ТР-025, КП-024…КП-026; Q003: счета удалённой категории остаются «Без категории». */
    var catList = $('[data-cat-list]');
    var catEmpty = $('[data-cat-empty]');
    var renameDlg = document.getElementById('dlg-rename-category');
    var delcatDlg = document.getElementById('dlg-delete-category');
    var renameRow = null, delcatRow = null;

    function pluralAccounts(n) {
      var n10 = n % 10, n100 = n % 100;
      if (n10 === 1 && n100 !== 11) return n + ' счёт';
      if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return n + ' счёта';
      return n + ' счетов';
    }
    function syncCatEmpty() {
      if (!catList || !catEmpty) return;
      var has = $$('.mm-cat-row', catList).length > 0;
      catEmpty.hidden = has;
      catList.hidden = !has;
    }
    if (catList) {
      catList.addEventListener('click', function (e) {
        var row = e.target.closest('.mm-cat-row');
        if (!row) return;
        if (e.target.closest('[data-cat-rename]')) {
          renameRow = row;
          var input = $('#dlg-rename-name');
          input.value = $('[data-cat-name]', row).textContent;
          input.closest('.b4-field').classList.remove('is-error');
          input.setAttribute('aria-invalid', 'false');
          if (renameDlg) { renameDlg.showModal(); input.focus(); }
        } else if (e.target.closest('[data-cat-delete]')) {
          delcatRow = row;
          var nm = $('[data-cat-name]', row).textContent;
          var count = parseInt(row.dataset.count || '0', 10);
          var txt = $('[data-delcat-text]', delcatDlg);
          txt.textContent = count > 0
            ? 'Категория «' + nm + '» будет удалена. Связанные счета (' + pluralAccounts(count) + ') останутся «Без категории»; счета не удаляются.'
            : 'Категория «' + nm + '» будет удалена. Это действие нельзя отменить.';
          if (delcatDlg) delcatDlg.showModal();
        }
      });
    }
    if (renameDlg) {
      $$('[data-close]', renameDlg).forEach(function (b) { b.addEventListener('click', function () { renameDlg.close(); }); });
      var renameOk = $('[data-rename-ok]', renameDlg);
      if (renameOk) renameOk.addEventListener('click', function () {
        var input = $('#dlg-rename-name');
        var name = input.value.trim();
        var bad = !name;
        input.closest('.b4-field').classList.toggle('is-error', bad);
        input.setAttribute('aria-invalid', String(bad));
        if (bad) { input.focus(); return; }
        if (renameRow) {
          $('[data-cat-name]', renameRow).textContent = name;
          renameRow.dataset.cat = name;
          var ren = $('[data-cat-rename]', renameRow); if (ren) ren.setAttribute('aria-label', 'Переименовать категорию «' + name + '»');
          var del = $('[data-cat-delete]', renameRow); if (del) del.setAttribute('aria-label', 'Удалить категорию «' + name + '»');
        }
        renameDlg.close();
        window.b4Toast && window.b4Toast('success', 'Категория переименована', 'Новое имя отображается у категории и связанных счетов.');
      });
    }
    if (delcatDlg) {
      $$('[data-close]', delcatDlg).forEach(function (b) { b.addEventListener('click', function () { delcatDlg.close(); }); });
      var delOk = $('[data-delcat-ok]', delcatDlg);
      if (delOk) delOk.addEventListener('click', function () {
        var name = delcatRow ? $('[data-cat-name]', delcatRow).textContent : '';
        var count = delcatRow ? parseInt(delcatRow.dataset.count || '0', 10) : 0;
        if (delcatRow && delcatRow.parentNode) delcatRow.parentNode.removeChild(delcatRow);
        delcatDlg.close();
        syncCatEmpty();
        window.b4Toast && window.b4Toast('warning', 'Категория удалена',
          count > 0 ? ('Счета (' + pluralAccounts(count) + ') переведены в «Без категории». Счета не удалены.') : 'Категория «' + name + '» удалена.');
      });
    }
    var catEmptyDemo = $('[data-cat-empty-demo]');
    if (catEmptyDemo) catEmptyDemo.addEventListener('click', function () {
      if (catEmpty && catEmpty.hidden) { if (catList) catList.hidden = true; catEmpty.hidden = false; }
      else { syncCatEmpty(); }
    });
    syncCatEmpty();

    /* ---------- НК-012. Создание категории с экрана S5 (открывает D3) ---------- */
    $$('[data-new-category-from-list]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        catTargetForm = null;
        if (!catDlg) return;
        var nameInput = $('#dlg-category-name');
        nameInput.value = '';
        nameInput.closest('.b4-field').classList.remove('is-error');
        nameInput.setAttribute('aria-invalid', 'false');
        catDlg.showModal();
        nameInput.focus();
      });
    });

    /* ---------- Навигация из боковой панели по системным листам ---------- */
    $$('[data-open-sheet]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = document.getElementById(b.dataset.openSheet);
        if (!d) return;
        if (b.dataset.openSheet === 'dlg-app-picker') {
          pickTargetForm = null;
          if (appList) appList.hidden = false;
          if (appEmpty) appEmpty.hidden = true;
          d.showModal();
        } else if (b.dataset.openSheet === 'dlg-bank-chooser') {
          openBankChooser('+7 900 123-45-67'); // демо-реквизит из карточки «Интернет и связь»
        } else {
          d.showModal();
        }
      });
    });

    /* ---------- НК-003. Фильтр счетов по категории ----------
       ТР-006, КП-007: показываются только счета выбранной категории. */
    function applyCategoryFilter() {
      var filter = $('[data-category-filter]', home);
      if (!filter) return;
      var active = $('.mm-chip.is-active', filter);
      var key = active ? active.dataset.filter : 'all';
      var hideDone = home.dataset.hideDone === '1';
      var shown = 0;
      $$('.mm-card', home).forEach(function (c) {
        var cat = c.dataset.category || 'none';
        var catOk = key === 'all' || cat === key;
        var doneHidden = c.dataset.done === '1' && hideDone;
        var visible = catOk && !doneHidden;
        c.hidden = !visible;
        if (visible) shown++;
      });
      var empty = $('[data-filter-empty]', home);
      if (empty) empty.hidden = (key === 'all') || (shown > 0);
      $$('[data-day-heading]', home).forEach(function (h) {
        var day = h.dataset.dayHeading;
        var any = $$('.mm-card', home).some(function (c) {
          return c.dataset.day === day && !c.hidden;
        });
        h.hidden = !any;
      });
    }

    /* ---------- НК-003. Фильтр скрыт по умолчанию, открывается по действию
       (правка H4a-r2 №3): панель чипов показывает кнопка «Фильтр по категориям». */
    var filterPanel = $('[data-category-filter]', home);
    var filterToggle = $('[data-filter-toggle]', home);
    function syncFilterToggle() {
      if (!filterToggle) return;
      var active = filterPanel ? $('.mm-chip.is-active', filterPanel) : null;
      var key = active ? active.dataset.filter : 'all';
      var label = $('[data-filter-toggle-text]', filterToggle);
      var hasFilter = !!key && key !== 'all';
      filterToggle.classList.toggle('is-active', hasFilter);
      if (label) label.textContent = hasFilter ? ('Категория: ' + (active.textContent || '').trim()) : 'Фильтр по категориям';
    }
    if (filterToggle && filterPanel) {
      filterToggle.addEventListener('click', function () {
        var willShow = filterPanel.hidden;
        filterPanel.hidden = !willShow;
        filterToggle.setAttribute('aria-expanded', String(willShow));
        if (willShow) {
          var act = $('.mm-chip.is-active', filterPanel);
          if (act) act.focus();
        }
      });
    }

    /* ---------- НК-003. Клики по чипам фильтра ---------- */
    home.addEventListener('click', function (e) {
      var el = e.target.closest('[data-filter]');
      if (!el) return;
      var filter = $('[data-category-filter]', home);
      if (!filter) return;
      var val = el.dataset.filter;
      $$('.mm-chip', filter).forEach(function (c) {
        var on = c.dataset.filter === val;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      applyCategoryFilter();
      syncFilterToggle();
    });

    /* Обновлять фильтр и после переключения показа подтверждённых */
    $$('[data-toggle-done]').forEach(function (b) {
      b.addEventListener('click', function () { applyCategoryFilter(); });
    });

    /* ---------- НК-003. Создание категории пользователем ----------
       ТР-005, КП-006: список категорий ведёт пользователь. */
    var catDlg = document.getElementById('dlg-category');
    var catTargetForm = null;
    $$('[data-new-category]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        catTargetForm = document.getElementById(btn.dataset.newCategory);
        if (!catDlg) return;
        var nameInput = $('#dlg-category-name');
        var field = nameInput.closest('.b4-field');
        nameInput.value = '';
        field.classList.remove('is-error');
        nameInput.setAttribute('aria-invalid', 'false');
        catDlg.showModal();
        nameInput.focus();
      });
    });
    if (catDlg) {
      $$('[data-close]', catDlg).forEach(function (b) {
        b.addEventListener('click', function () { catDlg.close(); });
      });
      var catOk = $('[data-category-ok]', catDlg);
      if (catOk) catOk.addEventListener('click', function () {
        var nameInput = $('#dlg-category-name');
        var field = nameInput.closest('.b4-field');
        var name = nameInput.value.trim();
        var bad = !name;
        field.classList.toggle('is-error', bad);
        nameInput.setAttribute('aria-invalid', String(bad));
        if (bad) { nameInput.focus(); return; }
        /* новая категория — во все селекты форм */
        $$('[data-category-select]').forEach(function (sel) {
          var exists = Array.prototype.some.call(sel.options, function (o) { return o.value === name; });
          if (!exists) {
            var o = document.createElement('option');
            o.value = name; o.textContent = name;
            sel.appendChild(o);
          }
          if (catTargetForm && sel.closest('form') === catTargetForm) sel.value = name;
        });
        /* новая категория — чип фильтра */
        var chips = $('.mm-filter__chips', home);
        if (chips) {
          var existsChip = Array.prototype.some.call(chips.querySelectorAll('.mm-chip'), function (c) {
            return c.dataset.filter === name;
          });
          if (!existsChip) {
            var chip = document.createElement('button');
            chip.className = 'mm-chip';
            chip.type = 'button';
            chip.dataset.filter = name;
            chip.textContent = name;
            chip.setAttribute('aria-pressed', 'false');
            chips.appendChild(chip);
          }
        }
        catDlg.close();
        /* новая категория — строка на экране S5 (НК-012) */
        if (catList) {
          var li = document.createElement('li');
          li.className = 'mm-cat-row';
          li.dataset.cat = name;
          li.dataset.count = '0';
          li.innerHTML = '<span class="mm-cat-row__main"><span class="mm-cat-row__name" data-cat-name></span>' +
            '<span class="mm-cat-row__count" data-cat-count>0 счетов</span></span>' +
            '<span class="mm-cat-row__actions">' +
            '<button class="b4-btn b4-btn--ghost b4-btn--icon" data-cat-rename><svg class="b4-icon"><use href="#i-edit"/></svg></button>' +
            '<button class="b4-btn b4-btn--ghost b4-btn--icon" data-cat-delete><svg class="b4-icon"><use href="#i-trash"/></svg></button>' +
            '</span>';
          $('[data-cat-name]', li).textContent = name;
          $('[data-cat-rename]', li).setAttribute('aria-label', 'Переименовать категорию «' + name + '»');
          $('[data-cat-delete]', li).setAttribute('aria-label', 'Удалить категорию «' + name + '»');
          catList.appendChild(li);
          syncCatEmpty();
        }
        window.b4Toast && window.b4Toast('success', 'Категория создана',
          'Категория «' + name + '» добавлена в список.');
      });
    }

    /* Начальное состояние: применяем фильтр «Все» и текущее скрытие подтверждённых */
    applyCategoryFilter();
    syncFilterToggle();
  });
})();
