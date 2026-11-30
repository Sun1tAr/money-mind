/* =========================================================================
   ИН-001 — интерактив прототипа (vanilla, без зависимостей).
   Покрывает: навигацию по экранам, состояния главного экрана,
   подтверждение счёта, показ/скрытие подтверждённых, формы create/edit,
   диалог удаления, тосты. Тексты — из UI-спецификации.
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
  });
})();
