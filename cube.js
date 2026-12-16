/* Cubist — the cube itself: 54 sticker places, twists and turning the whole cube.
   Stickers live in a fixed "home" frame. The way the cube faces you is a rotation matrix M (view = M · home), so
   turning the whole cube never moves a sticker and undo only has to remember twists. */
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
const vscale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vkey = (p, n) => `${p.join(',')}|${n.join(',')}`;

// Sticker place i: face FACES[i/9], cell i%9 in reading order as seen from outside the face.
const SLOTS = [];
const SLOT_AT = new Map();
FACES.forEach((f, fi) => {
  const d = FACE_DEF[f];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const p = vadd(vadd(d.n, vscale(d.r, col - 1)), vscale(d.u, 1 - row));
    const i = fi * 9 + row * 3 + col;
    SLOTS.push({ i, f, cell: row * 3 + col, p, n: d.n.slice() });
    SLOT_AT.set(vkey(p, d.n), i);
  }
});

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

// perm[i] = where the sticker at place i goes. layer is -1, 0, 1, or 'all' for the whole cube.
const PERMS = new Map();
function permFor(axis, layer, dir) {
  const k = `${axis}${layer}${dir}`;
  if (PERMS.has(k)) return PERMS.get(k);
  const perm = SLOTS.map(s => {
    if (layer !== 'all' && s.p[axis] !== layer) return s.i;
    return SLOT_AT.get(vkey(rotQ(s.p, axis, dir), rotQ(s.n, axis, dir)));
  });
  PERMS.set(k, perm);
  return perm;
}
function applyMove(state, axis, layer, dir) {
  const perm = permFor(axis, layer, dir);
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = state[i];
  return out;
}

/* ---------- which way the cube faces you ---------- */
const M_ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const matVec = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const matTVec = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]];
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
  return { axis: b, layer: layer === 'all' ? 'all' : s * layer, dir: s * dir };
}
// The places of a face as you see it (view face U, L, F, R, B or D), in reading order.
function viewFace(M, f) {
  const d = FACE_DEF[f];
  const out = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const pv = vadd(vadd(d.n, vscale(d.r, col - 1)), vscale(d.u, 1 - row));
    out.push(SLOT_AT.get(vkey(matTVec(M, pv), matTVec(M, d.n))));
  }
  return out;
}
const FRONT_OF = M => viewFace(M, 'F');

// The pieces of the cube that can pop out: edges (2 stickers) and corners (3), as places in the home frame. A corner's
// places go round it the same way every time, so turning it in your fingers moves each sticker one place on.
const PIECES = (() => {
  const by = new Map();
  for (const s of SLOTS) { const k = s.p.join(','); if (!by.has(k)) by.set(k, []); by.get(k).push(s.i); }
  const out = [];
  for (const slots of by.values()) {
    if (slots.length < 2) continue;
    if (slots.length === 3) {
      const [a, b, c] = slots.map(i => SLOTS[i].n);
      const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (x[0] * c[0] + x[1] * c[1] + x[2] * c[2] < 0) slots.reverse();
    }
    out.push(slots);
  }
  return out;
})();

// Standard cube notation, as you see it: R U R' U' and so on.
const NOTATION = {
  R: [0, 1, -1], L: [0, -1, 1], U: [1, 1, -1], D: [1, -1, 1], F: [2, 1, -1], B: [2, -1, 1],
  M: [0, 0, 1], E: [1, 0, 1], S: [2, 0, -1], x: [0, 'all', -1], y: [1, 'all', -1], z: [2, 'all', -1],
};
function parseMoves(str) {
  return String(str).trim().split(/\s+/).filter(Boolean).map(t => {
    const m = /^([RLUDFBMESxyz])(2|'|’)?$/.exec(t);
    if (!m) throw new Error('Bad move ' + t);
    const [axis, layer, dir] = NOTATION[m[1]];
    return { axis, layer, dir: m[2] === "'" || m[2] === '’' ? -dir : dir, twice: m[2] === '2' };
  });
}
