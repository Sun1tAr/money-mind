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
  });
  console.log('build: src/ui/app.bundle.js готов');
}

main().catch((error) => {
  console.error('build: ошибка сборки web-UI');
  console.error(error);
  process.exitCode = 1;
});
