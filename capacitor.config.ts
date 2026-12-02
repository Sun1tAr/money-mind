import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Конфигурация Android-оболочки Capacitor — ЗД-008.
 *
 * Приложение локальное: UI — web-приложение на дизайн-системе B⁴e Старт,
 * упакованное в WebView через Capacitor; серверного рантайма и сети нет
 * (`docs/arch/ИН-001/adr/002-web-ui-android-shell.md`, БЦ-003). Загружаются
 * только локальные asset-ресурсы.
 *
 * Источник требований: `docs/arch/ИН-001/runtime.md` §2 (версии), §5 (переменные),
 * §6 (данные/бэкап); `docs/ci/pipeline.yaml`; `docs/tree.yaml` (ЗД-008).
 */
const config: CapacitorConfig = {
  appId: 'com.b4e.moneymind',
  // Название приложения на устройстве (ярлык и список приложений) — «Money Mind»
  // (ЗД-010, ТР-001/КП-001, РШ-009: имя — свойство оболочки, не UI-код).
  appName: 'Money Mind',
  // Web-UI собирается из `src/ui` (ЗД-008). `npm run build` кладёт в него
  // runnable-бандл `app.bundle.js` (см. `src/build/build.mjs`); `npx cap sync`
  // копирует содержимое `src/ui` в android-assets.
  webDir: 'src/ui',
  android: {
    // Смешанный (http) контент запрещён: только локальные ассеты по https-схеме.
    allowMixedContent: false,
  },
  server: {
    // Локальная схема WebView; сетевой сервер не используется (офлайн).
    androidScheme: 'https',
  },
};

export default config;
