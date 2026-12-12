import zlib from "node:zlib";
import fs from "node:fs";

const CREAM = [0xFA, 0xF5, 0xEC];
const CHARCOAL = [0x2A, 0x23, 0x20];
const GOLD = [0xC9, 0xA2, 0x27];

const SS = 4;

function roundedRectCover(u, v, x0, y0, x1, y1, r) {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  const cx = Math.min(Math.max(u, x0 + r), x1 - r);
  const cy = Math.min(Math.max(v, y0 + r), y1 - r);
  const dx = u - cx, dy = v - cy;
  return dx * dx + dy * dy <= r * r;
}

function inEllipse(u, v, cx, cy, rx, ry) {
  const nx = (u - cx) / rx, ny = (v - cy) / ry;
  return nx * nx + ny * ny <= 1;
}

function sampleColor(u, v, S) {
  const pad = 0.035;
  const r = 0.22;
  if (!roundedRectCover(u, v, pad, pad, 1 - pad, 1 - pad, r)) return null;

  if (roundedRectCover(u, v, 0.300, 0.845, 0.700, 0.888, 0.0215)) return GOLD;

  const stemX = 0.345;
  const stem = u >= 0.235 && u <= stemX && v >= 0.235 && v <= 0.765;

  const ocx = stemX, ocy = 0.5, orx = 0.345, ory = 0.265;
  const icx = stemX + 0.080, icy = 0.5, irx = orx - 0.118, iry = ory - 0.118;
  const inOuter = inEllipse(u, v, ocx, ocy, orx, ory);
  const inInner = inEllipse(u, v, icx, icy, irx, iry);
  const bowl = inOuter && !inInner && u >= 0.300;

  if (stem || bowl) return CHARCOAL;
  return CREAM;
}

function render(S) {
  const W = S * SS;
  const acc = new Float64Array(W * W * 3);
  const alp = new Float64Array(W * W);

  for (let y = 0; y < W; y++) {
    const v = (y + 0.5) / W;
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const i = y * W + x;
      const c = sampleColor(u, v, S);
      if (!c) continue;
      acc[i * 3] = c[0] / 255;
      acc[i * 3 + 1] = c[1] / 255;
      acc[i * 3 + 2] = c[2] / 255;
      alp[i] = 1;
    }
  }

  const out = Buffer.alloc(S * S * 4);
  const n = SS * SS;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = (y * SS + sy) * W + (x * SS + sx);
          const aa = alp[i];
          if (!aa) continue;
          r += acc[i * 3]; g += acc[i * 3 + 1]; b += acc[i * 3 + 2]; a += aa;
        }
      }
      const o = (y * S + x) * 4;
      if (a > 0) {
        out[o] = Math.round(Math.min(1, r / a) * 255);
        out[o + 1] = Math.round(Math.min(1, g / a) * 255);
        out[o + 2] = Math.round(Math.min(1, b / a) * 255);
      }
      out[o + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = c ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

for (const [s, file] of [[512, "app/icon.png"], [180, "app/apple-icon.png"]]) {
  const png = encodePNG(s, render(s));
  fs.writeFileSync(file, png);
  console.log(file, png.length, "bytes");
}

