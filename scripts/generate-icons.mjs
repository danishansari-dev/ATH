/**
 * Deterministic PNG icon generator for the ATH Chrome Extension.
 * Uses only Node built-in zlib/fs so icon generation requires zero native binary dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const OUTPUT_DIR = path.resolve(process.cwd(), 'src', 'icons');

/**
 * Computes CRC-32 checksum required by PNG chunk framing.
 * @param {Buffer} buf - Chunk type + payload bytes
 * @returns {number} Unsigned 32-bit CRC checksum
 */
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Encodes a PNG chunk with length, type, data, and CRC.
 * @param {string} type - 4-character PNG chunk name
 * @param {Buffer} data - Raw payload bytes
 * @returns {Buffer} Complete PNG chunk buffer
 */
function makeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

/**
 * Linearly interpolates between two RGB colors.
 * @param {[number, number, number]} c1 - Start RGB color
 * @param {[number, number, number]} c2 - End RGB color
 * @param {number} t - Normalized factor [0, 1]
 * @returns {[number, number, number]} Blended RGB color
 */
function lerpColor(c1, c2, t) {
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t)
  ];
}

/**
 * Renders the ATH rounded-badge + glowing highlight-bars emblem into an RGBA pixel buffer.
 * @param {number} size - Icon width/height in pixels
 * @returns {Buffer} Raw RGBA byte buffer
 */
function renderIconPixels(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const radius = size * 0.24;
  const bgTop = [24, 32, 52];
  const bgBottom = [14, 18, 32];
  const gold = [250, 204, 21];
  const warmAmber = [245, 158, 11];
  const ink = [241, 245, 249];
  const mutedInk = [148, 163, 184];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x + 0.5;
      const ny = y + 0.5;

      // Rounded-rectangle signed distance for smooth anti-aliased edges.
      const cx = Math.max(radius, Math.min(size - radius, nx));
      const cy = Math.max(radius, Math.min(size - radius, ny));
      const dist = Math.hypot(nx - cx, ny - cy) - radius;
      const alpha = Math.max(0, Math.min(1, 0.5 - dist));

      if (alpha <= 0) {
        pixels[idx + 3] = 0;
        continue;
      }

      const gradT = y / Math.max(1, size - 1);
      let [r, g, b] = lerpColor(bgTop, bgBottom, gradT);

      // Subtle inner border ring gives contrast on both light and dark browser toolbars.
      if (dist > -Math.max(1.2, size * 0.055)) {
        [r, g, b] = lerpColor([r, g, b], [99, 102, 241], 0.35);
      }

      const px = nx / size;
      const py = ny / size;

      // Top faint text line (context), center golden highlight bar (key insight), bottom subtle line.
      const inLine1 = px >= 0.22 && px <= 0.66 && py >= 0.27 && py <= 0.36;
      const inHighlight = px >= 0.20 && px <= 0.80 && py >= 0.44 && py <= 0.58;
      const inLine3 = px >= 0.22 && px <= 0.58 && py >= 0.66 && py <= 0.75;

      if (inHighlight) {
        const barT = (px - 0.20) / 0.60;
        [r, g, b] = lerpColor(gold, warmAmber, barT);
      } else if (inLine1) {
        [r, g, b] = ink;
      } else if (inLine3) {
        [r, g, b] = mutedInk;
      }

      pixels[idx] = r;
      pixels[idx + 1] = g;
      pixels[idx + 2] = b;
      pixels[idx + 3] = Math.round(alpha * 255);
    }
  }
  return pixels;
}

/**
 * Encodes an RGBA pixel buffer as a standard PNG file.
 * @param {number} size - Width and height in pixels
 * @param {Buffer} rgba - RGBA pixel bytes
 * @returns {Buffer} Complete PNG file buffer
 */
function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA color type
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter type None
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
for (const size of SIZES) {
  const rgba = renderIconPixels(size);
  const png = encodePng(size, rgba);
  const target = path.join(OUTPUT_DIR, `icon${size}.png`);
  fs.writeFileSync(target, png);
  console.log(`Generated ${path.relative(process.cwd(), target)} (${png.length} bytes)`);
}
