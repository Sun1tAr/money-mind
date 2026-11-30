/**
 * Сборка web-UI для Android-оболочки — ЗД-008.
 *
 * WebView не исполняет TypeScript напрямую, а `webDir` Capacitor (`src/ui`) —
 * статические ассеты. Поэтому сборка бандлит точку входа `src/ui/app.js`
 * (вместе с её TS-зависимостями `src/services/*`, `src/domain/*`) в один
 * runnable-модуль `src/ui/app.bundle.js`, который загружает `src/ui/index.html`.
 *
 * Контракты, UI и дизайн-система не меняются: выполняется только трансляция
 * модулей в исполнимый для браузера вид. Бандл генерируется и в репозиторий
 * не коммитится (`src/ui/.gitignore`).
 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..', '..');

/**
 * WebView не предоставляет Node-встроенные модули. Репозитории (`src/data/*`)
 * используют из `node:crypto` только `randomUUID`; подменяем модуль на браузерную
 * реализацию `crypto.randomUUID` (secure context Capacitor, `androidScheme: 'https'`)
 * с запасным генератором — как в `src/ui/app.js`. Контракты и логика не меняются.
 */
const nodeCryptoBrowserShim = {
  name: 'node-crypto-browser-shim',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^node:crypto$/ }, () => ({
      path: 'node:crypto',
      namespace: 'node-crypto-shim',
    }));
    pluginBuild.onLoad({ filter: /.*/, namespace: 'node-crypto-shim' }, () => ({
      loader: 'js',
      contents: `
        export function randomUUID() {
          if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
          }
          return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
        }
      `,
    }));
  },
};

async function main() {
  await build({
    entryPoints: [path.join(projectRoot, 'src', 'ui', 'app.js')],
    outfile: path.join(projectRoot, 'src', 'ui', 'app.bundle.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome100'],
    platform: 'browser',
    sourcemap: false,
    legalComments: 'none',
    logLevel: 'info',
    plugins: [nodeCryptoBrowserShim],
  });
  console.log('build: src/ui/app.bundle.js готов');
}

main().catch((error) => {
  console.error('build: ошибка сборки web-UI');
  console.error(error);
  process.exitCode = 1;
});
