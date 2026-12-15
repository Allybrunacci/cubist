/* Cubist — artwork: the sticker symbols (one per colour, so colour is never the only clue), the home painting
   and the app icon. Symbols are SVG paths in a 100 × 100 box, drawn by both the cube and the menus. */
'use strict';

const SYM = {
  leaf: { f: 'M50 13C79 25 86 58 50 87C14 58 21 25 50 13Z', s: 'M50 25V78M50 46l-11-9M50 60l11-9' },
  sun: { f: 'M50 33a17 17 0 1 1 0 34a17 17 0 1 1 0-34Z', s: 'M50 10v12M50 78v12M10 50h12M78 50h12M22 22l8.5 8.5M69.5 69.5l8.5 8.5M78 22l-8.5 8.5M30.5 69.5L22 78', ink: true },
  flower: { f: 'M50 18a13 13 0 0 1 12.7 16a13 13 0 0 1 9.7 21.4a13 13 0 0 1-6 18.6a13 13 0 0 1-22.8 0a13 13 0 0 1-6-18.6A13 13 0 0 1 37.3 34A13 13 0 0 1 50 18Z', hole: [50, 51, 7] },
  cloud: { f: 'M29 70a15 15 0 0 1-1-30a21 21 0 0 1 39-8a17 17 0 0 1 5 38Z' },
  wave: { s: 'M14 40q9-12 18 0t18 0t18 0t18 0M14 62q9-12 18 0t18 0t18 0t18 0' },
  berry: { f: 'M33 56a13 13 0 1 1 0 26a13 13 0 1 1 0-26ZM67 56a13 13 0 1 1 0 26a13 13 0 1 1 0-26ZM50 40a12 12 0 1 1 0 24a12 12 0 1 1 0-24ZM52 16c8-8 20-8 28-2c-8 8-20 8-28 2Z', s: 'M50 16v24M50 18L33 56M50 18L67 56', ink: true },
  star: { s: 'M50 18v64M22 34l56 32M22 66l56-32' },
  clover: { f: 'M50 50a11 11 0 1 1-2-21a11 11 0 1 1 21 2a11 11 0 1 1-2 21Z', s: 'M52 52c4 10 10 18 18 24' },
  echo: { s: 'M50 30a20 20 0 1 1 0 40a20 20 0 1 1 0-40M50 42a8 8 0 1 1 0 16a8 8 0 1 1 0-16' },
  sparkle: { f: 'M50 16L57 43L84 50L57 57L50 84L43 57L16 50L43 43Z' },
};
const STONE = { hex: '#9A948A', ink: '#5E5850' };
const WILD_HEX = COLOURS.map(c => c.hex);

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
  const sym = k === 'wild' ? SYM.star : k === 'stone' ? null : SYM[c.sym];
  const symInk = k === 'wild' ? '#FFFFFF' : ink;
  let deco = '';
  if (k === 'gold') deco = `<rect x="4" y="4" width="92" height="92" rx="18" fill="none" stroke="#E7B43A" stroke-width="9"/><path d="${SYM.sparkle.f}" transform="translate(62 4) scale(.34)" fill="#FFF3C4"/>`;
  if (k === 'glass') deco = `<path d="M8 40L40 8h22L8 62Z" fill="#fff" opacity=".42"/><rect x="5" y="5" width="90" height="90" rx="17" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="4"/>`;
  if (k === 'lucky') deco = `<g transform="translate(60 60) scale(.38)"><circle cx="50" cy="50" r="48" fill="#2F7A4F"/><path d="${SYM.clover.f}" fill="#BFE8C8"/><path d="${SYM.clover.s}" stroke="#BFE8C8" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  if (k === 'echo') deco = `<g transform="translate(60 60) scale(.38)"><circle cx="50" cy="50" r="48" fill="#3D3550"/><path d="${SYM.echo.s}" stroke="#E6DDF7" stroke-width="8" fill="none"/></g>`;
  if (k === 'stone') deco = '<circle cx="30" cy="34" r="5" fill="#7E786F"/><circle cx="66" cy="28" r="3.5" fill="#B5AFA4"/><circle cx="58" cy="66" r="6" fill="#7E786F"/><circle cx="28" cy="70" r="3" fill="#B5AFA4"/><circle cx="76" cy="54" r="3" fill="#7E786F"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><rect x="2" y="2" width="96" height="96" rx="20"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="100" height="100" fill="${fill}"/>${body}</g>
    ${sym ? symPaths(sym, symInk, 0.72, k === 'wild' ? 1 : 0.78, fill) : ''}${deco}</svg>`;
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
  const ins = 0.09;
  let out = '';
  const body = opts.body || '#2A2420';
  out += `<polygon points="${q([P(0, 3, 0), P(3, 3, 0), P(3, 3, 3), P(0, 3, 3)])}" fill="${body}"/>`;
  out += `<polygon points="${q([P(0, 3, 3), P(3, 3, 3), P(3, 0, 3), P(0, 0, 3)])}" fill="${body}"/>`;
  out += `<polygon points="${q([P(3, 3, 3), P(3, 3, 0), P(3, 0, 0), P(3, 0, 3)])}" fill="${body}"/>`;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const top = faces.top[b * 3 + a], left = faces.left[b * 3 + a], right = faces.right[b * 3 + a];
    out += `<polygon points="${q([P(a + ins, 3, b + ins), P(a + 1 - ins, 3, b + ins), P(a + 1 - ins, 3, b + 1 - ins), P(a + ins, 3, b + 1 - ins)])}" fill="${top}"/>`;
    out += `<polygon points="${q([P(a + ins, 3 - b - ins, 3), P(a + 1 - ins, 3 - b - ins, 3), P(a + 1 - ins, 3 - b - 1 + ins, 3), P(a + ins, 3 - b - 1 + ins, 3)])}" fill="${left}"/>`;
    out += `<polygon points="${q([P(3, 3 - b - ins, 3 - a - ins), P(3, 3 - b - ins, 3 - a - 1 + ins), P(3, 3 - b - 1 + ins, 3 - a - 1 + ins), P(3, 3 - b - 1 + ins, 3 - a - ins)])}" fill="${right}"/>`;
  }
  out += `<polygon points="${q([P(0, 3, 3), P(3, 3, 3), P(3, 0, 3), P(0, 0, 3)])}" fill="#000" opacity=".10"/>`;
  out += `<polygon points="${q([P(3, 3, 3), P(3, 3, 0), P(3, 0, 0), P(3, 0, 3)])}" fill="#000" opacity=".24"/>`;
  return out;
}
const HC = COLOURS.map(c => c.hex);
const ART = {
  hero() {
    const [G, M, R, C, S, P] = HC;
    const faces = { top: [C, M, C, M, M, M, C, M, C], left: [G, G, R, G, G, R, S, G, G], right: [P, S, S, R, S, P, S, S, M] };
    return `<svg viewBox="0 0 300 250" role="img" aria-label="A painted cube on a cream studio table, with a paintbrush">
      <ellipse cx="150" cy="226" rx="104" ry="13" fill="#2D5241" opacity=".13"/>
      <path d="M40 120c-6-46 40-86 92-88c58-2 112 22 124 70c12 52-28 100-96 104C88 210 46 168 40 120Z" fill="#D7A0A6" opacity=".35"/>
      <path d="M70 70c30-34 108-44 150-6" stroke="#E28F01" stroke-width="10" stroke-linecap="round" fill="none" opacity=".35"/>
      <circle cx="56" cy="186" r="9" fill="#5E9FD0" opacity=".55"/><circle cx="252" cy="70" r="7" fill="#CC7377" opacity=".6"/><circle cx="238" cy="180" r="5" fill="#E28F01" opacity=".6"/>
      ${isoCube(150, 120, 32, faces)}
      <g transform="rotate(38 238 150)"><rect x="228" y="60" width="13" height="110" rx="6" fill="#B07A45"/><rect x="227" y="160" width="15" height="16" rx="3" fill="#C9CCD1"/><path d="M227 176h15c0 14-3 24-7.5 30c-4.5-6-7.5-16-7.5-30Z" fill="#2A2420"/><path d="M229 188h11c-1 8-2.5 14-5.5 18c-3-4-4.5-10-5.5-18Z" fill="#E28F01"/></g>
    </svg>`;
  },
  icon(size = 512, bg = true) {
    const [G, M, R, C, S, P] = HC;
    const faces = { top: [M, C, M, C, M, C, M, C, M], left: [G, G, G, R, G, R, G, G, G], right: [S, P, S, S, S, S, P, S, P] };
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">${bg ? '<rect width="512" height="512" fill="#2D5241"/><circle cx="420" cy="96" r="60" fill="#E28F01" opacity=".25"/><circle cx="90" cy="430" r="80" fill="#D7A0A6" opacity=".18"/>' : ''}${isoCube(256, 262, 68, faces, { body: '#1D1916' })}</svg>`;
  },
};
