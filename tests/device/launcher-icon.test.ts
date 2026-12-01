/**
 * Тесты launcher-иконки устройства — ЗД-011. Покрывают КП-002.
 *
 * КП-002 (ТР-002): на устройстве отображается иконка из утверждённого исходника
 * `Brand/Icons/B⁴e Money Mind Icon.svg` (копия поставки — `infra/assets/app-icon.svg`),
 * а не прежняя.
 *
 * Граница проверки. Android SDK/эмулятор и растеризатор `rsvg-convert` в среде
 * отсутствуют, поэтому установка APK и рендер иконки launcher на реальном
 * устройстве здесь **не воспроизводится** (см. Handoff). Вместо подмены
 * проверяются **фактические ресурсы сборки**: PNG декодируются настоящим
 * PNG-декодером (`node:zlib` + восстановление scanline-фильтров), а цвета
 * сверяются с утверждённым исходником SVG. Растровые ресурсы сгенерированы из
 * этого же SVG (headless Chromium), поэтому проверка доказывает, что иконка —
 * производная утверждённого исходника, и исключает прежнюю (белая подложка).
 *
 * Запуск (из каталога projects/money-mind):
 *   node --test --experimental-strip-types tests/device/launcher-icon.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import zlib from 'node:zlib';

const RES = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'android',
  'app',
  'src',
  'main',
  'res',
);
const ICON_SVG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'infra', 'assets', 'app-icon.svg');

// --- Декодер PNG (8-бит, RGB/RGBA, без интерлейса — формат вывода Chromium) ---

interface Png {
  width: number;
  height: number;
  channels: number;
  /** RGBA по 1 байту на канал, длина = width*height*4. */
  rgba: Buffer;
}

function decodePng(buf: Buffer): Png {
  assert.equal(buf.readUInt32BE(0), 0x89504e47, 'не PNG: нет сигнатуры');
  let off = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  assert.equal(bitDepth, 8, 'ожидается 8-битный PNG');
  assert.ok(colorType === 2 || colorType === 6, `неподдерживаемый colorType=${colorType}`);

  const channels = colorType === 6 ? 4 : 3;
  const bpp = channels;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y === 0 ? Buffer.alloc(stride) : out.subarray((y - 1) * stride, y * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v = (v + a) & 0xff;
      else if (filter === 2) v = (v + b) & 0xff;
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        v = (v + pr) & 0xff;
      }
      cur[x] = v;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < out.length; i += channels, j += 4) {
    rgba[j] = out[i];
    rgba[j + 1] = out[i + 1];
    rgba[j + 2] = out[i + 2];
    rgba[j + 3] = channels === 4 ? out[i + 3] : 0xff;
  }
  return { width, height, channels, rgba };
}

function pixelAt(png: Png, x: number, y: number): [number, number, number, number] {
  const i = (y * png.width + x) * 4;
  return [png.rgba[i], png.rgba[i + 1], png.rgba[i + 2], png.rgba[i + 3]];
}

function loadPng(path: string): Png {
  assert.ok(existsSync(path), `нет ресурса: ${path}`);
  return decodePng(readFileSync(path));
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function near(rgb: [number, number, number], target: [number, number, number], tol = 24): boolean {
  return (
    Math.abs(rgb[0] - target[0]) <= tol &&
    Math.abs(rgb[1] - target[1]) <= tol &&
    Math.abs(rgb[2] - target[2]) <= tol
  );
}

/** Доля непрозрачных пикселей, близких к заданному цвету. */
function colorShare(png: Png, target: [number, number, number], tol = 24): number {
  let near_ = 0;
  let opaque = 0;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const [r, g, b, a] = pixelAt(png, x, y);
      if (a < 128) continue;
      opaque++;
      if (near([r, g, b], target, tol)) near_++;
    }
  }
  return opaque === 0 ? 0 : near_ / opaque;
}

/** Преобладающий непрозрачный цвет (квантование 4 бита/канал). */
function dominantColor(png: Png): [number, number, number] {
  const counts = new Map<number, number>();
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const [r, g, b, a] = pixelAt(png, x, y);
      if (a < 128) continue;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  let best = 0;
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      bestCount = count;
      best = key;
    }
  }
  return [((best >> 8) & 0xf) * 17, ((best >> 4) & 0xf) * 17, (best & 0xf) * 17];
}

function luminance(rgb: [number, number, number]): number {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

// --- Ожидания из утверждённого исходника SVG (источник контракта ТР-002) ---

function readApprovedSvg(): { base: string; brandColors: string[]; viewBox: string } {
  const svg = readFileSync(ICON_SVG, 'utf8');
  const viewBox = (svg.match(/viewBox="([^"]+)"/) ?? [])[1] ?? '';
  // Первый stop-color файла — подложка исходника (тёмный край).
  const stops = [...svg.matchAll(/stop-color="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1].toLowerCase());
  const fills = [...svg.matchAll(/fill:(#[0-9a-fA-F]{6})/g)].map((m) => m[1].toLowerCase());
  const base = stops[0];
  return { base, brandColors: [...new Set([...fills, ...stops])], viewBox };
}

// Набор плотностей Android: [каталог, размер legacy/round, размер foreground (adaptive)]
const DENSITIES: Array<[string, number, number]> = [
  ['mipmap-mdpi', 48, 108],
  ['mipmap-hdpi', 72, 162],
  ['mipmap-xhdpi', 96, 216],
  ['mipmap-xxhdpi', 144, 324],
  ['mipmap-xxxhdpi', 192, 432],
];

const approved = readApprovedSvg();

test('КП-002: утверждённый исходник присутствует и его цвета служат эталоном', () => {
  assert.ok(existsSync(ICON_SVG), `нет утверждённого исходника: ${ICON_SVG}`);
  assert.equal(approved.viewBox, '0 0 1024 1024');
  assert.match(approved.base, /^#[0-9a-f]{6}$/, 'не определён цвет подложки исходника');
  // Тёплый оранжевый (#ff8a00) и синие оттенки утверждённой иконки.
  assert.ok(approved.brandColors.includes('#ff8a00'), 'в исходнике нет фирменного оранжевого');
  assert.ok(
    approved.brandColors.some((c) => ['#86b6e9', '#2877d5', '#67aefc', '#ffb347'].includes(c)),
    'в исходнике нет фирменных синих оттенков',
  );
});

test('КП-002: адаптивная иконка подключена и её подложка — из утверждённого исходника', () => {
  const launcher = readFileSync(join(RES, 'mipmap-anydpi-v26', 'ic_launcher.xml'), 'utf8');
  const round = readFileSync(join(RES, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), 'utf8');
  for (const [name, xml] of [
    ['ic_launcher.xml', launcher],
    ['ic_launcher_round.xml', round],
  ] as const) {
    assert.match(xml, /<adaptive-icon/, `${name}: не adaptive-icon`);
    assert.match(xml, /@mipmap\/ic_launcher_foreground/, `${name}: нет foreground`);
    assert.match(xml, /@color\/ic_launcher_background/, `${name}: нет background`);
  }

  const bg = readFileSync(join(RES, 'values', 'ic_launcher_background.xml'), 'utf8');
  const bgHex = (bg.match(/name="ic_launcher_background">(#[0-9a-fA-F]{6})</) ?? [])[1];
  assert.ok(bgHex, 'не найден цвет подложки');
  assert.notEqual(bgHex.toUpperCase(), '#FFFFFF', 'подложка осталась прежней (белой)');
  assert.equal(bgHex.toLowerCase(), approved.base, 'подложка не совпадает с цветом края исходника');
});

test('КП-002: launcher-ресурсы по всем плотностям — валидные PNG нужных размеров', () => {
  for (const [dir, legacy, fg] of DENSITIES) {
    assert.deepEqual(loadPng(join(RES, dir, 'ic_launcher.png')).width, legacy, `${dir}/ic_launcher.png`);
    assert.equal(loadPng(join(RES, dir, 'ic_launcher.png')).height, legacy);
    assert.equal(loadPng(join(RES, dir, 'ic_launcher_round.png')).width, legacy, `${dir}/ic_launcher_round.png`);
    assert.equal(loadPng(join(RES, dir, 'ic_launcher_foreground.png')).width, fg, `${dir}/ic_launcher_foreground.png`);
    assert.equal(loadPng(join(RES, dir, 'ic_launcher_foreground.png')).height, fg);
  }
});

test('КП-002: иконка — производная утверждённого SVG, а не прежняя (белая подложка)', () => {
  const icon = loadPng(join(RES, 'mipmap-xxxhdpi', 'ic_launcher.png'));

  // Фирменный оранжевый исходника присутствует.
  assert.ok(colorShare(icon, hexToRgb('#ff8a00')) > 0.001, 'нет фирменного оранжевого утверждённой иконки');
  // Хотя бы один фирменный синий присутствует.
  const blues = ['#86b6e9', '#2877d5', '#67aefc'].map(hexToRgb);
  assert.ok(
    blues.some((b) => colorShare(icon, b) > 0.001),
    'нет фирменного синего утверждённой иконки',
  );

  // Подложка — тёмная (из исходника), а не белая (прежняя была #fdfdfd): преобладающий
  // непрозрачный цвет иконки — тёмный фон утверждённого исходника.
  const dominant = dominantColor(icon);
  assert.ok(
    luminance(dominant) < 100,
    `преобладающий цвет иконки светлый — иконка прежняя (${dominant.join(',')})`,
  );
  assert.ok(
    colorShare(icon, hexToRgb(approved.base), 56) > 0.4,
    'тёмная подложка исходника занимает слишком малую долю',
  );
});

test('КП-002: круглая и промежуточная (foreground) иконки имеют форму и safe-zone', () => {
  const size = 192;
  const round = loadPng(join(RES, 'mipmap-xxxhdpi', 'ic_launcher_round.png'));
  // Углы круглой иконки прозрачны, центр непрозрачен.
  assert.ok(pixelAt(round, 1, 1)[3] < 128, 'угол круглой иконки должен быть прозрачным');
  assert.ok(pixelAt(round, size >> 1, size >> 1)[3] >= 128, 'центр круглой иконки должен быть непрозрачным');

  // Foreground adaptive icon: поля прозрачны (изображение в safe-zone), центр — нет.
  const fg = loadPng(join(RES, 'mipmap-xxxhdpi', 'ic_launcher_foreground.png'));
  assert.ok(pixelAt(fg, 1, 1)[3] < 128, 'поле foreground должно быть прозрачным (safe-zone)');
  assert.ok(
    pixelAt(fg, fg.width >> 1, fg.height >> 1)[3] >= 128,
    'центр foreground должен содержать изображение',
  );
});
