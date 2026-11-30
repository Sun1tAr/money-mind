/**
 * Экран S4 «Счёт сохранён» — ЗД-007.
 *
 * Показывается после успешного создания счёта. Тексты — UI-спецификация §5
 * (T-43 «Счёт сохранён», T-44 пояснение, T-45 «Вернуться к счетам»);
 * разметка — компонент `mm-success` на токенах дизайн-системы B⁴e Старт.
 */

/**
 * Монтирует экран S4 в `root`.
 *
 * @param {HTMLElement} root — точка монтирования.
 * @param {object} ctx — { navigate }.
 * @returns {void}
 */
export function mountSuccess(root, ctx) {
  root.innerHTML = `
    <section class="view" id="view-success" aria-label="Счёт сохранён">
      <header class="app-bar">
        <span class="app-bar__title">Готово</span>
      </header>
      <div class="app-content">
        <div class="mm-success">
          <span class="mm-success__icon"><svg class="b4-icon"><use href="#i-check-circle"/></svg></span>
          <p class="mm-empty__title">Счёт сохранён</p>
          <p class="mm-empty__text">Счёт добавлен и будет повторяться каждый месяц в указанное число.</p>
          <button class="b4-btn b4-btn--primary" type="button" data-go-home>
            <svg class="b4-icon"><use href="#i-home"/></svg> Вернуться к счетам
          </button>
        </div>
      </div>
    </section>`;

  root.querySelector('[data-go-home]').addEventListener('click', () => ctx.navigate('home'));
}
