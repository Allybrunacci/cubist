/* Cubist — finding patterns on a face and scoring them, step by step so the screen can show each one. */
'use strict';

const K_EMPTY = -2, K_NONE = -3, K_WILD = -1;

// How each sticker matches colours under the current rules. Competition Rules: special stickers act plain.
function matcher(env) {
  const smudge = env.flags.has('smudge'), blank = env.flags.has('blankcanvas');
  const group = c => (smudge ? [0, 1, 2, 3, 0, 2][c] : c);
  return s => {
    if (!s) return K_EMPTY;
    const k = env.kind(s);
    if (k === 'stone') return K_NONE;
    if (k === 'wild' || (blank && s.c === 3)) return K_WILD;
    return group(s.c);
  };
}

// One colour across these cells? Returns the colour (K_WILD if all wild) or false. odd: one sticker may differ.
function monoOf(keys, cells, odd) {
  const counts = [0, 0, 0, 0, 0, 0];
  let wild = 0, none = 0;
  for (const c of cells) {
    const k = keys[c];
    if (k === K_EMPTY) return false;
    if (k === K_WILD) wild++;
    else if (k === K_NONE) none++;
    else counts[k]++;
  }
  let best = -1;
  for (let i = 0; i < 6; i++) if (counts[i] && (best < 0 || counts[i] > counts[best])) best = i;
  const matched = wild + (best >= 0 ? counts[best] : 0);
  const misses = cells.length - matched;
  if (misses === 0) return best >= 0 ? best : K_WILD;
  if (odd && cells.length >= 4 && misses === 1) return best >= 0 ? best : K_WILD;
  return false;
}

const PAIRS = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]];
const BLOCKS = [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]];
const ROW_PAIRS = [[0, 1], [0, 2], [1, 2]];

// Every pattern on a face. face: the stickers in reading order (or null for an empty place): 4, 9 or 16 of them.
function findPatterns(face, env) {
  if (face.length === 4) return findPatterns2(face, env);
  if (face.length === 16) return findPatterns4(face, env);
  const key = matcher(env);
  const keys = face.map(key);
  const odd = env.flags.has('closeenough');
  const out = [];
  const add = (pid, cells, extra) => out.push(Object.assign({ pid, cells: cells.slice().sort((a, b) => a - b) }, extra));
  // Single: the centre, or the first sticker if the centre's empty.
  const solo = keys[4] !== K_EMPTY ? 4 : keys.findIndex(k => k !== K_EMPTY);
  if (solo >= 0) add('single', [solo]);
  for (const p of PAIRS) if (monoOf(keys, p, false) !== false) add('pair', p);
  LINES.forEach((l, i) => { if (monoOf(keys, l, false) !== false) add('line', l, { diagonal: i >= 6 }); });
  for (const b of BLOCKS) if (monoOf(keys, b, odd) !== false) add('block', b);
  if (monoOf(keys, CORNER_CELLS, odd) !== false) add('corners', CORNER_CELLS);
  const lineOk = LINES.map(l => monoOf(keys, l, false) !== false);
  for (const [a, b] of ROW_PAIRS) {
    if (lineOk[a] && lineOk[b]) add('twolines', LINES[a].concat(LINES[b]));
    if (lineOk[a + 3] && lineOk[b + 3]) add('twolines', LINES[a + 3].concat(LINES[b + 3]));
  }
  const crossCells = [1, 3, 4, 5, 7], xCells = [0, 2, 4, 6, 8], ringCells = [0, 1, 2, 3, 5, 6, 7, 8];
  if (monoOf(keys, crossCells, odd) !== false) add('cross', crossCells);
  if (monoOf(keys, xCells, odd) !== false) add('x', xCells);
  const xc = monoOf(keys, xCells, false), ec = monoOf(keys, EDGE_CELLS, false);
  if (xc !== false && ec !== false && (xc !== ec || xc === K_WILD || ec === K_WILD)) add('checker', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  if (monoOf(keys, ringCells, odd) !== false) add('ring', ringCells);
  if (monoOf(keys, [0, 1, 2, 3, 4, 5, 6, 7, 8], odd) !== false) add('full', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  // Rainbow: one sticker of each real colour (wild fills gaps), choosing special stickers first.
  const rb = rainbowCells(face, env);
  if (rb) add('rainbow', rb);
  return out;
}
function rainbowCells(face, env) {
  const pick = [];
  const wilds = [];
  const rank = s => (env.kind(s) === 'plain' ? 0 : 1);
  for (let c = 0; c < 6; c++) {
    let best = -1;
    face.forEach((s, i) => {
      if (!s) return;
      const k = env.kind(s);
      if (k === 'stone' || k === 'wild' || (env.flags.has('blankcanvas') && s.c === 3 && c !== 3)) return;
      if (s.c === c && (best < 0 || rank(s) > rank(face[best]))) best = i;
    });
    pick.push(best);
  }
  face.forEach((s, i) => { if (s && (env.kind(s) === 'wild' || (env.flags.has('blankcanvas') && s.c === 3)) && !pick.includes(i)) wilds.push(i); });
  for (let c = 0; c < 6; c++) if (pick[c] < 0) { if (!wilds.length) return null; pick[c] = wilds.shift(); }
  return pick;
}
const twoTone = (keys, a, b) => { const x = monoOf(keys, a, false), y = monoOf(keys, b, false); return x !== false && y !== false && (x !== y || x === K_WILD || y === K_WILD); };
// The Pocket cube's 2×2 faces: cells 0 1 / 2 3.
function findPatterns2(face, env) {
  const keys = face.map(matcher(env));
  const odd = env.flags.has('closeenough');
  const out = [];
  const add = (pid, cells, extra) => out.push(Object.assign({ pid, cells: cells.slice().sort((a, b) => a - b) }, extra));
  const mono = (cells, o) => monoOf(keys, cells, !!o) !== false;
  const solo = keys.findIndex(k => k !== K_EMPTY);
  if (solo >= 0) add('p2single', [solo]);
  for (const p of [[0, 1], [2, 3], [0, 2], [1, 3]]) if (mono(p)) add('p2pair', p);
  for (const p of [[0, 3], [1, 2]]) if (mono(p)) add('p2diag', p, { diagonal: true });
  for (const t of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) if (mono(t)) add('p2three', t);
  if (twoTone(keys, [0, 1], [2, 3]) || twoTone(keys, [0, 2], [1, 3])) add('p2twopair', [0, 1, 2, 3]);
  if (twoTone(keys, [0, 3], [1, 2])) add('p2checker', [0, 1, 2, 3]);
  if (mono([0, 1, 2, 3], odd)) add('p2full', [0, 1, 2, 3]);
  // Four Colours: four different colours (a wild sticker can be any of them).
  const real = keys.filter(k => k >= 0);
  if (keys.every(k => k >= 0 || k === K_WILD) && new Set(real).size === real.length) add('p2four', [0, 1, 2, 3]);
  return out;
}
// The Big cube's 4×4 faces: rows of four, 0-3, 4-7, 8-11, 12-15.
const ALL16 = Array.from({ length: 16 }, (_, i) => i);
const RING16 = [0, 1, 2, 3, 4, 7, 8, 11, 12, 13, 14, 15];
function findPatterns4(face, env) {
  const keys = face.map(matcher(env));
  const odd = env.flags.has('closeenough');
  const out = [];
  const add = (pid, cells, extra) => out.push(Object.assign({ pid, cells: cells.slice().sort((a, b) => a - b) }, extra));
  const mono = (cells, o) => monoOf(keys, cells, !!o) !== false;
  const at = (r, c) => r * 4 + c;
  // Single: a middle sticker, or the first there is.
  let solo = [5, 6, 9, 10].find(i => keys[i] !== K_EMPTY);
  if (solo == null) solo = keys.findIndex(k => k !== K_EMPTY);
  if (solo >= 0) add('p4single', [solo]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (c < 3 && mono([at(r, c), at(r, c + 1)])) add('p4pair', [at(r, c), at(r, c + 1)]);
    if (r < 3 && mono([at(r, c), at(r + 1, c)])) add('p4pair', [at(r, c), at(r + 1, c)]);
  }
  const rows = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => at(r, c))), cols = [0, 1, 2, 3].map(c => [0, 1, 2, 3].map(r => at(r, c)));
  for (const l of rows.concat(cols)) if (mono(l)) add('p4line', l);
  for (const l of [[0, 5, 10, 15], [3, 6, 9, 12]]) if (mono(l)) add('p4line', l, { diagonal: true });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const b = [at(r, c), at(r, c + 1), at(r + 1, c), at(r + 1, c + 1)]; if (mono(b, odd)) add('p4block', b); }
  if (mono([0, 3, 12, 15], odd)) add('p4corners', [0, 3, 12, 15]);
  if (mono([5, 6, 9, 10], odd)) add('p4core', [5, 6, 9, 10]);
  for (const set of [rows, cols]) {
    const ok = set.map(l => mono(l));
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) if (ok[a] && ok[b]) add('p4twolines', set[a].concat(set[b]));
  }
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const b = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.push(at(r + i, c + j));
    if (mono(b, odd)) add('p4bigblock', b);
  }
  if (mono(RING16, odd)) add('p4ring', RING16);
  const light = ALL16.filter(i => ((i >> 2) + (i & 3)) % 2 === 0), dark = ALL16.filter(i => ((i >> 2) + (i & 3)) % 2 === 1);
  if (twoTone(keys, light, dark)) add('p4checker', ALL16);
  if (mono(ALL16, odd)) add('p4full', ALL16);
  const rb = rainbowCells(face, env);
  if (rb) add('p4rainbow', rb);
  return out;
}

/* ---------- scoring ---------- */
// The charms in order, with copiers (Copycat, Knock-off) pointed at what they copy.
function resolveCharms(charms) {
  return charms.map((inst, i) => {
    let def = CHARM[inst.id], src = inst;
    const seen = new Set([i]);
    let j = i;
    while (def && def.copy) {
      j = def.copy === 'right' ? j + 1 : 0;
      if (j >= charms.length || seen.has(j)) { def = null; break; }
      seen.add(j);
      src = charms[j];
      def = CHARM[src.id];
    }
    return { inst, def: def && def !== CHARM[inst.id] ? Object.assign({}, def, { copied: true }) : def, st: src };
  });
}

// One scoring pass for one pattern. Steps record each change, for the animation.
function scorePass(env, cand) {
  const P = PAT[cand.pid];
  const lvl = env.levels[cand.pid] || 1;
  let points = P.pts + (lvl - 1) * P.lp, mult = P.mult + (lvl - 1) * P.lm;
  if (env.critic === 'skeptic') { points = Math.ceil(points / 2); mult = Math.max(1, Math.ceil(mult / 2)); }
  const base = [points, mult];
  const face = env.face;
  const keys = face.map(matcher(env));
  // Which stickers score: the pattern, every stone on the face, or everything with Splash.
  let cells = env.flags.has('splash') ? face.map((s, i) => (s ? i : -1)).filter(i => i >= 0) : cand.cells.slice();
  face.forEach((s, i) => { if (s && keys[i] === K_NONE && !cells.includes(i)) cells.push(i); });
  cells.sort((a, b) => a - b);
  const x = {
    pid: cand.pid, diagonal: !!cand.diagonal, points, mult, money: 0, steps: [], cells, n: cells.length,
    scoring: cells.map(i => face[i]), cur: null, src: null, luckyHits: 0, stones: 0,
    firstPlay: env.firstPlay, lastPlay: env.lastPlay, twistsLeft: env.twistsLeft, twistsUsed: env.twistsUsed,
    twistedSinceLast: env.twistedSinceLast, criticRound: env.criticRound, coins: env.coins, bagLeft: env.bagLeft,
    stonesOwned: env.stonesOwned, collectionSize: env.collectionSize, others: env.others, all: env.all,
    fullOther: env.fullOther, fullAll: env.fullAll, backPids: env.backPids,
    tricksDone: env.tricksDone || 0, finishesOwned: env.finishesOwned || 0, centreMatches: env.centreMatches || 0, frontFinishes: env.frontFinishes || 0,
    cellsOf: env.cellsOf || G3, collectionBase: env.collectionBase || 72,
    patternsThisRound: new Set(env.played.concat([cand.pid])).size,
    level: lvl, twistsThisPlay: env.twistsThisPlay || 0, playsMade: env.playsMade || 0, frontColours: env.frontColours || 0, favourite: env.favourite || null,
    patternsRun: new Set((env.runPids || []).concat([cand.pid])).size, timesThisRound: env.played.filter(p => p === cand.pid).length,
    kind: env.kind, finish: finishOf(env), special: s => !!s && env.kind(s) !== 'plain', isColour: (s, ci) => isColour(env, s, ci),
  };
  const log = (k, v) => x.steps.push({ k, v, src: x.src, cell: x.cur, points: x.points, mult: x.mult });
  x.pts = v => { x.points += v; log('p', v); };
  x.mul = v => { x.mult += v; log('m', v); };
  x.xm = v => { x.mult *= v; log('x', v); };
  x.cash = v => { x.money += v; log('$', v); };
  const single = famOf(cand.pid) === 'single';
  const zero = (env.critic === 'grandiose' && cand.cells.length < 5 && !single ? CRITIC.grandiose.name : '')
    || (env.critic === 'pedant' && env.played.includes(cand.pid) ? CRITIC.pedant.name : '')
    || (env.critic === 'traditionalist' && env.firstPid && env.firstPid !== cand.pid ? CRITIC.traditionalist.name : '')
    || (env.critic === 'grandiose' && single ? CRITIC.grandiose.name : '');
  if (zero) return { pid: cand.pid, cells, diagonal: !!cand.diagonal, base, points: 0, mult: 0, total: 0, steps: [], money: 0, zero, luckyHits: 0, stones: 0 };
  const lucky = env.flags.has('fourleaf') ? 2 : 1;
  cells.forEach((cell, i) => {
    const s = face[cell];
    const k = env.kind(s);
    let triggers = 1 + (k === 'echo' ? 1 : 0);
    for (const c of env.charms) if (c.def && c.def.retrig) triggers += c.def.retrig(x, c.st, s, cell, i) || 0;
    for (let t = 0; t < triggers; t++) {
      x.cur = cell;
      x.src = { t: 'sticker', cell };
      if (k === 'stone') { x.pts(50); x.stones++; } else x.pts(5);
      if (k === 'gold') x.mul(4);
      else if (k === 'glass') x.xm(2);
      else if (k === 'lucky' && !env.preview) {
        if (env.rnd() < lucky / 5) { x.mul(20); x.luckyHits++; }
        if (env.rnd() < lucky / 15) { x.cash(20); x.luckyHits++; }
      }
      const fin = x.finish(s);
      if (fin === 'carbon') x.pts(30);
      else if (fin === 'neon') x.mul(8);
      else if (fin === 'glitter') x.xm(1.5);
      for (const c of env.charms) if (c.def && c.def.sticker) { x.src = { t: 'charm', uid: c.inst.uid }; c.def.sticker(x, c.st, s, cell); }
    }
  });
  x.cur = null;
  for (const c of env.charms) if (c.def && c.def.held) { x.src = { t: 'charm', uid: c.inst.uid }; c.def.held(x, c.st); }
  for (const c of env.charms) if (c.def && c.def.play) { x.src = { t: 'charm', uid: c.inst.uid }; c.def.play(x, c.st); }
  const total = Math.floor(x.points * Math.round(x.mult * 1000) / 1000);
  return { pid: cand.pid, cells, diagonal: !!cand.diagonal, base, points: x.points, mult: x.mult, total, steps: x.steps, money: x.money, luckyHits: x.luckyHits, stones: x.stones, hasLucky: x.scoring.some(s => env.kind(s) === 'lucky') };
}
function isColour(env, s, ci) {
  if (!s) return false;
  const k = env.kind(s);
  if (k === 'stone') return false;
  if (k === 'wild' || (env.flags.has('blankcanvas') && s.c === 3)) return true;
  if (env.flags.has('smudge')) { const g = [0, 1, 2, 3, 0, 2]; return g[s.c] === g[ci]; }
  return s.c === ci;
}
// A sticker's finish under the current rules (Competition Rules: none).
const finishOf = env => (env.finish || (s => (s && s.f && FINISHES[s.f] && env.critic !== 'purist' ? s.f : null)));

/* ---------- pretty patterns: the whole cube ---------- */
// faces: the six faces as you see them (U L F R B D). On a Pocket or Big cube only Solved counts.
function prettyPatterns(faces, env) {
  const key = matcher(env);
  const keys = faces.map(f => f.map(key));
  const ok = (k, cells) => monoOf(k, cells, false) !== false;
  const all = keys[0].map((_, i) => i);
  if (keys[0].length !== 9) return keys.every(k => ok(k, all)) ? ['solved'] : [];
  const crossN = keys.filter(k => ok(k, [1, 3, 4, 5, 7])).length;
  const xN = keys.filter(k => ok(k, [0, 2, 4, 6, 8])).length;
  const checkN = keys.filter(k => {
    const xc = monoOf(k, [0, 2, 4, 6, 8], false), ec = monoOf(k, EDGE_CELLS, false);
    return xc !== false && ec !== false && (xc !== ec || xc === K_WILD || ec === K_WILD);
  }).length;
  const out = [];
  // Six Spot: six different colours in the centres (a wild centre can be any colour that's missing), every one of them
  // changed since the round began (centres only move with the middle layers).
  const centres = keys.map(k => k[4]);
  if (env.centresMoved !== false && centres.every(c => c >= 0 || c === K_WILD)) {
    const real = centres.filter(c => c >= 0);
    if (new Set(real).size === real.length && new Set(real).size + centres.filter(c => c === K_WILD).length >= 6) out.push('sixspot');
  }
  // Wire: the middle rows of the left, front, right and back faces.
  if ([1, 2, 3, 4].every(i => ok(keys[i], [3, 4, 5]))) out.push('wire');
  if (crossN >= 3) out.push('plusminus');
  if (xN >= 3) out.push('superflip');
  if (checkN >= 3) out.push('checkered');
  if (keys.every(k => ok(k, all))) out.push('solved');
  return out;
}
// A pretty pattern multiplies the whole play: it goes on the last pass that scores. If the cube makes more than one,
// the best one counts.
function applyPretty(passes, env) {
  const found = env.pretty || [];
  if (!found.length) return [];
  const last = passes.slice().reverse().find(p => !p.zero && p.total > 0);
  if (!last) return [];
  const id = found.reduce((a, b) => (PRETTY_BY[b].x > PRETTY_BY[a].x ? b : a));
  const v = PRETTY_BY[id].x * (env.flags.has('patternbook') ? 2 : 1);
  last.mult *= v;
  last.steps.push({ k: 'x', v, src: { t: 'pretty', id }, cell: null, points: last.points, mult: last.mult });
  last.total = Math.floor(last.points * Math.round(last.mult * 1000) / 1000);
  last.pretty = [id];
  return [id];
}

// What playing this face would do. With Multi-Solve every different pattern scores; otherwise the best one.
function evaluateFace(env) {
  const cands = findPatterns(env.face, env);
  if (!cands.length) return { passes: [], total: 0, cells: [] };
  const prev = Object.assign({}, env, { preview: true, rnd: () => 1 });
  const scored = cands.map(c => ({ c, r: scorePass(prev, c) }));
  const better = (a, b) => a.r.total - b.r.total || PAT[a.c.pid].rank - PAT[b.c.pid].rank;
  let chosen;
  if (env.flags.has('mosaic')) {
    const best = new Map();
    for (const s of scored) { const b = best.get(s.c.pid); if (!b || better(s, b) > 0) best.set(s.c.pid, s); }
    chosen = [...best.values()].sort((a, b) => PAT[a.c.pid].rank - PAT[b.c.pid].rank);
  } else chosen = [scored.reduce((a, b) => (better(b, a) > 0 ? b : a))];
  const passes = env.preview ? chosen.map(s => s.r) : chosen.map(s => scorePass(env, s.c));
  const pretty = applyPretty(passes, env);
  const cells = [...new Set(passes.flatMap(p => p.cells))].sort((a, b) => a - b);
  return { passes, total: passes.reduce((t, p) => t + p.total, 0), cells, pid: passes[passes.length - 1].pid, pretty };
}
