/* Cubist — artwork: the sticker symbols (one per colour, if you switch them on), the title, the starting cubes and
   the app icon. Symbols are SVG paths in a 100 × 100 box, drawn by both the cube and the menus. */
'use strict';

const SYM = {
  leaf: { f: 'M50 13C79 25 86 58 50 87C14 58 21 25 50 13Z', s: 'M50 25V78M50 46l-11-9M50 60l11-9' },
  sun: { f: 'M50 33a17 17 0 1 1 0 34a17 17 0 1 1 0-34Z', s: 'M50 10v12M50 78v12M10 50h12M78 50h12M22 22l8.5 8.5M69.5 69.5l8.5 8.5M78 22l-8.5 8.5M30.5 69.5L22 78', ink: true },
  flower: { f: 'M50 18a13 13 0 0 1 12.7 16a13 13 0 0 1 9.7 21.4a13 13 0 0 1-6 18.6a13 13 0 0 1-22.8 0a13 13 0 0 1-6-18.6A13 13 0 0 1 37.3 34A13 13 0 0 1 50 18Z', hole: [50, 51, 7] },
  cloud: { f: 'M29 70a15 15 0 0 1-1-30a21 21 0 0 1 39-8a17 17 0 0 1 5 38Z' },
  wave: { s: 'M14 40q9-12 18 0t18 0t18 0t18 0M14 62q9-12 18 0t18 0t18 0t18 0' },
  heart: { f: 'M50 84C22 64 12 48 12 34a19 19 0 0 1 38-6a19 19 0 0 1 38 6c0 14-10 30-38 50Z' },
  citrus: { f: 'M50 14a36 36 0 1 1 0 72a36 36 0 1 1 0-72Z', s: 'M50 24v52M27.5 37l45 26M27.5 63l45-26' },
  berry: { f: 'M33 56a13 13 0 1 1 0 26a13 13 0 1 1 0-26ZM67 56a13 13 0 1 1 0 26a13 13 0 1 1 0-26ZM50 40a12 12 0 1 1 0 24a12 12 0 1 1 0-24ZM52 16c8-8 20-8 28-2c-8 8-20 8-28 2Z', s: 'M50 16v24M50 18L33 56M50 18L67 56', ink: true },
  star: { s: 'M50 18v64M22 34l56 32M22 66l56-32' },
  clover: { f: 'M50 50a11 11 0 1 1-2-21a11 11 0 1 1 21 2a11 11 0 1 1-2 21Z', s: 'M52 52c4 10 10 18 18 24' },
  echo: { s: 'M50 30a20 20 0 1 1 0 40a20 20 0 1 1 0-40M50 42a8 8 0 1 1 0 16a8 8 0 1 1 0-16' },
  sparkle: { f: 'M50 16L57 43L84 50L57 57L50 84L43 57L16 50L43 43Z' },
};
const STONE = { hex: '#8F8C86', ink: '#5E5B55' };
const WILD_HEX = COLOURS.map(c => c.hex);
// Plain stickers like a real cube, unless symbols are switched on in Settings.
const showSymbols = () => typeof SET !== 'undefined' && !!SET && !!SET.symbols;

// A sticker as inline SVG, for menus, packs and the collection book.
function stickerSVG(s, size = 40, snob) {
  const c = COLOURS[s.c] || COLOURS[0];
  const k = s.k || 'plain';
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  let fill = c.hex, ink = c.ink, body = '';
  if (k === 'stone') { fill = STONE.hex; ink = STONE.ink; }
  if (k === 'wild') {
    body = WILD_HEX.map((h, i) => { const a0 = (i / 6) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2; return `<path d="M50 50L${50 + 80 * Math.cos(a0)} ${50 + 80 * Math.sin(a0)}L${50 + 80 * Math.cos(a1)} ${50 + 80 * Math.sin(a1)}Z" fill="${h}"/>`; }).join('');
  }
  const sym = k === 'wild' ? SYM.star : k === 'stone' || !showSymbols() ? null : SYM[c.sym];
  const symInk = k === 'wild' ? '#FFFFFF' : ink;
  let deco = '';
  if (k === 'gold') deco = `<rect x="12" y="12" width="76" height="76" rx="9" fill="none" stroke="#E7B43A" stroke-width="7"/><path d="${SYM.sparkle.f}" transform="translate(58 8) scale(.32)" fill="#FFF3C4"/>`;
  if (k === 'glass') deco = `<path d="M14 40L40 14h20L14 60Z" fill="#fff" opacity=".42"/><rect x="11" y="11" width="78" height="78" rx="10" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3.5"/>`;
  if (k === 'lucky') deco = `<g transform="translate(58 58) scale(.34)"><circle cx="50" cy="50" r="48" fill="#1F6B43"/><path d="${SYM.clover.f}" fill="#BFE8C8"/><path d="${SYM.clover.s}" stroke="#BFE8C8" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  if (k === 'echo') deco = `<g transform="translate(58 58) scale(.34)"><circle cx="50" cy="50" r="48" fill="#3D3550"/><path d="${SYM.echo.s}" stroke="#E6DDF7" stroke-width="8" fill="none"/></g>`;
  if (k === 'stone') deco = '<circle cx="32" cy="35" r="5" fill="#77746E"/><circle cx="65" cy="30" r="3.5" fill="#AAA7A0"/><circle cx="58" cy="65" r="6" fill="#77746E"/><circle cx="30" cy="68" r="3" fill="#AAA7A0"/><circle cx="73" cy="54" r="3" fill="#77746E"/>';
  const f = s.f && FINISHES[s.f] ? s.f : '';
  let weave = '';
  if (f === 'carbon') { for (let y = 9; y < 91; y += 10) for (let x = 9; x < 91; x += 10) if (((x + y - 18) / 10) % 2 === 0) weave += `<rect x="${x}" y="${y}" width="10" height="10" fill="#000" opacity=".3"/>`; }
  if (f === 'neon') deco += '<rect x="4" y="4" width="92" height="92" rx="15" fill="none" stroke="#5CF9FF" stroke-opacity=".45" stroke-width="8"/><rect x="5" y="5" width="90" height="90" rx="14" fill="none" stroke="#5CF9FF" stroke-width="3"/>';
  if (f === 'glitter') deco += [[24, 28, '#fff'], [46, 18, '#FFE58A'], [70, 34, '#fff'], [32, 54, '#FFE58A'], [58, 62, '#fff'], [74, 76, '#FFE58A'], [24, 78, '#fff'], [50, 40, '#fff']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${c}"/>`).join('');
  if (f === 'matte') deco += '<circle cx="26" cy="74" r="9" fill="#1A1A1A"/><circle cx="23" cy="71" r="3" fill="#9A9A9A"/>';
  const sheen = f === 'matte' ? '' : '<path d="M9 9h82v30C60 44 30 34 9 50Z" fill="#fff" opacity=".14"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><rect x="9" y="9" width="82" height="82" rx="11"/></clipPath></defs>
    <rect x="1" y="1" width="98" height="98" rx="16" fill="#141414"/>
    <g clip-path="url(#${id})"><rect width="100" height="100" fill="${fill}"/>${body}${weave}${sheen}</g>
    ${sym ? symPaths(sym, symInk, 0.62, k === 'wild' ? 1 : 0.78, fill) : ''}${deco}</svg>`;
}
function symPaths(sym, ink, scale, opacity, bg) {
  const t = `transform="translate(${50 - 50 * scale} ${50 - 50 * scale}) scale(${scale})"`;
  let out = '';
  if (sym.f) out += `<path d="${sym.f}" fill="${ink}" opacity="${opacity}" ${t}/>`;
  if (sym.hole) out += `<circle cx="${sym.hole[0]}" cy="${sym.hole[1]}" r="${sym.hole[2]}" fill="${bg}" ${t}/>`;
  const cut = sym.f && !sym.ink;
  if (sym.s) out += `<path d="${sym.s}" fill="none" stroke="${cut ? bg : ink}" stroke-width="${cut ? 5 : sym.f ? 6 : 9}" stroke-linecap="round" stroke-linejoin="round" opacity="${cut ? 0.85 : opacity}" ${t}/>`;
  return out;
}

/* ---------- an isometric cube, painted ---------- */
function isoCube(cx, cy, u, faces, opts = {}) {
  const P = (x, y, z) => [cx + (x - z) * 0.866 * u, cy + (x + z) * 0.5 * u - y * u];
  const q = (pts) => pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const ins = 0.07;
  let out = '';
  const body = opts.body || '#151515';
  out += `<polygon points="${q([P(0, 3, 0), P(3, 3, 0), P(3, 3, 3), P(0, 3, 3)])}" fill="${body}"/>`;
  out += `<polygon points="${q([P(0, 3, 3), P(3, 3, 3), P(3, 0, 3), P(0, 0, 3)])}" fill="${body}"/>`;
  out += `<polygon points="${q([P(3, 3, 3), P(3, 3, 0), P(3, 0, 0), P(3, 0, 3)])}" fill="${body}"/>`;
  // n stickers along each edge (3 for a 3×3), each k units across
  const n = opts.n || 3, k = 3 / n, e = ins * k;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const top = faces.top[j * n + i], left = faces.left[j * n + i], right = faces.right[j * n + i];
    const a = i * k, b = j * k;
    out += `<polygon points="${q([P(a + e, 3, b + e), P(a + k - e, 3, b + e), P(a + k - e, 3, b + k - e), P(a + e, 3, b + k - e)])}" fill="${top}"/>`;
    out += `<polygon points="${q([P(a + e, 3 - b - e, 3), P(a + k - e, 3 - b - e, 3), P(a + k - e, 3 - b - k + e, 3), P(a + e, 3 - b - k + e, 3)])}" fill="${left}"/>`;
    out += `<polygon points="${q([P(3, 3 - b - e, 3 - a - e), P(3, 3 - b - e, 3 - a - k + e), P(3, 3 - b - k + e, 3 - a - k + e), P(3, 3 - b - k + e, 3 - a - e)])}" fill="${right}"/>`;
  }
  out += `<polygon points="${q([P(0, 3, 3), P(3, 3, 3), P(3, 0, 3), P(0, 0, 3)])}" fill="#000" opacity=".10"/>`;
  out += `<polygon points="${q([P(3, 3, 3), P(3, 3, 0), P(3, 0, 0), P(3, 0, 3)])}" fill="#000" opacity=".24"/>`;
  return out;
}
const HC = COLOURS.map(c => c.hex);
const GOLD_HEX = '#FFC93D';
const ART = {
  // The title: one letter on each of the six sticker colours.
  logo() {
    const order = [2, 5, 1, 0, 4, 3];
    return `<h1 class="logo" aria-label="Cubist">${'CUBIST'.split('').map((ch, i) => {
      const c = COLOURS[order[i]];
      const dark = order[i] === 1 || order[i] === 3;
      return `<span class="tile" style="--c:${c.hex};--ink:${dark ? '#141414' : '#FFFFFF'};--i:${i}" aria-hidden="true">${ch}</span>`;
    }).join('')}</h1>`;
  },
  // Each starting cube, as a little isometric drawing.
  cube(type, u = 15) {
    const [G, Y, R, W, B, O] = HC;
    let faces = { top: [W, W, Y, W, W, W, O, W, W], left: [G, G, G, R, G, G, G, B, G], right: [R, R, R, R, R, W, R, R, R] };
    let body = '#151515';
    if (type === 'gilded') faces = { top: [W, GOLD_HEX, W, W, W, W, W, W, GOLD_HEX], left: [G, G, G, G, GOLD_HEX, G, G, G, G], right: [R, R, GOLD_HEX, R, R, R, R, R, R] };
    if (type === 'triad') faces = { top: [Y, Y, G, Y, Y, R, Y, Y, Y], left: [G, G, G, R, G, G, G, Y, G], right: [R, R, R, R, R, G, R, R, R] };
    if (type === 'abstract') { faces = { top: [O, W, B, Y, W, G, W, R, W], left: [G, Y, G, B, G, O, R, G, W], right: [R, B, R, Y, R, W, O, R, G] }; body = '#E9ECEF'; }
    let n = 3;
    if (type === 'pocket') { n = 2; faces = { top: [W, W, Y, W], left: [G, G, G, R], right: [R, B, R, R] }; }
    if (type === 'big') { n = 4; faces = { top: [W, W, W, Y, W, W, W, W, O, W, W, W, W, W, B, W], left: [G, G, G, G, G, R, G, G, G, G, G, Y, G, G, G, G], right: [R, R, R, R, R, R, W, R, R, G, R, R, R, R, R, R] }; }
    return `<svg viewBox="0 0 ${Math.round(u * 6)} ${Math.round(u * 6.4)}" width="${Math.round(u * 6)}" height="${Math.round(u * 6.4)}" aria-hidden="true">${isoCube(u * 3, u * 3.2, u, faces, { body, n })}</svg>`;
  },
  // The app icon: a cube on a navy speed mat.
  icon(size = 512, bg = true) {
    const [G, Y, R, W, B, O] = HC;
    const faces = { top: [W, W, W, W, W, W, W, W, W], left: [O, O, O, G, G, G, G, G, G], right: [G, G, G, R, R, R, R, R, R] };
    let grid = '';
    for (let i = 0; i <= 512; i += 64) grid += `<path d="M${i} 0V512M0 ${i}H512" stroke="#FFFFFF" stroke-opacity=".08" stroke-width="3"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">${bg ? `<defs><radialGradient id="glow" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#2F5A86"/><stop offset="1" stop-color="#142230"/></radialGradient></defs><rect width="512" height="512" fill="url(#glow)"/>${grid}<ellipse cx="256" cy="452" rx="170" ry="22" fill="#000" opacity=".35"/>` : ''}${isoCube(256, 262, 68, faces, { body: '#121212' })}</svg>`;
  },
};
