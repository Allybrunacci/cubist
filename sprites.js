/* Cubist — pixel-art sprites. Icon masks come from spritedata.js (game-icons.net silhouettes, CC BY 3.0); stickers,
   sticker sheets and algorithm grids are drawn here. Each sprite is drawn once per colour scheme into a 24 × 24 canvas
   and kept as an image URL, so cards can be plain HTML. */
'use strict';

// base, lit edge, shaded edge, outline
const SPR_PAL = {
  1: ['#8FA0B0', '#D5DEE6', '#58646F', '#1A1D21'],
  2: ['#3D8BFF', '#A8CCFF', '#1C4FA0', '#0E1A2E'],
  3: ['#F04A4F', '#FFB1B3', '#8E1E23', '#2A0A0B'],
  4: ['#B96CFF', '#E8CCFF', '#6A2FA6', '#22103A'],
  gold: ['#FFC93D', '#FFF0B8', '#B07A00', '#2E1F00'],
  bronze: ['#D08A4E', '#F3C9A0', '#8A4F22', '#2A1406'],
  boss: ['#FF4D4D', '#FFC2C2', '#9A1F1F', '#2A0A0B'],
  tool: ['#FF9A1F', '#FFD9A8', '#A85A00', '#2E1A00'],
  trick: ['#2CD4E0', '#B5F6FA', '#0E7F88', '#06262A'],
  white: ['#F3F4F6', '#FFFFFF', '#AEB8C2', '#0B1117'],
  dim: ['#5A636E', '#7C8591', '#3A4049', '#0B1117'],
};
const RARITY_RIM = { 1: '#8C99A6', 2: '#2B7FFF', 3: '#E0393F', 4: '#B96CFF' };
const SPR_CACHE = new Map();
const SPR_MASKS = new Map();

function sprMask(key) {
  if (SPR_MASKS.has(key)) return SPR_MASKS.get(key);
  const b64 = typeof SPR_BITS !== 'undefined' && SPR_BITS[key];
  const n = SPR_N, m = new Uint8Array(n * n);
  if (b64) {
    const bin = atob(b64);
    for (let i = 0; i < n * n; i++) m[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  }
  SPR_MASKS.set(key, m);
  return m;
}
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// An icon: lit pixels along the top and left, shaded along the bottom and right, and a dark outline.
function drawMask(x, m, pal) {
  const n = SPR_N, N = n + 2;
  const img = x.createImageData(N, N);
  const [base, light, dark, line] = pal.map(hexRGB);
  const at = (i, j) => (i >= 0 && j >= 0 && i < n && j < n ? m[j * n + i] : 0);
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
    let c = null;
    if (at(i, j)) c = !at(i - 1, j - 1) || !at(i, j - 1) ? light : !at(i + 1, j + 1) || !at(i, j + 1) ? dark : base;
    else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) c = line;
    if (c) img.data.set([c[0], c[1], c[2], 255], ((j + 1) * N + (i + 1)) * 4);
  }
  x.putImageData(img, 0, 0);
}
const px = (x, c, X, Y, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
function shadeHex(h, k) {
  const [r, g, b] = hexRGB(h);
  const f = v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}

// A sticker, in pixels: black plastic around it, a sheen along the top, and the marks of its kind and finish.
function drawStickerPx(x, kind, ci, fin) {
  const col = (COLOURS[ci] || COLOURS[2]).hex;
  px(x, '#0B0D10', 2, 1, 20, 22); px(x, '#0B0D10', 1, 2, 22, 20);
  let fill = col;
  if (kind === 'stone') fill = '#8F8C86';
  if (kind === 'glass') fill = '#BFE3FF';
  if (kind === 'gold') fill = '#FFC93D';
  px(x, fill, 4, 3, 16, 18); px(x, fill, 3, 4, 18, 16);
  if (kind === 'wild') {
    COLOURS.forEach((c, i) => { px(x, c.hex, 3 + i * 3, 4, 3, 16); });
    px(x, COLOURS[0].hex, 4, 3, 2, 1); px(x, COLOURS[5].hex, 18, 20, 2, 1);
  }
  if (fin === 'carbon') for (let Y = 4; Y < 20; Y += 2) for (let X = 4; X < 20; X += 2) if (((X + Y) / 2) % 2 === 0) px(x, 'rgba(0,0,0,.34)', X, Y, 2, 2);
  // sheen (a matte finish has none)
  if (fin !== 'matte') {
    px(x, 'rgba(255,255,255,.45)', 4, 4, 10, 1); px(x, 'rgba(255,255,255,.3)', 4, 5, 1, 6);
    px(x, 'rgba(0,0,0,.18)', 4, 19, 16, 1); px(x, 'rgba(0,0,0,.18)', 19, 6, 1, 14);
  }
  if (kind === 'gold') {
    px(x, '#B07A00', 5, 5, 14, 1); px(x, '#B07A00', 5, 18, 14, 1); px(x, '#B07A00', 5, 5, 1, 14); px(x, '#B07A00', 18, 5, 1, 14);
    px(x, '#FFF6CF', 14, 7, 1, 5); px(x, '#FFF6CF', 12, 9, 5, 1);
  }
  if (kind === 'glass') { for (let k = 0; k < 9; k++) px(x, '#FFFFFF', 6 + k, 14 - k, 2, 1); px(x, '#FFFFFF', 4, 3, 16, 1); }
  if (kind === 'stone') { [[7, 8, 2], [14, 7, 1], [12, 13, 2], [7, 15, 1], [16, 15, 1]].forEach(([a, b, s]) => px(x, '#5E5B55', a, b, s + 1, s + 1)); }
  if (kind === 'lucky') { px(x, '#1F6B43', 13, 13, 6, 6); px(x, '#BFE8C8', 15, 14, 2, 2); px(x, '#BFE8C8', 14, 15, 4, 2); }
  if (kind === 'echo') { px(x, '#3D3550', 13, 13, 6, 6); px(x, '#E6DDF7', 14, 14, 4, 1); px(x, '#E6DDF7', 14, 17, 4, 1); px(x, '#E6DDF7', 14, 14, 1, 4); px(x, '#E6DDF7', 17, 14, 1, 4); }
  if (fin === 'neon') { px(x, '#5CF9FF', 2, 1, 20, 1); px(x, '#5CF9FF', 2, 22, 20, 1); px(x, '#5CF9FF', 1, 2, 1, 20); px(x, '#5CF9FF', 22, 2, 1, 20); px(x, 'rgba(92,249,255,.55)', 4, 3, 16, 1); px(x, 'rgba(92,249,255,.55)', 4, 20, 16, 1); px(x, 'rgba(92,249,255,.55)', 3, 4, 1, 16); px(x, 'rgba(92,249,255,.55)', 20, 4, 1, 16); }
  if (fin === 'glitter') [[6, 7], [11, 5], [16, 9], [8, 13], [14, 15], [17, 18], [6, 18], [12, 10]].forEach(([a, b], i) => px(x, i % 2 ? '#FFE58A' : '#FFFFFF', a, b, 1, 1));
  if (fin === 'matte') { px(x, '#1A1A1A', 5, 15, 4, 4); px(x, '#9A9A9A', 6, 16, 1, 1); }
}
const FIN_COLOUR = { carbon: 2, neon: 4, glitter: 5, matte: 0 };
// A sheet of stickers in one colour, one already peeled off.
function drawSheet(x, ci) {
  const col = (COLOURS[ci] || COLOURS[0]).hex;
  px(x, '#0B1117', 1, 1, 22, 22); px(x, '#E9ECEF', 2, 2, 20, 20);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const X = 3 + c * 6, Y = 3 + r * 6;
    if (r === 0 && c === 2) { px(x, '#C9CFD6', X, Y, 5, 5); continue; }
    px(x, '#0B1117', X, Y, 5, 5); px(x, col, X + 1, Y + 1, 3, 3); px(x, shadeHex(col, 0.45), X + 1, Y + 1, 2, 1);
  }
}
// An algorithm: the pattern it levels up, lit on a little face (2×2, 3×3 or 4×4, like the pattern's cube).
function drawAlg(x, pid) {
  const P = PAT[pid];
  const n = (P && P.n) || 3;
  const on = new Set(P ? P.cells : []);
  const two = P && Array.isArray(P.two) ? new Set(P.two) : null;
  px(x, '#0B0D10', 1, 1, 22, 22);
  const step = Math.floor(21 / n), size = step - 1, off = 1 + Math.floor((22 - step * n + 1) / 2);
  for (let i = 0; i < n * n; i++) {
    const X = off + (i % n) * step, Y = off + Math.floor(i / n) * step;
    const c = two && two.has(i) ? '#2B7FFF' : on.has(i) ? '#FFD400' : '#2E3640';
    px(x, c, X, Y, size, size);
    if (on.has(i) || (two && two.has(i))) px(x, 'rgba(255,255,255,.5)', X, Y, Math.max(2, size - 2), 1);
  }
}

// A face in the checkerboard that Pons Asinorum makes on a solved cube.
function drawPons(x) {
  px(x, '#0B0D10', 1, 1, 22, 22);
  for (let i = 0; i < 9; i++) {
    const X = 2 + (i % 3) * 7, Y = 2 + Math.floor(i / 3) * 7;
    const c = i % 2 ? '#FFD400' : '#F7F7F2';
    px(x, c, X, Y, 6, 6);
    px(x, 'rgba(255,255,255,.55)', X, Y, 4, 1);
    px(x, 'rgba(0,0,0,.18)', X, Y + 5, 6, 1);
  }
}

function spriteURL(key, pal = 1) {
  const id = key + '|' + pal;
  const hit = SPR_CACHE.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const x = c.getContext('2d');
  if (key.startsWith('sheet:')) drawSheet(x, +key.slice(6));
  else if (key.startsWith('stk:')) { const [, kind, ci, fin] = key.split(':'); drawStickerPx(x, kind, ci == null || ci === '' ? 2 : +ci, fin); }
  else if (key.startsWith('fin:')) { const fin = key.slice(4); drawStickerPx(x, 'plain', FIN_COLOUR[fin] == null ? 2 : FIN_COLOUR[fin], fin); }
  else if (key.startsWith('alg:')) drawAlg(x, key.slice(4));
  else if (key === 'face:pons') drawPons(x);
  else drawMask(x, sprMask(key), SPR_PAL[pal] || SPR_PAL[1]);
  const url = c.toDataURL('image/png');
  SPR_CACHE.set(id, url);
  return url;
}
const sprImg = (key, pal, size, cls) => `<img class="spr${cls ? ' ' + cls : ''}" src="${spriteURL(key, pal)}" width="${size}" height="${size}" alt="" draggable="false">`;
