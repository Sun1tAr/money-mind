/* B⁴e Studio — минимальный JS для интерактива дизайн-системы (vanilla, без зависимостей) */
(function () {
  var KEY = 'b4-theme';
  var root = document.documentElement;
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function current() {
    var t = root.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  var s = stored();
  if (s === 'dark' || s === 'light') root.setAttribute('data-theme', s);

  function ready(fn) { document.readyState !== 'loading' ? fn() : document.addEventListener('DOMContentLoaded', fn); }

  ready(function () {
    var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

    /* Тема */
    function syncToggle() {
      var dark = current() === 'dark';
      $$('[data-theme-toggle]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(dark));
        b.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
        b.setAttribute('data-tooltip', dark ? 'Светлая тема' : 'Тёмная тема');
      });
    }
    $$('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var next = current() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next); save(next); syncToggle();
      });
    });
    syncToggle();

    /* Табы */
    $$('[role="tablist"]').forEach(function (list) {
      var tabs = $$('[role="tab"]', list);
      function select(tab) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
          var p = document.getElementById(t.getAttribute('aria-controls'));
          if (p) p.hidden = !on;
        });
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t); });
        t.addEventListener('keydown', function (e) {
          var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (d) { var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); }
        });
      });
    });

    /* Dropdown */
    function closeAll(except) { $$('.b4-dropdown.is-open').forEach(function (d) { if (d !== except) { d.classList.remove('is-open'); var b = d.querySelector('[aria-expanded]'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
    $$('[data-dropdown]').forEach(function (btn) {
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var dd = btn.closest('.b4-dropdown'); var open = !dd.classList.contains('is-open');
        closeAll(dd); dd.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open));
      });
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.b4-menu')) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAll(); closeNav(); } });

    /* Modal / drawer (<dialog>) */
    $$('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () { var d = document.getElementById(b.getAttribute('data-open')); if (d && d.showModal) d.showModal(); });
    });
    $$('dialog').forEach(function (d) {
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      $$('[data-close]', d).forEach(function (b) { b.addEventListener('click', function () { d.close(); }); });
    });

    /* Мобильное меню сайта и сайдбар приложения */
    function closeNav() {
      $$('.b4-mobile-nav.is-open, .b4-sidebar.is-open').forEach(function (n) { n.classList.remove('is-open'); });
      $$('[data-nav-toggle]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    }
    $$('[data-nav-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = document.getElementById(b.getAttribute('data-nav-toggle'));
        var open = !n.classList.contains('is-open');
        n.classList.toggle('is-open', open); b.setAttribute('aria-expanded', String(open));
      });
    });
    $$('.b4-sidebar-scrim, .b4-mobile-nav a').forEach(function (el) { el.addEventListener('click', closeNav); });

    /* Тосты */
    var region = document.querySelector('.b4-toast-region');
    var ICON = { success: 's-success', warning: 's-warning', error: 's-error', info: 's-info' };
    window.b4Toast = function (type, title, text) {
      if (!region) { region = document.createElement('div'); region.className = 'b4-toast-region'; document.body.appendChild(region); }
      region.setAttribute('aria-live', 'polite');
      var t = document.createElement('div');
      t.className = 'b4-toast b4-toast--' + type; t.setAttribute('role', 'status');
      t.innerHTML = '<svg class="b4-icon"><use href="#i-' + ICON[type] + '"/></svg><div class="b4-alert__body"><div class="b4-alert__title"></div><div class="b4-alert__text"></div></div><button class="b4-btn b4-btn--ghost b4-btn--s b4-btn--icon b4-alert__close" aria-label="Закрыть"><svg class="b4-icon"><use href="#i-close"/></svg></button>';
      t.querySelector('.b4-alert__title').textContent = title;
      t.querySelector('.b4-alert__text').textContent = text || '';
      function bye() { t.classList.add('is-leaving'); setTimeout(function () { t.remove(); }, 240); }
      t.querySelector('button').addEventListener('click', bye);
      region.appendChild(t); setTimeout(bye, 5000);
    };
    $$('[data-toast]').forEach(function (b) {
      b.addEventListener('click', function () { b4Toast(b.dataset.toast, b.dataset.title, b.dataset.text); });
    });

    /* Кнопка с загрузкой (демо) */
    $$('[data-loading-demo]').forEach(function (b) {
      b.addEventListener('click', function () { b.classList.add('is-loading'); setTimeout(function () { b.classList.remove('is-loading'); }, 1600); });
    });

    /* Валидация форм */
    $$('form[data-validate]').forEach(function (form) {
      function check(input) {
        var field = input.closest('.b4-field'); if (!field) return true;
        var hint = field.querySelector('.b4-hint'); var v = input.value.trim(); var msg = '';
        if (input.required && !v && input.type !== 'checkbox') msg = 'Заполните поле';
        else if (input.type === 'checkbox' && input.required && !input.checked) msg = 'Нужно согласие на обработку данных';
        else if (v && input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = 'Проверьте адрес: например, name@company.ru';
        else if (v && input.type === 'tel' && v.replace(/\D/g, '').length < 10) msg = 'Укажите номер полностью: +7 900 000-00-00';
        if (!hint) { hint = document.createElement('div'); hint.className = 'b4-hint'; field.appendChild(hint); }
        if (!hint.dataset.base) hint.dataset.base = hint.textContent;
        field.classList.toggle('is-error', !!msg);
        field.classList.toggle('is-success', !msg && !!v && input.type !== 'checkbox');
        hint.textContent = msg || (v && input.type !== 'checkbox' ? 'Готово' : hint.dataset.base);
        input.setAttribute('aria-invalid', String(!!msg));
        return !msg;
      }
      $$('input, textarea, select', form).forEach(function (i) {
        i.addEventListener('blur', function () { if (i.value || i.closest('.is-error')) check(i); });
        i.addEventListener('input', function () { if (i.closest('.is-error')) check(i); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var ok = $$('input, textarea, select', form).map(check).every(Boolean);
        var out = form.querySelector('[data-form-result]');
        var btn = form.querySelector('[type="submit"]');
        if (!ok) { if (out) out.innerHTML = '<div class="b4-alert b4-alert--error" role="alert"><svg class="b4-icon"><use href="#i-s-error"/></svg><div class="b4-alert__body"><div class="b4-alert__title">Не удалось отправить</div><div class="b4-alert__text">Проверьте поля, отмеченные красным, и попробуйте еще раз.</div></div></div>'; return; }
        if (btn) btn.classList.add('is-loading');
        setTimeout(function () {
          if (btn) btn.classList.remove('is-loading');
          if (out) out.innerHTML = '<div class="b4-alert b4-alert--success" role="status"><svg class="b4-icon"><use href="#i-s-success"/></svg><div class="b4-alert__body"><div class="b4-alert__title">Заявка получена</div><div class="b4-alert__text">Свяжемся с вами в течение рабочего дня.</div></div></div>';
        }, 900);
      });
    });

    /* Таблица: выбор строк и сортировка */
    $$('[data-select-table]').forEach(function (table) {
      var all = table.querySelector('thead .b4-check');
      var boxes = $$('tbody .b4-check', table);
      var sel = table.getAttribute('data-select-table'); var counter = sel ? document.querySelector(sel) : null;
      function sync() {
        var n = boxes.filter(function (b) { return b.checked; }).length;
        boxes.forEach(function (b) { b.closest('tr').classList.toggle('is-selected', b.checked); });
        if (all) { all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; }
        if (counter) { counter.hidden = n === 0; var c = counter.querySelector('[data-count]'); if (c) c.textContent = n; }
      }
      if (all) all.addEventListener('change', function () { boxes.forEach(function (b) { b.checked = all.checked; }); sync(); });
      boxes.forEach(function (b) { b.addEventListener('change', sync); });
      sync();
      $$('.b4-sort', table).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var th = btn.closest('th'); var idx = Array.prototype.indexOf.call(th.parentNode.children, th);
          var dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
          $$('th[aria-sort]', table).forEach(function (h) { h.removeAttribute('aria-sort'); });
          th.setAttribute('aria-sort', dir);
          var tbody = table.tBodies[0];
          var rows = $$('tr', tbody);
          rows.sort(function (a, b) {
            var x = a.children[idx].getAttribute('data-v') || a.children[idx].textContent.trim();
            var y = b.children[idx].getAttribute('data-v') || b.children[idx].textContent.trim();
            var nx = parseFloat(x), ny = parseFloat(y);
            var r = (!isNaN(nx) && !isNaN(ny)) ? nx - ny : x.localeCompare(y, 'ru');
            return dir === 'ascending' ? r : -r;
          });
          rows.forEach(function (r) { tbody.appendChild(r); });
        });
      });
    });

    /* Фильтр-теги (переключение) */
    $$('[data-chip-group]').forEach(function (g) {
      $$('.b4-tag', g).forEach(function (t) {
        t.addEventListener('click', function () { $$('.b4-tag', g).forEach(function (x) { x.classList.remove('b4-tag--active'); x.setAttribute('aria-pressed', 'false'); }); t.classList.add('b4-tag--active'); t.setAttribute('aria-pressed', 'true'); });
      });
    });

    /* Scrollspy для оглавления */
    var toc = document.querySelector('[data-toc]');
    if (toc && 'IntersectionObserver' in window) {
      var links = $$('a[href^="#"]', toc);
      var map = {}; links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && map[en.target.id]) {
            links.forEach(function (a) { a.removeAttribute('aria-current'); });
            map[en.target.id].setAttribute('aria-current', 'true');
          }
        });
      }, { rootMargin: '-20% 0px -70% 0px' });
      Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
    }
  });
})();
