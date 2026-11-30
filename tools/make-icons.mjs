#!/usr/bin/env node
/**
 * Gera os icones PNG da aplicacao a partir de um desenho vetorial simples.
 *
 * Nao usa dependencias: desenha num buffer RGBA e codifica o PNG com o zlib
 * do Node. Corre apenas quando os icones mudam:
 *
 *   node tools/make-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = resolve(ROOT, 'assets');

const GREEN_DARK = [18, 56, 42];
const GREEN = [27, 90, 63];
const LIME = [185, 222, 134];
const CREAM = [244, 241, 231];

function crc32(buffer) {
  let c;
  const table = crc32.table || (crc32.table = Array.from({ length: 256 }, (_, n) => {
    c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  }));
  let crc = 0xffffffff;
  for (const byte of buffer) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filtro "none"
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // profundidade
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Mistura duas cores com cobertura alfa (anti-aliasing simples). */
function blend(target, offset, color, alpha) {
  for (let i = 0; i < 3; i += 1) {
    target[offset + i] = Math.round(target[offset + i] * (1 - alpha) + color[i] * alpha);
  }
  target[offset + 3] = 255;
}

/** Cobertura de um pixel por um circulo, amostrada em 3x3. */
function coverage(px, py, cx, cy, radius) {
  let hits = 0;
  for (let sy = 0; sy < 3; sy += 1) {
    for (let sx = 0; sx < 3; sx += 1) {
      const x = px + (sx + 0.5) / 3;
      const y = py + (sy + 0.5) / 3;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) hits += 1;
    }
  }
  return hits / 9;
}

function drawIcon(size, { maskable = false } = {}) {
  const buffer = Buffer.alloc(size * size * 4);
  const pad = maskable ? size * 0.1 : 0;
  const radius = maskable ? size : size * 0.22;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      // Fundo com cantos arredondados e gradiente diagonal.
      const inside =
        maskable ||
        (Math.min(x, size - 1 - x) >= radius || Math.min(y, size - 1 - y) >= radius
          ? true
          : (Math.max(radius - x, radius - (size - 1 - x), 0) ** 2 +
              Math.max(radius - y, radius - (size - 1 - y), 0) ** 2) <= radius ** 2);
      if (!inside) continue;
      const t = (x + y) / (2 * size);
      const base = [0, 1, 2].map((i) => Math.round(GREEN_DARK[i] * (1 - t) + GREEN[i] * t));
      blend(buffer, offset, base, 1);
    }
  }

  // Bola de ténis.
  const cx = size / 2;
  const cy = size / 2;
  const ball = size * 0.3 - pad * 0.3;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const alpha = coverage(x, y, cx, cy, ball);
      if (alpha > 0) blend(buffer, offset, LIME, alpha);
    }
  }

  // Duas costuras: arcos aproximados por circunferencias deslocadas.
  const seam = size * 0.017;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      if ((x - cx) ** 2 + (y - cy) ** 2 > ball ** 2) continue;
      for (const dx of [-1, 1]) {
        const ox = cx + dx * ball * 1.08;
        const distance = Math.sqrt((x - ox) ** 2 + (y - cy) ** 2);
        if (Math.abs(distance - ball * 1.05) < seam) blend(buffer, offset, CREAM, 0.95);
      }
    }
  }

  return encodePng(size, size, buffer);
}

mkdirSync(OUT, { recursive: true });
const targets = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-180.png', 180, {}],
  ['icon-maskable.png', 512, { maskable: true }],
];
for (const [name, size, options] of targets) {
  writeFileSync(resolve(OUT, name), drawIcon(size, options));
  console.log(`assets/${name} (${size}x${size})`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Tennis IQ">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#12382a"/>
      <stop offset="1" stop-color="#1b5a3f"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="154" fill="#b9de86"/>
  <path d="M110 190c56 14 99 57 113 113M402 190c-56 14-99 57-113 113"
        fill="none" stroke="#f4f1e7" stroke-width="13" stroke-linecap="round"/>
</svg>
`;
writeFileSync(resolve(OUT, 'icon.svg'), svg);
console.log('assets/icon.svg');
void dirname;
