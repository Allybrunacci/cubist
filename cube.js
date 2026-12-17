/* Cubist — the cube itself: sticker places, twists and turning the whole cube, for a cube of any size N (2×2 Pocket,
   3×3, 4×4 Big). Stickers live in a fixed "home" frame. The way the cube faces you is a rotation matrix M
   (view = M · home), so turning the whole cube never moves a sticker and undo only has to remember twists.
   Positions are in cubies, centred on the middle of the cube: from -h to h, where h = (N - 1) / 2. A layer is one of
   those positions along an axis (for a 3×3: -1, 0 and 1), or 'all' for the whole cube. */
'use strict';

const FACES = ['U', 'L', 'F', 'R', 'B', 'D'];
// For each face, seen from outside: its outward normal, which way is right and which way is up (right × up = normal).
const FACE_DEF = {
  U: { n: [0, 1, 0], r: [1, 0, 0], u: [0, 0, -1] },
  L: { n: [-1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] },
  F: { n: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] },
  R: { n: [1, 0, 0], r: [0, 0, -1], u: [0, 1, 0] },
  B: { n: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] },
  D: { n: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },
};
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vscale = (a, k) => [a[0] * k + 0, a[1] * k + 0, a[2] * k + 0];
const vkey = (p, n) => `${p.join(',')}|${n.join(',')}`;
// Where the sticker at a face's row and column sits, in a cube of half-width h.
const placeOf = (d, h, row, col) => vadd(vadd(vscale(d.n, h), vscale(d.r, col - h)), vscale(d.u, h - row));

// A quarter turn of a vector about axis (0 x, 1 y, 2 z), q quarter turns, right-hand rule.
function rotQ(v, axis, q) {
  let [x, y, z] = v;
  q = ((q % 4) + 4) % 4;
  for (let k = 0; k < q; k++) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x + 0, y + 0, z + 0];
}

/* ---------- a cube of size N: its sticker places (face by face, row by row), layers, pieces and twists ---------- */
const GEOMS = {};
function geom(N = 3) {
  if (GEOMS[N]) return GEOMS[N];
  const h = (N - 1) / 2;
  const g = { N, h, cells: N * N, size: 6 * N * N, SLOTS: [], SLOT_AT: new Map(), PERMS: new Map(), layers: [] };
  FACES.forEach((f, fi) => {
    const d = FACE_DEF[f];
    for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) {
      const p = placeOf(d, h, row, col);
      const i = fi * N * N + row * N + col;
      g.SLOTS.push({ i, f, cell: row * N + col, p, n: d.n.slice() });
      g.SLOT_AT.set(vkey(p, d.n), i);
    }
  });
  for (let k = 0; k < N; k++) g.layers.push(k - h);
  // The pieces that can pop out: edges (2 stickers) and corners (3). A corner's places go round it the same way
  // every time, so turning it in your fingers moves each sticker one place on.
  const by = new Map();
  for (const s of g.SLOTS) { const k = s.p.join(','); if (!by.has(k)) by.set(k, []); by.get(k).push(s.i); }
  g.PIECES = [];
  for (const slots of by.values()) {
    if (slots.length < 2) continue;
    if (slots.length === 3) {
      const [a, b, c] = slots.map(i => g.SLOTS[i].n);
      const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (x[0] * c[0] + x[1] * c[1] + x[2] * c[2] < 0) slots.reverse();
    }
    g.PIECES.push(slots);
  }
  // The cells of a face, by kind: its four corners, the rest of its edge, and the middle.
  const cellsBy = { corners: [], edges: [], centres: [] };
  for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) {
    const c = row * N + col, er = row === 0 || row === N - 1, ec = col === 0 || col === N - 1;
    (er && ec ? cellsBy.corners : er || ec ? cellsBy.edges : cellsBy.centres).push(c);
  }
  g.corners = cellsBy.corners; g.edges = cellsBy.edges; g.centres = cellsBy.centres;
  g.allCells = Array.from({ length: N * N }, (_, i) => i);
  GEOMS[N] = g;
  return g;
}
// The size of a cube from its sticker places.
const sizeOf = state => Math.round(Math.sqrt(state.length / 6));
const G3 = geom(3);
const SLOTS = G3.SLOTS, SLOT_AT = G3.SLOT_AT, PIECES = G3.PIECES;
// An outer layer (not one in the middle) of a cube of size N.
const isOuter = (layer, N = 3) => layer === 'all' || Math.abs(layer) === (N - 1) / 2;

// perm[i] = where the sticker at place i goes.
function permFor(axis, layer, dir, N = 3) {
  const g = geom(N);
  const k = `${axis}|${layer}|${dir}`;
  if (g.PERMS.has(k)) return g.PERMS.get(k);
  const perm = g.SLOTS.map(s => {
    if (layer !== 'all' && s.p[axis] !== layer) return s.i;
    return g.SLOT_AT.get(vkey(rotQ(s.p, axis, dir), rotQ(s.n, axis, dir)));
  });
  g.PERMS.set(k, perm);
  return perm;
}
function applyMove(state, axis, layer, dir) {
  const n = state.length;
  const perm = permFor(axis, layer, dir, sizeOf(state));
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[perm[i]] = state[i];
  return out;
}

/* ---------- which way the cube faces you ---------- */
const M_ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const matVec = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2] + 0, M[3] * v[0] + M[4] * v[1] + M[5] * v[2] + 0, M[6] * v[0] + M[7] * v[1] + M[8] * v[2] + 0];
const matTVec = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2] + 0, M[1] * v[0] + M[4] * v[1] + M[7] * v[2] + 0, M[2] * v[0] + M[5] * v[1] + M[8] * v[2] + 0];
function matMul(A, B) {
  const C = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) C[r * 3 + c] += A[r * 3 + k] * B[k * 3 + c];
  return C.map(v => v + 0);
}
function rotMat(axis, q) {
  const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => rotQ(e, axis, q));
  return [cols[0][0], cols[1][0], cols[2][0], cols[0][1], cols[1][1], cols[2][1], cols[0][2], cols[1][2], cols[2][2]];
}
// Turning the whole cube a quarter about a view axis (as you see it).
const turnView = (M, axis, dir) => matMul(rotMat(axis, dir), M);
// A twist you make on screen, in the cube's own frame.
function viewToHome(M, axis, layer, dir) {
  const e = [0, 0, 0];
  e[axis] = 1;
  const h = matTVec(M, e);
  const b = h.findIndex(v => v !== 0);
  const s = h[b];
  return { axis: b, layer: layer === 'all' ? 'all' : s * layer + 0, dir: s * dir };
}
// The places of a face as you see it (view face U, L, F, R, B or D), in reading order.
function viewFace(M, f, N = 3) {
  const g = geom(N), d = FACE_DEF[f];
  const out = [];
  for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) {
    out.push(g.SLOT_AT.get(vkey(matTVec(M, placeOf(d, g.h, row, col)), matTVec(M, d.n))));
  }
  return out;
}
const FRONT_OF = M => viewFace(M, 'F');

// Standard cube notation, as you see it: R U R' U' and so on. Layer 1 is the outer layer (h on a cube of size N);
// the middle layers M, E and S are only there on an odd cube.
const NOTATION = {
  R: [0, 1, -1], L: [0, -1, 1], U: [1, 1, -1], D: [1, -1, 1], F: [2, 1, -1], B: [2, -1, 1],
  M: [0, 0, 1], E: [1, 0, 1], S: [2, 0, -1], x: [0, 'all', -1], y: [1, 'all', -1], z: [2, 'all', -1],
};
function parseMoves(str, N = 3) {
  const h = (N - 1) / 2;
  return String(str).trim().split(/\s+/).filter(Boolean).map(t => {
    const m = /^([RLUDFBMESxyz])(2|'|’)?$/.exec(t);
    if (!m) throw new Error('Bad move ' + t);
    const [axis, layer, dir] = NOTATION[m[1]];
    if (layer === 0 && N % 2 === 0) throw new Error('No middle layer on a cube of size ' + N);
    return { axis, layer: layer === 'all' ? 'all' : layer * h + 0, dir: m[2] === "'" || m[2] === '’' ? -dir : dir, twice: m[2] === '2' };
  });
}
// A notation key's layer on a cube of size N, for the keyboard (null if it has none there).
const keyLayer = (layer, N = 3) => (layer === 'all' ? 'all' : layer === 0 ? (N % 2 ? 0 : null) : layer * (N - 1) / 2);
