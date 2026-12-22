/* Cubist — a run: eight stages of three rounds (the third a boss), twisting, playing a face, cashing out, the shop,
   packs and tools. (In the code a stage is an "exhibition" and a boss a "critic", so saved runs still load.)
   Everything random comes from the run's own seeded generator, so a run can be saved and picked up exactly. */
'use strict';

/* ---------- seeded random numbers ---------- */
function seedState(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}
function rnd(r) {
  const s = r.rng;
  let [a, b, c, d] = s;
  a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
  const t = (a + b | 0) + d | 0;
  d = d + 1 | 0;
  a = b ^ (b >>> 9);
  b = c + (c << 3) | 0;
  c = (c << 21 | c >>> 11);
  c = c + t | 0;
  s[0] = a >>> 0; s[1] = b >>> 0; s[2] = c >>> 0; s[3] = d >>> 0;
  return (t >>> 0) / 4294967296;
}
const rint = (r, n) => Math.floor(rnd(r) * n);
const pickOne = (r, arr) => arr[rint(r, arr.length)];
function pickWeighted(r, pairs) {
  const total = pairs.reduce((t, p) => t + p[1], 0);
  let v = rnd(r) * total;
  for (const [item, w] of pairs) { if ((v -= w) < 0) return item; }
  return pairs[pairs.length - 1][0];
}
function shuffle(r, arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = rint(r, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
const SEED_WORDS = ['SUNE', 'TPERM', 'YPERM', 'NIKLAS', 'CROSS', 'SLICE', 'CORNER', 'EDGE', 'CENTRE', 'TWIST', 'SCRAMBLE', 'MAGLEV', 'LUBE', 'FINGERS', 'INSPECT', 'PLL'];
function randomSeed() {
  const n = Math.floor(Math.random() * 1e6);
  return `${SEED_WORDS[n % SEED_WORDS.length]}-${String(Math.floor(n / SEED_WORDS.length) % 1000).padStart(3, '0')}`;
}

/* ---------- the run's rules right now ---------- */
// Each cube's twists: plays, twists to start a round, and twists after every play, as changes to BASE.
const CUBE_MODS = { classic: {}, gilded: {}, triad: { plays: -2, twists: 3, refill: 3 }, abstract: { plays: -1 }, pocket: { twists: -3, refill: -1 }, big: {} };
function mods(r) {
  const m = { plays: 0, twists: 0, refill: 0, charmSlots: 0, toolSlots: 0, trickSlots: 0, shopSlots: 0, interestCap: 0, discount: 0, rerollOff: 0, stickerChoices: 0, studyFocus: 0 };
  const add = o => { if (o) for (const k in o) m[k] += o[k]; };
  add(CUBE_MODS[r.cubeType]);
  for (const u of r.upgrades) add(UPGRADE[u] && UPGRADE[u].mods);
  for (const c of r.charms) add(CHARM[c.id] && CHARM[c.id].mods);
  return m;
}
const flagsOf = r => new Set(r.charms.map(c => CHARM[c.id] && CHARM[c.id].flag).filter(Boolean));
const charmSlots = r => BASE.charmSlots + mods(r).charmSlots;
const toolSlots = r => BASE.toolSlots + mods(r).toolSlots;
const trickSlots = r => BASE.trickSlots + mods(r).trickSlots;
// The size of the run's cube: 2 for the Pocket, 3, or 4 for the Big cube.
const runN = r => (r.round && r.round.N) || cubeN(r.cubeType);
// The boss whose rules are in force: only in the third round, and not with Thick Skin.
const activeCritic = r => (r.round && r.round.critic && !flagsOf(r).has('thickskin') ? r.round.critic : null);
const twistsLeft = r => (r.round ? Math.max(0, r.round.twists - r.round.twistsUsed) : 0);
// Twists spent since the last play (or since the round began).
const twistsThisPlay = r => (r.round ? Math.max(0, r.round.twistsUsed - (r.round.usedBefore || 0)) : 0);
// How many twists the next play brings, if there is a next play.
const nextRefill = r => (r.round && r.round.playsLeft > 1 ? r.round.refill || 0 : 0);
const stickerAt = (r, id) => (id == null ? null : r.coll[id] || null);
const collectionSize = r => Object.keys(r.coll).length;
// The colours in your collection (the Triad cube has only three).
const collColours = r => [...new Set(Object.values(r.coll).map(s => s.c))].sort((a, b) => a - b);
// Your most-played pattern: the main pattern of each play (with Multi-Solve, the extra patterns that ride along don't count).
function mostPlayed(r) {
  const counts = r.top || r.played;
  let best = null;
  for (const [pid, n] of Object.entries(counts)) if (!best || n > counts[best] || (n === counts[best] && PAT[pid].rank > PAT[best].rank)) best = pid;
  return best;
}

/* ---------- starting a run ---------- */
// A whole number from 0 to max (anything else is 0).
const clamp01 = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0);
// Today in Sydney, as YYYY-MM-DD: the Daily Scramble changes at midnight there.
function dayKey(d = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}
function prevDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - 864e5).toISOString().slice(0, 10);
}
// Days in a row with a Daily Scramble played, up to today (or yesterday, if today's isn't played yet).
function dailyStreak(days, today) {
  const set = new Set(days || []);
  let k = set.has(today) ? today : prevDay(today), n = 0;
  while (set.has(k)) { n++; k = prevDay(k); }
  return n;
}
function dailyCube(key) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DAILY_CUBES[h % DAILY_CUBES.length];
}
const dailyOpts = key => ({ seed: 'DAILY-' + key, cube: dailyCube(key), daily: key, tier: 0 });
function addSticker(r, c, k = 'plain', f) {
  const s = { id: r.nextId++, c, k };
  if (f && FINISHES[f]) s.f = f;
  r.coll[s.id] = s;
  return s;
}
function newRun(opts = {}) {
  const seed = String(opts.seed || randomSeed()).toUpperCase().slice(0, 24);
  const r = {
    v: 1, seed, rng: seedState(seed), cubeType: CUBE[opts.cube] ? opts.cube : 'classic', ex: 1, stage: 0, phase: 'intro', coins: BASE.coins,
    charms: [], tools: [], tricks: [], levels: {}, played: {}, top: {}, coll: {}, nextId: 1, nextUid: 1, upgrades: [], usedCritics: [], critic: null,
    upgradeOffer: null, round: null, shop: null, pack: null, cash: null, endless: false, seen: [], perks: [], byes: [null, null], event: null,
    stageMods: { twists: 0, refill: 0, bossX: 1 }, tier: clamp01(opts.tier, TIERS.length - 1), daily: opts.daily || null, blitz: !!opts.blitz, rollover: 0,
    stats: { plays: 0, twists: 0, bestPlay: 0, bestPid: '', roundsWon: 0, critics: [], earned: 0, started: Date.now(), byes: 0, tricks: 0, pops: 0, pretty: 0, points: 0 },
  };
  if (r.cubeType === 'triad') { for (const c of [0, 1, 2]) for (let i = 0; i < 24; i++) addSticker(r, c); }
  else for (let c = 0; c < 6; c++) for (let i = 0; i < startCount(r.cubeType) / 6; i++) addSticker(r, c, r.cubeType === 'gilded' && i === 0 ? 'gold' : 'plain');
  if (r.cubeType === 'abstract') for (let i = 0; i < 2; i++) { const id = randomCharm(r, { rare: 0 }); if (id) giveCharm(r, id); }
  startExhibition(r);
  return r;
}
// A run saved by an older version: fill in what's new, so it carries on as it was.
function migrateRun(r) {
  if (!Array.isArray(r.tricks)) r.tricks = [];
  if (!Array.isArray(r.perks)) r.perks = [];
  if (!Array.isArray(r.byes)) r.byes = [null, null];
  if (r.event === undefined) r.event = null;
  if (!r.stageMods || typeof r.stageMods !== 'object') r.stageMods = { twists: 0, refill: 0, bossX: 1 };
  if (typeof r.stageMods.refill !== 'number') r.stageMods.refill = 0;
  r.tier = clamp01(r.tier, TIERS.length - 1);
  if (r.daily === undefined) r.daily = null;
  if (r.blitz === undefined) r.blitz = false;
  if (typeof r.rollover !== 'number') r.rollover = 0;
  for (const k of ['byes', 'tricks', 'pops', 'pretty', 'points']) if (typeof r.stats[k] !== 'number') r.stats[k] = 0;
  const rd = r.round;
  if (rd) {
    if (typeof rd.tricksDone !== 'number') rd.tricksDone = 0;
    if (typeof rd.tricksBanked !== 'number') rd.tricksBanked = 0;
    if (rd.pop === undefined) rd.pop = null;
    if (!rd.N) rd.N = sizeOf(rd.cube);
    // A round from before 2.4 had all its twists at the start: it carries on that way (Spring Clean gave 2 back a play).
    if (typeof rd.refill !== 'number') rd.refill = r.charms.some(c => c.id === 'springclean') ? 2 : 0;
    if (typeof rd.usedBefore !== 'number') rd.usedBefore = rd.twistsUsed || 0;
    if (typeof rd.wind !== 'boolean') rd.wind = false;
    if (!Array.isArray(rd.notes)) rd.notes = [];
  }
  return r;
}
function startExhibition(r) {
  r.stage = 0;
  r.phase = 'intro';
  if (r.ex % EXHIBITIONS === 0) r.critic = FINAL_CRITIC.id;
  else {
    const N = cubeN(r.cubeType);
    let pool = CRITICS.filter(c => c.minEx <= r.ex && fitsN(c, N) && !r.usedCritics.includes(c.id));
    if (!pool.length) { r.usedCritics = []; pool = CRITICS.filter(c => c.minEx <= r.ex && fitsN(c, N)); }
    r.critic = pickOne(r, pool).id;
    r.usedCritics.push(r.critic);
  }
  const offers = UPGRADES.filter(u => !r.upgrades.includes(u.id) && (!u.need || r.upgrades.includes(u.need)));
  r.upgradeOffer = offers.length ? pickOne(r, offers).id : null;
  r.stageMods = { twists: 0, refill: 0, bossX: 1 };
  r.byes = rollByes(r);
  r.event = rollEvent(r);
}
// What the next round asks of you, before you start it.
function roundInfo(r, stage = r.stage) {
  const critic = stage === 2 ? r.critic : null;
  const skin = flagsOf(r).has('thickskin');
  let target = roundTarget(r.ex, stage, skin ? null : critic);
  if (r.tier) target = Math.round(target * tierX(r.tier, stage));
  if (stage === 2 && r.stageMods && r.stageMods.bossX !== 1) target = Math.round(target * r.stageMods.bossX);
  return { stage, name: STAGES[stage].name, target, critic, reward: STAGES[stage].reward, disabled: !!critic && skin, bye: stage < 2 && r.byes ? r.byes[stage] : null };
}
// What a round gives you before boss rules: plays, twists to start, and twists after every play.
function roundTwists(r) {
  const m = mods(r);
  const sm = r.stageMods || {};
  const plays = Math.max(1, BASE.plays + m.plays);
  const twists = Math.max(0, BASE.twists + m.twists + (sm.twists || 0));
  const refill = Math.max(0, BASE.refill + m.refill + (sm.refill || 0) - (r.tier >= 2 ? 1 : 0));
  return { plays, twists, refill };
}
function startRound(r) {
  if (r.phase !== 'intro') return false;
  const info = roundInfo(r);
  const critic = info.critic && !info.disabled ? info.critic : null;
  let { plays, twists, refill } = roundTwists(r);
  // A warm-up lap or fresh legs, from skipping a round: a play (which brings its own twists) and 2 twists more.
  for (const p of ['warmup', 'freshlegs']) { const i = r.perks.indexOf(p); if (i >= 0) { r.perks.splice(i, 1); plays += 1; twists += 2; } }
  // Rollover: the twists left from the last round you won.
  const carried = r.rollover || 0;
  r.rollover = 0;
  twists += carried;
  // The Judge: one play, with every twist the round would have brought.
  if (critic === 'minimalist') { twists += refill * (plays - 1); plays = 1; refill = 0; }
  if (critic === 'hurrier') { twists = Math.floor(twists / 2); refill = Math.floor(refill / 2); }
  if (critic === 'formalist') { twists = 0; refill = 0; }
  const shown = critic === 'formalist' ? 0 : critic === 'hurrier' ? Math.floor(carried / 2) : carried;
  const N = cubeN(r.cubeType), size = geom(N).size;
  const deal = dealCube(r, N);
  r.round = {
    stage: r.stage, critic: info.critic, target: info.target, score: 0, plays, playsLeft: plays, playsMade: 0, twists, twistsUsed: 0, refill, usedBefore: 0, wind: false,
    N, cube: deal.cube, orient: M_ID.slice(), bag: deal.bag, used: [], undo: [], played: [], firstPid: null, twistedSinceLast: false,
    snob: critic === 'coloursnob' ? shuffle(r, [0, 1, 2, 3, 4, 5]).slice(0, 2) : null,
    tricksDone: 0, tricksBanked: 0, pop: null, popped: false, time: r.blitz ? blitzTime(r.stage) : null, scramble: deal.scramble, centres0: deal.centres0,
    notes: shown ? [`Rollover: +${plural2(shown, 'twist')}.`] : [],
  };
  r.event = null;
  r.phase = 'round';
  const api = runApi(r);
  for (const c of r.charms.slice()) { const d = CHARM[c.id]; if (d && d.roundStart) d.roundStart(r, c, api); }
  return true;
}

/* ---------- dealing a round's cube ---------- */
// A round's cube is a real one: each face gets stickers of its own colour, as on a solved cube (white on top, green in
// front), then the run's own random twists scramble it, so you could solve it. Short of a colour, the colour across
// from that face stands in, then whichever colour you have most of. The stickers left over make the bag.
const HOME_COLOUR = { U: 3, L: 5, F: 0, R: 2, B: 4, D: 1 };
const ACROSS = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
const SCRAMBLE_LEN = { 2: 11, 3: 25, 4: 40 };
function dealCube(r, N) {
  const g = geom(N), per = N * N;
  const pools = [[], [], [], [], [], []];
  for (const id of Object.keys(r.coll).map(Number).sort((a, b) => a - b)) { const c = r.coll[id].c; pools[c >= 0 && c < 6 ? c : 0].push(id); }
  for (const p of pools) shuffle(r, p);
  const faces = FACES.map(() => []);
  const fill = (fi, p) => { while (faces[fi].length < per && p.length) faces[fi].push(p.pop()); };
  FACES.forEach((f, fi) => fill(fi, pools[HOME_COLOUR[f]]));
  FACES.forEach((f, fi) => fill(fi, pools[HOME_COLOUR[ACROSS[f]]]));
  FACES.forEach((f, fi) => {
    while (faces[fi].length < per) {
      const p = pools.reduce((a, b) => (b.length > a.length ? b : a));
      if (!p.length) break;
      faces[fi].push(p.pop());
    }
  });
  let cube = new Array(g.size).fill(null);
  faces.forEach((list, fi) => { shuffle(r, list); list.forEach((id, k) => { cube[fi * per + k] = id; }); });
  const scramble = scrambleMoves(N, () => rnd(r));
  cube = applyScramble(cube, scramble);
  // Where each face's centre started, for Six Spot (on a 3×3 only middle-layer twists move centres).
  const centres0 = N === 3 ? FACES.map((f, fi) => { const id = cube[fi * 9 + 4]; return id == null ? null : r.coll[id].c; }) : null;
  return { cube, bag: shuffle(r, pools.flat()), scramble, centres0 };
}
// A random scramble: turns of the outer faces (on a Big cube the inner layers too), never the same layer twice running.
// Each move is [axis, layer, q]: q is 1 or -1 (a quarter turn) or 2 (a half turn).
function scrambleMoves(N, rand) {
  const g = geom(N);
  const layers = N === 4 ? g.layers : [-g.h, g.h];
  const out = [];
  let last = null;
  for (let k = 0; k < SCRAMBLE_LEN[N]; k++) {
    let axis, layer;
    do { axis = Math.floor(rand() * 3); layer = layers[Math.floor(rand() * layers.length)]; } while (last && last[0] === axis && last[1] === layer);
    out.push([axis, layer, [1, -1, 2][Math.floor(rand() * 3)]]);
    last = [axis, layer];
  }
  return out;
}
function applyScramble(cube, moves) {
  for (const [axis, layer, q] of moves) for (let t = 0; t < Math.abs(q); t++) cube = applyMove(cube, axis, layer, Math.sign(q));
  return cube;
}
// A solved cube of size N: sticker i starts at place i. Its colour is the colour of the face it starts on.
const solvedCube = N => Array.from({ length: geom(N).size }, (_, i) => i);
const homeColour = (i, N) => HOME_COLOUR[FACES[Math.floor(i / (N * N))]];
// Is every face one colour? colourOf(id) gives a sticker's colour.
function cubeSolved(cube, N, colourOf = id => homeColour(id, N)) {
  const per = N * N;
  for (let f = 0; f < 6; f++) {
    const c = colourOf(cube[f * per]);
    for (let k = 1; k < per; k++) if (colourOf(cube[f * per + k]) !== c) return false;
  }
  return true;
}
// A scramble in cube notation, as you hold the cube at the start (white on top, green in front). On a Big cube 2R is
// the layer next to R.
function scrambleText(moves, N = 3) {
  const h = (N - 1) / 2;
  return (moves || []).map(([axis, layer, q]) => {
    const pos = layer > 0, face = (pos ? 'RUF' : 'LDB')[axis], cw = pos ? -1 : 1;
    return (Math.abs(layer) === h ? '' : '2') + face + (Math.abs(q) === 2 ? '2' : q === cw ? '' : '’');
  }).join(' ');
}

/* ---------- twisting ---------- */
const noTwistsWhy = r => (nextRefill(r) ? `No twists left. Play, and you get ${plural2(nextRefill(r), 'twist')} more. Or undo one.` : 'No twists left this round. Undo one, or play.');
function isFreeTwist(r, layer) {
  const f = flagsOf(r);
  return f.has('perpetual') || (f.has('wristbrace') && layer !== 'all' && !isOuter(layer, runN(r)));
}
// Why a twist can't happen right now, or '' if it can. axis/layer as you see the cube.
function twistBlocked(r, axis, layer) {
  if (r.phase !== 'round' || !r.round) return 'Not now.';
  const crit = activeCritic(r);
  if (layer === 'all') return '';
  if (r.round.pop) return 'Put the popped cubie back first.';
  if (crit === 'stickler' && !isOuter(layer, runN(r))) return `${CRITIC.stickler.name}: the middle layers won’t turn.`;
  if (!isFreeTwist(r, layer) && twistsLeft(r) <= 0) return noTwistsWhy(r);
  if (crit === 'collector' && !isFreeTwist(r, layer) && r.coins < 1) return `${CRITIC.collector.name} charges $1 a twist, and you’re out of money.`;
  return '';
}
function twist(r, axis, layer, dir) {
  const why = twistBlocked(r, axis, layer);
  if (why) return { ok: false, why };
  const rd = r.round;
  if (activeCritic(r) === 'contrarian') dir = -dir;
  const free = isFreeTwist(r, layer);
  const paid = !free && activeCritic(r) === 'collector' ? 1 : 0;
  rd.undo.push({ cube: rd.cube.slice(), twistsUsed: rd.twistsUsed, paid, twistedSinceLast: rd.twistedSinceLast, tricksDone: rd.tricksDone });
  if (rd.undo.length > 60) rd.undo.shift();
  const h = viewToHome(rd.orient, axis, layer, dir);
  rd.cube = applyMove(rd.cube, h.axis, h.layer, h.dir);
  if (!free) rd.twistsUsed++;
  r.coins -= paid;
  rd.twistedSinceLast = true;
  r.stats.twists++;
  const wind = !free && secondWind(r);
  const popped = maybePop(r);
  return { ok: true, axis, layer, dir, free, popped, wind };
}
// Second Wind: the first time you run out of twists in a round, 4 more.
function secondWind(r) {
  const rd = r.round;
  if (!rd || rd.wind || twistsLeft(r) > 0 || !flagsOf(r).has('secondwind')) return false;
  rd.wind = true;
  rd.twists += 4;
  return true;
}
function turnCube(r, axis, dir) {
  if (!r.round) return false;
  r.round.orient = turnView(r.round.orient, axis, dir);
  return true;
}
function undo(r) {
  const rd = r.round;
  if (!rd || r.phase !== 'round' || !rd.undo.length || rd.pop) return false;
  const u = rd.undo.pop();
  rd.cube = u.cube; rd.twistsUsed = u.twistsUsed; r.coins += u.paid || 0; rd.twistedSinceLast = u.twistedSinceLast;
  if (typeof u.tricksDone === 'number') rd.tricksDone = u.tricksDone;
  return true;
}

/* ---------- a cubie popping out ---------- */
// Now and then a twist pops a cubie out, like a real cube. Turn it in your fingers if you like, then put it back:
// a free way to twist a corner or flip an edge, and a twist back for your trouble. Once a round at most.
const popChance = r => (flagsOf(r).has('popper') ? 0.075 : 0.025);
function maybePop(r) {
  const rd = r.round;
  if (!rd || rd.popped || rd.pop || rnd(r) >= popChance(r)) return false;
  return popCubie(r);
}
function popCubie(r, slots) {
  const rd = r.round;
  const ok = geom(rd.N || 3).PIECES.filter(p => p.every(i => rd.cube[i] != null));
  if (!slots) { if (!ok.length) return false; slots = pickOne(r, ok); }
  rd.pop = { slots: slots.slice(), ids: slots.map(i => rd.cube[i]), rot: 0 };
  for (const i of slots) rd.cube[i] = null;
  rd.popped = true;
  rd.undo = [];
  r.stats.pops++;
  if (flagsOf(r).has('popper')) { r.coins += 2; r.stats.earned += 2; }
  return true;
}
function popTurn(r) {
  const p = r.round && r.round.pop;
  if (!p || r.phase !== 'round') return false;
  p.rot = (p.rot + 1) % p.slots.length;
  return true;
}
// Where each popped sticker would go, turned as it is now.
function popPlaced(p) {
  const out = {};
  p.ids.forEach((id, k) => { out[p.slots[(k + p.rot) % p.slots.length]] = id; });
  return out;
}
function popPlace(r) {
  const rd = r.round;
  const p = rd && rd.pop;
  if (!p || r.phase !== 'round') return false;
  const at = popPlaced(p);
  for (const slot of p.slots) rd.cube[slot] = at[slot];
  rd.pop = null;
  rd.twists += 1;
  rd.undo = [];
  rd.twistedSinceLast = true;
  return true;
}

/* ---------- finger tricks ---------- */
const trickFree = r => { const f = flagsOf(r); return f.has('perpetual') || (f.has('warmhands') && !!r.round && !r.round.tricksDone); };
function trickBlocked(r, uid) {
  if (r.phase !== 'round' || !r.round) return 'Use a finger trick during a round.';
  if (!r.tricks.some(t => t.uid === uid)) return 'That trick is gone.';
  if (r.round.pop) return 'Put the popped cubie back first.';
  const free = trickFree(r);
  if (!free && twistsLeft(r) <= 0) return noTwistsWhy(r);
  if (activeCritic(r) === 'collector' && !free && r.coins < 1) return `${CRITIC.collector.name} charges $1 a twist, and you’re out of money.`;
  return '';
}
// A trick's moves as they'll really happen, as you see the cube. Tricks are written as a cuber does them, so the
// trick's hold (face down or face up, see HOLDS) swaps U, D, F and B for the faces they are as you see the cube.
// Mirror Cube then turns each move the other way.
function trickMoves(r, id) {
  const mirror = activeCritic(r) === 'contrarian';
  const map = HOLDS[TRICK[id].hold].map;
  const moves = TRICK[id].moves.replace(/[UDFB]/g, f => map[f] || f);
  return parseMoves(moves, runN(r)).map(m => ({ axis: m.axis, layer: m.layer, dir: mirror ? -m.dir : m.dir, twice: m.twice }));
}
function applyTrick(cube, orient, moves) {
  let c = cube;
  for (const m of moves) {
    const h = viewToHome(orient, m.axis, m.layer, m.dir);
    for (let k = 0; k < (m.twice ? 2 : 1); k++) c = applyMove(c, h.axis, h.layer, h.dir);
  }
  return c;
}
function doTrick(r, uid) {
  const why = trickBlocked(r, uid);
  if (why) return { ok: false, why };
  const rd = r.round;
  const inst = r.tricks.find(t => t.uid === uid);
  const free = trickFree(r);
  const paid = !free && activeCritic(r) === 'collector' ? 1 : 0;
  rd.undo.push({ cube: rd.cube.slice(), twistsUsed: rd.twistsUsed, paid, twistedSinceLast: rd.twistedSinceLast, tricksDone: rd.tricksDone });
  if (rd.undo.length > 60) rd.undo.shift();
  const moves = trickMoves(r, inst.id);
  const before = rd.cube.slice();
  rd.cube = applyTrick(rd.cube, rd.orient, moves);
  if (!free) rd.twistsUsed++;
  r.coins -= paid;
  rd.twistedSinceLast = true;
  rd.tricksDone++;
  r.stats.twists++;
  const wind = !free && secondWind(r);
  const popped = maybePop(r);
  return { ok: true, id: inst.id, moves, free, before, popped, wind };
}
// Does a trick's preview show the face it leaves? Not from the tier that hides it up (tiers stack): then only the score.
const facePreviewOn = r => !TIERS.some((t, i) => t.noFace && i <= (r.tier || 0));
// What the front face would play after a trick, without doing it: everything the trick changes is put back after.
// Its face is the front face as the trick leaves it (null when the tier hides it). The real trick then draws from the
// same random numbers to see if a cubie pops out, so the preview does too: the face is what the trick will really do.
function trickPreview(r, uid) {
  const inst = r.tricks.find(t => t.uid === uid);
  if (!inst || !r.round || r.phase !== 'round' || r.round.pop) return null;
  const rd = r.round;
  const keep = { cube: rd.cube, used: rd.twistsUsed, twists: rd.twists, wind: rd.wind, tsl: rd.twistedSinceLast, done: rd.tricksDone, coins: r.coins,
    rng: r.rng.slice(), pop: rd.pop, popped: rd.popped, undo: rd.undo, pops: r.stats.pops, earned: r.stats.earned };
  const free = trickFree(r);
  rd.cube = applyTrick(rd.cube, rd.orient, trickMoves(r, inst.id)).slice();
  if (!free) rd.twistsUsed++;
  if (!free && activeCritic(r) === 'collector') r.coins -= 1;
  rd.twistedSinceLast = true;
  rd.tricksDone++;
  // The real trick would set off Second Wind too, and that changes what twists-left charms score.
  if (!free) secondWind(r);
  let ev = null;
  try {
    ev = previewFace(r);
    if (ev) {
      let face = null;
      if (facePreviewOn(r)) { maybePop(r); face = JSON.parse(JSON.stringify(faceStickers(r))); }
      ev.face = face;
    }
  } finally {
    rd.cube = keep.cube; rd.twistsUsed = keep.used; rd.twists = keep.twists; rd.wind = keep.wind; rd.twistedSinceLast = keep.tsl; rd.tricksDone = keep.done; r.coins = keep.coins;
    r.rng.splice(0, r.rng.length, ...keep.rng); rd.pop = keep.pop; rd.popped = keep.popped; rd.undo = keep.undo; r.stats.pops = keep.pops; r.stats.earned = keep.earned;
  }
  return ev;
}

/* ---------- the face you'd play ---------- */
function faceStickers(r, f = 'F') {
  const rd = r.round;
  return viewFace(rd.orient, f, rd.N || 3).map(i => stickerAt(r, rd.cube[i]));
}
function makeEnv(r, preview) {
  const rd = r.round;
  const flags = flagsOf(r);
  const critic = activeCritic(r);
  const kind = s => (critic === 'purist' ? 'plain' : s.k);
  const finish = s => (s && s.f && critic !== 'purist' && FINISHES[s.f] ? s.f : null);
  const N = rd.N || 3, G = geom(N);
  const frontSlots = viewFace(rd.orient, 'F', N);
  const front = new Set(frontSlots);
  const all = rd.cube.map(id => stickerAt(r, id)).filter(Boolean);
  const others = rd.cube.filter((id, i) => !front.has(i)).map(id => stickerAt(r, id)).filter(Boolean);
  const coll = Object.values(r.coll);
  const env = {
    flags, critic, kind, finish, preview, rnd: () => rnd(r), levels: r.levels, charms: resolveCharms(r.charms),
    face: frontSlots.map(i => stickerAt(r, rd.cube[i])),
    firstPlay: rd.playsMade === 0, lastPlay: rd.playsLeft === 1, twistsLeft: twistsLeft(r), twistsUsed: rd.twistsUsed, twistsThisPlay: twistsThisPlay(r),
    twistedSinceLast: rd.twistedSinceLast, criticRound: r.stage === 2, coins: r.coins, bagLeft: rd.bag.length, playsMade: rd.playsMade,
    stonesOwned: coll.filter(s => s.k === 'stone').length, collectionSize: coll.length, favourite: mostPlayed(r), runPids: Object.keys(r.played || {}),
    all, others, played: rd.played, firstPid: rd.firstPid, fullAll: 0, fullOther: 0, backPids: [],
    tricksDone: rd.tricksDone || 0, finishesOwned: coll.filter(s => s.f && FINISHES[s.f]).length,
    cellsOf: G, collectionBase: startCount(r.cubeType),
  };
  env.frontFinishes = env.face.filter(s => finish(s)).length;
  // Different colours on the front face (stone and wild stickers have none of their own).
  env.frontColours = new Set(env.face.filter(s => s && kind(s) !== 'stone' && kind(s) !== 'wild').map(s => s.c)).size;
  const key = matcher(env);
  const faces = FACES.map(f => faceStickers(r, f));
  FACES.forEach((f, i) => {
    const keys = faces[i].map(key);
    if (monoOf(keys, G.allCells, flags.has('closeenough')) !== false) { env.fullAll++; if (f !== 'F') env.fullOther++; }
  });
  env.backPids = [...new Set(findPatterns(faceStickers(r, 'B'), env).map(c => c.pid))];
  const fc = N === 3 ? env.face[4] : null;
  env.centreMatches = fc && kind(fc) !== 'stone' ? faces.filter(fs => fs[4] && isColour(env, fs[4], fc.c)).length : 0;
  // Six Spot: has every face's centre changed colour since the round was dealt? (Rounds from before 2.3 didn't keep track.)
  if (N === 3 && rd.centres0) env.centresMoved = FACES.every((f, fi) => { const s = stickerAt(r, rd.cube[fi * 9 + 4]); return !!s && (kind(s) === 'wild' || s.c !== rd.centres0[fi]); });
  env.pretty = prettyPatterns(faces, env);
  return env;
}
function previewFace(r) {
  if (!r.round || r.phase !== 'round') return null;
  const ev = evaluateFace(makeEnv(r, true));
  ev.lucky = ev.passes.some(p => p.hasLucky);
  return ev;
}

/* ---------- playing a face ---------- */
function runApi(r) {
  return {
    rnd: () => rnd(r),
    levelUp: (pid, why) => levelUp(r, pid, why),
    giveTool: () => { if (r.tools.length < toolSlots(r)) r.tools.push({ id: pickOne(r, TOOLS).id, uid: r.nextUid++ }); },
    goldCentre: () => { const id = r.round && r.round._centre; if (id != null && r.coll[id]) r.coll[id].k = 'gold'; },
    wildOnFront: () => {
      const slots = viewFace(r.round.orient, 'F', runN(r)).filter(i => r.round.cube[i] != null && r.coll[r.round.cube[i]].k !== 'wild');
      if (slots.length) r.coll[r.round.cube[pickOne(r, slots)]].k = 'wild';
    },
    finishOnFront: () => {
      const slots = viewFace(r.round.orient, 'F', runN(r)).filter(i => r.round.cube[i] != null && !r.coll[r.round.cube[i]].f);
      if (slots.length) r.coll[r.round.cube[pickOne(r, slots)]].f = pickOne(r, FINISH_IDS);
    },
    // Something to tell you when the round starts.
    note: text => { if (r.round) { if (!Array.isArray(r.round.notes)) r.round.notes = []; r.round.notes.push(text); } },
    spotColour: () => pickOne(r, collColours(r)),
    // A random special sticker, in a colour you have, into your collection and somewhere in the bag.
    stickerToBag: () => {
      const s = addSticker(r, pickOne(r, collColours(r)), pickWeighted(r, STICKER_KIND_WEIGHTS));
      if (r.round) {
        r.round.bag.splice(rint(r, r.round.bag.length + 1), 0, s.id);
        runApi(r).note(`${CHARM.stickerbomb.name}: a ${KINDS[s.k].name.toLowerCase()} ${COLOURS[s.c].name.toLowerCase()} sticker is in your bag.`);
      }
      return s;
    },
    // Each sticker that scored (still on the front face) turns gold with chance p. Glass about to shatter is skipped.
    goldScored: (res, p) => {
      const rd = r.round;
      const slots = viewFace(rd.orient, 'F', runN(r));
      const shatter = rd._shatter instanceof Set ? rd._shatter : null;
      let n = 0;
      for (const cell of res.cells) {
        if (shatter && shatter.has(cell)) continue;
        const s = r.coll[rd.cube[slots[cell]]];
        if (s && s.k !== 'gold' && rnd(r) < p) { s.k = 'gold'; n++; }
      }
      if (n) res.msgs.push(`${CHARM.alchemist.name}: ${n === 1 ? 'a sticker' : `${n} stickers`} turned gold.`);
      return n;
    },
  };
}
function levelUp(r, pid, why) {
  r.levels[pid] = (r.levels[pid] || 1) + 1;
  for (const c of r.charms) { const d = CHARM[c.id]; if (d && d.study) d.study(r, c); }
  (r.round && r.round._msgs ? r.round._msgs : []).push(`${PAT[pid].name} is now level ${r.levels[pid]}${why ? ` (${why})` : ''}.`);
}
function play(r) {
  const rd = r.round;
  if (r.phase !== 'round' || !rd || rd.playsLeft <= 0 || rd.pop) return null;
  const env = makeEnv(r, false);
  const ev = evaluateFace(env);
  const pid = ev.pid || patternsFor(rd.N || 3)[0].id;
  const critic = env.critic;
  const frontSlots = viewFace(rd.orient, 'F', rd.N || 3);
  const res = {
    passes: ev.passes, total: ev.total, pid, cells: ev.cells, money: 0, luckyHits: 0, stones: 0, shattered: 0,
    peeled: [], refills: [], stayed: [], msgs: [], gone: [], before: rd.score, pretty: ev.pretty || [],
  };
  rd._msgs = res.msgs;
  for (const p of ev.passes) { res.money += p.money; res.luckyHits += p.luckyHits; res.stones += p.stones; }
  // Twists spent on this play (Metronome counts them).
  res.spent = env.twistsThisPlay;
  // The finger tricks done since the last play now count for good (they can't be undone any more).
  res.newTricks = rd.tricksDone - rd.tricksBanked;
  rd.tricksBanked = rd.tricksDone;
  r.stats.tricks += res.newTricks;
  if (res.pretty.length) r.stats.pretty++;
  const most = mostPlayed(r);
  rd.score += ev.total;
  r.stats.points += ev.total;
  rd.playsLeft--; rd.playsMade++;
  r.coins += res.money;
  r.stats.earned += res.money;
  // With Multi-Solve several patterns score at once: each of them counts as played.
  const pids = [...new Set(ev.passes.filter(p => !p.zero).map(p => p.pid))];
  if (!pids.length) pids.push(pid);
  res.pids = pids;
  if (critic === 'taxman' && most === pid && r.coins > 0) { res.msgs.push(`${CRITIC.taxman.name} took your $${r.coins}: ${PAT[pid].name} is your most-played pattern.`); r.coins = 0; }
  for (const q of pids) { r.played[q] = (r.played[q] || 0) + 1; rd.played.push(q); }
  if (!r.top) r.top = {};
  r.top[pid] = (r.top[pid] || 0) + 1;
  if (!rd.firstPid) rd.firstPid = pid;
  if (critic === 'detractor') for (const q of pids) if ((r.levels[q] || 1) > 1) { r.levels[q]--; res.msgs.push(`${CRITIC.detractor.name}: ${PAT[q].name} dropped to level ${r.levels[q]}.`); }
  r.stats.plays++;
  if (ev.total > r.stats.bestPlay) { r.stats.bestPlay = ev.total; r.stats.bestPid = pid; }
  // Glass can shatter after it scores (with Glass Cannon it always does).
  const shatter = new Set();
  if (!env.flags.has('safetyglass')) for (const cell of ev.cells) { const s = env.face[cell]; if (s && env.kind(s) === 'glass' && (env.flags.has('glasscannon') || rnd(r) < 0.25)) shatter.add(cell); }
  res.shattered = shatter.size;
  const centre = env.cellsOf.centres.find(c => ev.cells.includes(c));
  res.centreHit = centre != null;
  rd._centre = centre != null ? rd.cube[frontSlots[centre]] : null;
  rd._shatter = shatter;
  const api = runApi(r);
  for (const c of r.charms.slice()) { const d = CHARM[c.id]; if (d && d.after) d.after(r, c, res, api); }
  dropGone(r, res);
  // Peel the stickers that scored (matte ones stay put) and refill from the bag.
  for (const cell of ev.cells) {
    const slot = frontSlots[cell], id = rd.cube[slot];
    if (id == null) continue;
    const gone = shatter.has(cell);
    if (!gone && env.finish(r.coll[id]) === 'matte') { res.stayed.push(cell); continue; }
    if (gone) delete r.coll[id]; else rd.used.push(id);
    rd.cube[slot] = null;
    res.peeled.push({ cell, id, shattered: gone });
  }
  for (const cell of ev.cells) {
    const slot = frontSlots[cell];
    if (rd.cube[slot] == null && rd.bag.length) { const id = rd.bag.pop(); rd.cube[slot] = id; res.refills.push({ cell, id }); }
  }
  rd.undo = [];
  rd.twistedSinceLast = false;
  rd.usedBefore = rd.twistsUsed;
  delete rd._centre; delete rd._msgs; delete rd._shatter;
  if (critic === 'visionary') { scramble(r, 20); res.scrambled = true; }
  for (const id of res.pretty) seen(r, 'p:' + id);
  if (rd.score >= rd.target) { roundWon(r); res.won = true; }
  else if (rd.playsLeft <= 0) { r.phase = 'over'; res.lost = true; }
  // The round goes on: the next play brings its twists.
  else if (rd.refill > 0) { rd.twists += rd.refill; res.refill = rd.refill; }
  return res;
}
function dropGone(r, res) {
  for (const c of r.charms.filter(c => c.gone)) res.gone.push(c);
  r.charms = r.charms.filter(c => !c.gone);
}
function scramble(r, n) {
  const rd = r.round;
  const layers = geom(rd.N || 3).layers;
  for (let i = 0; i < n; i++) rd.cube = applyMove(rd.cube, rint(r, 3), layers[rint(r, layers.length)], rnd(r) < 0.5 ? 1 : -1);
}

/* ---------- winning a round ---------- */
function roundWon(r) {
  const rd = r.round;
  const lines = [];
  const m = mods(r);
  const flags = flagsOf(r);
  let interest = Math.min(Math.floor(Math.max(0, r.coins) / 5), Math.max(0, BASE.interestCap + m.interestCap - (r.tier >= 3 ? 2 : 0)));
  if (flags.has('compound')) interest *= 2;
  const dbl = r.perks.indexOf('doubler');
  if (dbl >= 0) r.perks.splice(dbl, 1);
  const label = r.stage === 2 ? 'Boss beaten' : `${STAGES[r.stage].name} cleared`;
  lines.push({ label: dbl >= 0 ? `${label}, doubled` : label, v: STAGES[r.stage].reward * (dbl >= 0 ? 2 : 1) });
  if (rd.playsLeft) lines.push({ label: `${rd.playsLeft} spare play${rd.playsLeft === 1 ? '' : 's'}`, v: rd.playsLeft });
  if (interest) lines.push({ label: `Interest ($1 for every $5)${flags.has('compound') ? ', doubled' : ''}`, v: interest });
  if (r.blitz && rd.time > 0 && Math.floor(rd.time / 10)) lines.push({ label: `Time to spare: ${Math.ceil(rd.time)} s ($1 for every 10 s)`, v: Math.floor(rd.time / 10) });
  const api = runApi(r);
  for (const c of resolveCharms(r.charms)) {
    if (!c.def || !c.def.roundEnd || (c.def.copied && c.def.noCopyEnd)) continue;
    const v = c.def.roundEnd(r, c.st, api) || 0;
    if (v) lines.push({ label: CHARM[c.inst.id].name + (c.def.copied ? ` (copying ${CHARM[c.st.id].name})` : ''), v });
  }
  const res = { gone: [] };
  dropGone(r, res);
  // Rollover: what's left of this round's twists waits for the next one.
  r.rollover = flags.has('rollover') ? Math.min(6, twistsLeft(r)) : 0;
  r.cash = { lines, total: lines.reduce((t, l) => t + l.v, 0), gone: res.gone.map(c => c.id), rollover: r.rollover };
  r.stats.roundsWon++;
  if (r.stage === 2 && !r.stats.critics.includes(r.critic)) r.stats.critics.push(r.critic);
  r.phase = 'cashout';
}
function collect(r) {
  if (r.phase !== 'cashout') return false;
  r.coins += r.cash.total;
  r.stats.earned += r.cash.total;
  r.cash = null;
  if (r.stage === 2 && r.ex === EXHIBITIONS && !r.endless) r.phase = 'won';
  else openShop(r);
  return true;
}
function keepGoing(r) {
  if (r.phase !== 'won') return false;
  r.endless = true;
  openShop(r);
  return true;
}

/* ---------- the shop ---------- */
function priceOf(r, base) {
  let p = base;
  if (r.tier >= 3) p += 1;
  if (flagsOf(r).has('bargain')) p -= 1;
  p = Math.ceil(p * (1 - Math.min(0.75, mods(r).discount)));
  return Math.max(1, p);
}
const owned = (r, id) => r.charms.some(c => c.id === id);
function randomCharm(r, opts = {}) {
  const w = opts.weights || [[R.C, 70], [R.U, 25], [R.R, opts.rare == null ? 5 : opts.rare]];
  const not = new Set(opts.not || []);
  const N = cubeN(r.cubeType);
  const ok = c => !owned(r, c.id) && !not.has(c.id) && fitsN(c, N);
  const rarity = pickWeighted(r, w.filter(p => p[1] > 0));
  let pool = CHARMS.filter(c => c.rarity === rarity && ok(c));
  if (!pool.length) pool = CHARMS.filter(c => c.rarity < R.L && ok(c));
  return pool.length ? pickOne(r, pool).id : null;
}
function giveCharm(r, id) {
  if (r.charms.length >= charmSlots(r)) return false;
  const d = CHARM[id];
  r.charms.push({ id, uid: r.nextUid++, st: d.init ? d.init() : {} });
  seen(r, id);
  return true;
}
const seen = (r, id) => { if (!r.seen.includes(id)) r.seen.push(id); };
// The Algorithms for the patterns of the run's cube.
const studiesFor = r => STUDIES.filter(s => s.n === cubeN(r.cubeType));
// A finger trick you don't have yet, mostly common ones.
function randomTrick(r, not = []) {
  const skip = new Set(r.tricks.map(t => t.id).concat(not));
  const rarity = pickWeighted(r, [[R.C, 60], [R.U, 30], [R.R, 10]]);
  let pool = TRICKS.filter(t => t.rarity === rarity && !skip.has(t.id));
  if (!pool.length) pool = TRICKS.filter(t => !skip.has(t.id));
  return pool.length ? pickOne(r, pool).id : null;
}
function shopItem(r, not) {
  const type = pickWeighted(r, [['charm', 62], ['tool', 14], ['study', 14], ['trick', 10]]);
  if (type === 'charm') {
    const id = randomCharm(r, { not });
    if (id) { seen(r, id); return { type, id, price: priceOf(r, CHARM[id].cost) }; }
  }
  if (type === 'trick') {
    const id = randomTrick(r, not);
    if (id) { seen(r, 't:' + id); return { type, id, price: priceOf(r, TRICK[id].cost) }; }
  }
  if (type === 'study') { const s = pickOne(r, studiesFor(r)); return { type: 'study', id: s.id, price: priceOf(r, s.cost) }; }
  const t = pickOne(r, TOOLS);
  return { type: 'tool', id: t.id, price: priceOf(r, t.cost) };
}
function stockShop(r) {
  const n = BASE.shopSlots + mods(r).shopSlots;
  const items = [];
  for (let i = 0; i < n; i++) items.push(shopItem(r, items.filter(x => x.type === 'charm' || x.type === 'trick').map(x => x.id)));
  return items;
}
function openShop(r) {
  r.phase = 'shop';
  const packs = [0, 1].map(() => {
    const p = pickWeighted(r, PACKS.map(p => [p, p.weight]));
    return { id: p.id, price: priceOf(r, p.cost) };
  });
  r.shop = { items: stockShop(r), packs, rerolls: 0, free: flagsOf(r).has('restock') ? 1 : 0 };
  r.pack = null;
  shopGifts(r);
}
// What skipping a round left waiting for this shop: free packs, free rerolls, a free rare charm.
function shopGifts(r) {
  const S = r.shop, keep = [];
  let pk = 0;
  for (const p of r.perks) {
    if (p.startsWith('pack:') && pk < 2 && PACK[p.slice(5)]) S.packs[pk++] = { id: p.slice(5), price: 0, gift: true };
    else if (p === 'rerolls') S.free += 3;
    else if (p === 'rare') {
      const id = randomCharm(r, { weights: [[R.R, 1]], not: S.items.filter(x => x.type === 'charm').map(x => x.id) });
      if (id) { seen(r, id); S.items.unshift({ type: 'charm', id, price: 0, gift: true }); }
    } else keep.push(p);
  }
  r.perks = keep;
}
const rerollCost = r => (r.shop && r.shop.free > 0 ? 0 : Math.max(0, BASE.reroll - mods(r).rerollOff + r.shop.rerolls));
function reroll(r) {
  if (r.phase !== 'shop' || r.pack) return { ok: false };
  const cost = rerollCost(r);
  if (r.coins < cost) return { ok: false, why: `A reroll costs $${cost}.` };
  r.coins -= cost;
  if (r.shop.free > 0) r.shop.free--; else r.shop.rerolls++;
  // A free gift stays on the shelf until you take it.
  r.shop.items = r.shop.items.filter(x => x.gift && !x.sold).concat(stockShop(r));
  return { ok: true };
}
const fullWhy = { charm: 'Your charm slots are full. Sell a charm first.', tool: 'Your tool slots are full. Use or sell a tool first.', trick: 'Your finger trick slots are full. Sell a trick first.' };
function roomFor(r, type) {
  if (type === 'charm') return r.charms.length < charmSlots(r);
  if (type === 'tool') return r.tools.length < toolSlots(r);
  if (type === 'trick') return r.tricks.length < trickSlots(r);
  return true;
}
function buyItem(r, i) {
  const it = r.shop && r.shop.items[i];
  if (r.phase !== 'shop' || r.pack || !it || it.sold) return { ok: false };
  if (r.coins < it.price) return { ok: false, why: `You need $${it.price}.` };
  if (!roomFor(r, it.type)) return { ok: false, why: fullWhy[it.type] };
  r.coins -= it.price;
  it.sold = true;
  if (it.type === 'charm') giveCharm(r, it.id);
  else if (it.type === 'tool') r.tools.push({ id: it.id, uid: r.nextUid++ });
  else if (it.type === 'trick') r.tricks.push({ id: it.id, uid: r.nextUid++ });
  else levelUp(r, STUDY[it.id].pid);
  return { ok: true, it };
}
function buyUpgrade(r) {
  if (r.phase !== 'shop' || r.pack || !r.upgradeOffer) return { ok: false };
  if (r.coins < UPGRADE_COST) return { ok: false, why: `You need $${UPGRADE_COST}.` };
  r.coins -= UPGRADE_COST;
  const id = r.upgradeOffer;
  r.upgrades.push(id);
  r.upgradeOffer = null;
  return { ok: true, id };
}
const STICKER_KIND_WEIGHTS = [['gold', 20], ['glass', 18], ['lucky', 18], ['echo', 14], ['wild', 14], ['stone', 16]];
const PACK_NEEDS = { portfolio: 'charm', masterwork: 'charm', tool: 'tool', trick: 'trick' };
function buyPack(r, i) {
  const p = r.shop && r.shop.packs[i];
  if (r.phase !== 'shop' || r.pack || !p || p.sold) return { ok: false };
  if (r.coins < p.price) return { ok: false, why: `You need $${p.price}.` };
  const need = PACK_NEEDS[p.id];
  if (need && !roomFor(r, need)) return { ok: false, why: fullWhy[need] };
  r.coins -= p.price;
  p.sold = true;
  const m = mods(r);
  let options = [];
  if (p.id === 'sticker') {
    for (let k = 0; k < 3 + m.stickerChoices; k++) {
      const o = { type: 'sticker', c: rint(r, 6), k: pickWeighted(r, STICKER_KIND_WEIGHTS) };
      if (rnd(r) < 0.3) o.f = pickOne(r, FINISH_IDS);
      options.push(o);
    }
  } else if (p.id === 'tool') options = shuffle(r, TOOLS.slice()).slice(0, 3).map(t => ({ type: 'tool', id: t.id }));
  else if (p.id === 'trick') {
    for (let k = 0; k < 3; k++) { const id = randomTrick(r, options.map(o => o.id)); if (id) { options.push({ type: 'trick', id }); seen(r, 't:' + id); } }
  } else if (p.id === 'study') {
    let pool = shuffle(r, studiesFor(r));
    const fav = mostPlayed(r);
    if (m.studyFocus && fav) pool = [STUDY['study_' + fav]].concat(pool.filter(s => s.pid !== fav));
    options = pool.slice(0, 3).map(s => ({ type: 'study', id: s.id }));
  } else {
    const n = p.id === 'masterwork' ? 2 : 3;
    const weights = p.id === 'masterwork' ? [[R.R, 75], [R.L, 25]] : null;
    for (let k = 0; k < n; k++) {
      let id = null;
      if (weights && pickWeighted(r, weights) === R.L) { const pool = CHARMS.filter(c => c.rarity === R.L && !owned(r, c.id) && !options.some(o => o.id === c.id)); id = pool.length ? pickOne(r, pool).id : null; }
      if (!id) id = randomCharm(r, { not: options.map(o => o.id), weights: weights ? [[R.R, 1]] : null });
      if (id) { options.push({ type: 'charm', id }); seen(r, id); }
    }
  }
  r.pack = { id: p.id, options };
  return { ok: true };
}
function pickFromPack(r, i) {
  const o = r.pack && r.pack.options[i];
  if (!o) return { ok: false };
  if (!roomFor(r, o.type)) return { ok: false, why: fullWhy[o.type] };
  if (o.type === 'charm') giveCharm(r, o.id);
  else if (o.type === 'tool') r.tools.push({ id: o.id, uid: r.nextUid++ });
  else if (o.type === 'trick') r.tricks.push({ id: o.id, uid: r.nextUid++ });
  else if (o.type === 'study') levelUp(r, STUDY[o.id].pid);
  else addSticker(r, o.c, o.k, o.f);
  r.pack = null;
  return { ok: true, o };
}
function skipPack(r) { r.pack = null; return { ok: true }; }
function sellValue(r, inst) { const cost = CHARM[inst.id].cost; return flagsOf(r).has('auction') ? cost : Math.max(1, Math.floor(cost / 2)); }
function sellCharm(r, uid) {
  if (!['shop', 'round', 'intro'].includes(r.phase) || r.pack) return { ok: false };
  const i = r.charms.findIndex(c => c.uid === uid);
  if (i < 0) return { ok: false };
  const v = sellValue(r, r.charms[i]);
  r.charms.splice(i, 1);
  r.coins += v;
  return { ok: true, v };
}
function sellTool(r, uid) {
  const i = r.tools.findIndex(t => t.uid === uid);
  if (i < 0) return { ok: false };
  r.tools.splice(i, 1);
  r.coins += 1;
  return { ok: true, v: 1 };
}
function sellTrick(r, uid) {
  if (!['shop', 'round', 'intro'].includes(r.phase) || r.pack) return { ok: false };
  const i = r.tricks.findIndex(t => t.uid === uid);
  if (i < 0) return { ok: false };
  r.tricks.splice(i, 1);
  r.coins += TRICK_SELL;
  return { ok: true, v: TRICK_SELL };
}
function moveCharm(r, uid, d) {
  const i = r.charms.findIndex(c => c.uid === uid), j = i + d;
  if (i < 0 || j < 0 || j >= r.charms.length) return false;
  [r.charms[i], r.charms[j]] = [r.charms[j], r.charms[i]];
  return true;
}
function leaveShop(r) {
  if (r.phase !== 'shop' || r.pack) return false;
  r.shop = null;
  r.round = null;
  if (r.stage < 2) { r.stage++; r.phase = 'intro'; }
  else { r.ex++; startExhibition(r); }
  return true;
}

/* ---------- tools ---------- */
// cells: places on the front face (0-8), in the order you picked them.
function toolBlocked(r, uid, cells = []) {
  const inst = r.tools.find(t => t.uid === uid);
  if (!inst) return 'That tool is gone.';
  const t = TOOL[inst.id];
  if (t.pick > 0) {
    if (r.phase !== 'round') return 'Use this on stickers on the front face, during a round.';
    if (r.round.pop) return 'Put the popped cubie back first.';
    const face = faceStickers(r);
    if (cells.some(c => !face[c])) return 'Pick stickers, not empty places.';
    if (!cells.length) return `Pick ${t.exact ? t.pick : `up to ${t.pick}`} sticker${t.pick === 1 ? '' : 's'} on the front face.`;
    if (cells.length > t.pick || (t.exact && cells.length !== t.pick)) return t.exact ? `Pick exactly ${t.pick} stickers.` : `Pick up to ${t.pick}.`;
  }
  if (inst.id === 'invitation' && r.charms.length >= charmSlots(r)) return 'Your charm slots are full.';
  return '';
}
function useTool(r, uid, cells = []) {
  const why = toolBlocked(r, uid, cells);
  if (why) return { ok: false, why };
  const inst = r.tools.find(t => t.uid === uid);
  const t = TOOL[inst.id];
  const rd = r.round;
  const slots = rd ? viewFace(rd.orient, 'F', rd.N || 3) : [];
  const ss = cells.map(c => r.coll[rd.cube[slots[c]]]);
  let msg = '';
  if (t.colour != null) { for (const s of ss) { s.c = t.colour; if (s.k === 'stone' || s.k === 'wild') s.k = 'plain'; } msg = `Re-stickered ${ss.length} ${COLOURS[t.colour].name.toLowerCase()}.`; }
  else if (t.kind) { for (const s of ss) s.k = t.kind; msg = `${ss.length === 1 ? 'Sticker is' : 'Stickers are'} now ${KINDS[t.kind].name.toLowerCase()}.`; }
  else if (t.finish) { for (const s of ss) s.f = t.finish; msg = `${ss.length === 1 ? 'Sticker has' : 'Stickers have'} a ${FINISHES[t.finish].name.toLowerCase()} finish now.`; }
  else if (inst.id === 'scraper') {
    cells.forEach(c => { const slot = slots[c]; delete r.coll[rd.cube[slot]]; rd.cube[slot] = rd.bag.length ? rd.bag.pop() : null; });
    msg = `Scraped ${cells.length} out of your collection.`;
  } else if (inst.id === 'stamp') {
    for (let k = 0; k < 2; k++) { const s = addSticker(r, ss[0].c, ss[0].k, ss[0].f); rd.bag.splice(rint(r, rd.bag.length + 1), 0, s.id); }
    msg = 'Added 2 copies to your collection.';
  } else if (inst.id === 'knife') { ss[0].c = ss[1].c; ss[0].k = ss[1].k; if (ss[1].f) ss[0].f = ss[1].f; else delete ss[0].f; msg = 'Copied.'; }
  else if (inst.id === 'windfall') { const v = Math.min(Math.max(0, r.coins), 20); r.coins += v; msg = `+$${v}.`; }
  else if (inst.id === 'notebook') { const pid = mostPlayed(r) || patternsFor(cubeN(r.cubeType))[1].id; levelUp(r, pid); msg = `${PAT[pid].name} is now level ${r.levels[pid]}.`; }
  else if (inst.id === 'invitation') { const id = randomCharm(r); if (id) giveCharm(r, id); msg = id ? `${CHARM[id].name} joins your charms.` : 'No charm left to get.'; }
  // Spare Parts: now and then a tool isn't used up.
  const kept = flagsOf(r).has('spareparts') && rnd(r) < 1 / 3;
  if (kept) msg += ` ${CHARM.spareparts.name}: you still have it.`;
  else r.tools = r.tools.filter(x => x.uid !== uid);
  if (rd) rd.undo = [];
  return { ok: true, msg, kept };
}

/* ---------- skipping a round ---------- */
function rollByes(r) {
  const pool = BYES.filter(b => !b.minEx || r.ex >= b.minEx);
  const a = pickWeighted(r, pool.map(b => [b, b.w]));
  const b = pickWeighted(r, pool.filter(x => x !== a).map(x => [x, x.w]));
  return [a.id, b.id];
}
function byeBlocked(r) {
  if (r.phase !== 'intro' || r.stage > 1) return 'Only Round 1 and Round 2 can be skipped.';
  if (!r.byes || !BYE[r.byes[r.stage]]) return 'There’s nothing for skipping this round.';
  return '';
}
// Skip the round (and the shop after it) for its token.
function takeBye(r) {
  const why = byeBlocked(r);
  if (why) return { ok: false, why };
  const id = r.byes[r.stage];
  r.byes[r.stage] = null;
  const msg = applyBye(r, id);
  r.stats.byes++;
  if (flagsOf(r).has('freshlegs')) r.perks.push('freshlegs');
  for (const c of r.charms) { const d = CHARM[c.id]; if (d && d.bye) d.bye(r, c); }
  r.event = null;
  if (!Array.isArray(r.skipped)) r.skipped = [];
  r.skipped.push(`${r.ex}:${r.stage}`);
  if (r.skipped.length > 30) r.skipped.shift();
  r.stage++;
  return { ok: true, id, msg };
}
// Your most-played patterns, best first (Pair and Line, of the cube you're playing, if you haven't played enough yet).
function topPatterns(r, n) {
  const counts = r.top || r.played;
  const ids = Object.keys(counts).filter(p => PAT[p]).sort((a, b) => counts[b] - counts[a] || PAT[b].rank - PAT[a].rank);
  const pats = patternsFor(cubeN(r.cubeType));
  for (const fam of ['pair', 'line']) { const d = (pats.find(p => p.fam === fam) || pats[0]).id; if (ids.length < n && !ids.includes(d)) ids.push(d); }
  return ids.slice(0, n);
}
function applyBye(r, id) {
  switch (id) {
    case 'freemod': r.perks.push('pack:portfolio'); return 'A free Mod Pack waits in your next shop.';
    case 'freemega': r.perks.push('pack:masterwork'); return 'A free Mega Pack waits in your next shop.';
    case 'freetrick': r.perks.push('pack:trick'); return 'A free Trick Pack waits in your next shop.';
    case 'rerolls': r.perks.push('rerolls'); return 'Your next shop has 3 free rerolls.';
    case 'doubler': r.perks.push('doubler'); return 'The next round you win pays double.';
    case 'fee': r.coins += 8; r.stats.earned += 8; return '+$8.';
    case 'bond': { const v = Math.min(10, Math.floor(Math.max(0, r.coins) / 5)); r.coins += v; r.stats.earned += v; return `+$${v}.`; }
    case 'warmup': r.perks.push('warmup'); return 'Your next round has +1 play and +2 twists to start.';
    case 'practice': { const top = topPatterns(r, 2); for (const pid of top) levelUp(r, pid); return `${top.map(p => `${PAT[p].name} is now level ${r.levels[p]}`).join(', ')}.`; }
    case 'haul': { for (let i = 0; i < 3; i++) addSticker(r, rint(r, 6), pickWeighted(r, STICKER_KIND_WEIGHTS)); return '3 special stickers joined your collection.'; }
    case 'rare': r.perks.push('rare'); return 'A free rare charm waits in your next shop.';
  }
  return '';
}

/* ---------- something at the start of a stage ---------- */
function rollEvent(r) {
  if (r.ex < 2 || rnd(r) >= 0.5) return null;
  const pool = EVENTS.filter(e => eventOk(r, e.id));
  return pool.length ? { id: pickOne(r, pool).id } : null;
}
function eventOk(r, id) {
  if (id === 'swapmeet') { const c = r.charms[r.charms.length - 1]; return !!c && CHARM[c.id].rarity <= R.U; }
  if (id === 'garage') return r.tools.length < toolSlots(r);
  return true;
}
function acceptEvent(r) {
  if (r.phase !== 'intro' || r.stage !== 0 || !r.event) return { ok: false };
  const e = EVENT[r.event.id];
  if (r.coins < e.cost) return { ok: false, why: `You need $${e.cost}.` };
  if (!eventOk(r, e.id)) return { ok: false, why: e.id === 'garage' ? 'Your tool slots are full.' : 'You have no charm to trade.' };
  r.coins -= e.cost;
  let msg = '';
  if (e.id === 'meetup') { const pid = mostPlayed(r) || patternsFor(cubeN(r.cubeType))[1].id; levelUp(r, pid); levelUp(r, pid); msg = `${PAT[pid].name} is now level ${r.levels[pid]}.`; }
  else if (e.id === 'lubesale') { r.stageMods.refill = (r.stageMods.refill || 0) + 1; msg = '+1 twist after every play this stage.'; }
  else if (e.id === 'sponsor') { r.coins += 10; r.stats.earned += 10; r.stageMods.bossX = 1.25; msg = '+$10. This stage’s boss target is 25% higher.'; }
  else if (e.id === 'swapmeet') {
    const idx = r.charms.length - 1, old = r.charms[idx];
    const id = randomCharm(r, { weights: [[CHARM[old.id].rarity + 1, 1]], not: [old.id] });
    if (id) { const d = CHARM[id]; r.charms[idx] = { id, uid: r.nextUid++, st: d.init ? d.init() : {} }; seen(r, id); msg = `${CHARM[old.id].name} is now ${d.name}.`; }
    else msg = 'Nobody wanted to trade.';
  } else if (e.id === 'garage') {
    const api = runApi(r);
    const n = r.tools.length;
    api.giveTool(); api.giveTool();
    msg = `${plural2(r.tools.length - n, 'tool')} for your rack.`;
  } else if (e.id === 'lostfound') {
    const s = addSticker(r, rint(r, 6), pickWeighted(r, STICKER_KIND_WEIGHTS), pickOne(r, FINISH_IDS));
    msg = `A ${FINISHES[s.f].name.toLowerCase()} ${KINDS[s.k].name.toLowerCase()} sticker joined your collection.`;
  }
  r.event = null;
  return { ok: true, id: e.id, msg };
}
function declineEvent(r) {
  if (r.phase !== 'intro' || !r.event) return false;
  r.event = null;
  return true;
}
const plural2 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- puzzles: a cube a few twists from a pattern. Find the twists. ---------- */
const PUZZLE_COUNT = 30;
const PUZZLE_GOALS = ['line', 'block', 'corners', 'cross', 'x', 'twolines', 'ring', 'checker', 'full'];
// Puzzle n (1 to 30): its goal, its par (the twists it was scrambled with) and its stickers. The same every time.
function makePuzzle(n) {
  const g = { rng: seedState('PUZZLE-' + n) };
  const par = 1 + Math.floor((n - 1) / 6);
  const goal = PUZZLE_GOALS[(n * 4 + Math.floor((n - 1) / 9)) % PUZZLE_GOALS.length];
  const env = { flags: new Set(), kind: s => s.k, critic: null };
  const has = (cube, coll) => FACES.some(f => findPatterns(viewFace(M_ID, f).map(i => coll[cube[i]]), env).some(c => c.pid === goal));
  for (let attempt = 0; attempt < 200; attempt++) {
    // a cube with the goal on its front face (in one colour, the rest of that face in others) and the rest shuffled
    const P = PAT[goal], main = rint(g, 6), other = (main + 1 + rint(g, 5)) % 6;
    const front = new Array(9).fill(null);
    for (const c of P.cells) front[c] = main;
    if (Array.isArray(P.two)) for (const c of P.two) front[c] = other;
    if (goal === 'twolines') for (const c of [3, 4, 5]) front[c] = (main + 2) % 6;
    const pool = [];
    for (let c = 0; c < 6; c++) for (let k = 0; k < 9; k++) pool.push(c);
    for (const c of front) if (c != null) pool.splice(pool.indexOf(c), 1);
    shuffle(g, pool);
    for (let i = 0; i < 9; i++) if (front[i] == null) {
      const j = pool.findIndex(c => c !== main);
      front[i] = pool.splice(j < 0 ? 0 : j, 1)[0];
    }
    const coll = {};
    let cube = [];
    const frontSlots = viewFace(M_ID, 'F');
    for (let i = 0; i < 54; i++) { cube.push(i); coll[i] = { id: i, c: 0, k: 'plain' }; }
    frontSlots.forEach((slot, cell) => { coll[slot].c = front[cell]; });
    shuffle(g, pool);
    for (let i = 0; i < 54; i++) if (!frontSlots.includes(i)) coll[i].c = pool.pop();
    if (!has(cube, coll)) continue;
    // scramble it: par twists, none undoing the one before (the solution is those twists, backwards)
    let last = null;
    const moves = [];
    for (let k = 0; k < par; k++) {
      let m;
      do { m = [rint(g, 3), rint(g, 3) - 1, rnd(g) < 0.5 ? 1 : -1]; } while (last && m[0] === last[0] && m[1] === last[1]);
      cube = applyMove(cube, m[0], m[1], m[2]);
      moves.push(m);
      last = m;
    }
    if (has(cube, coll)) continue;
    return { n, goal, par, cube, coll, solution: moves.reverse().map(([a, l, d]) => [a, l, -d]) };
  }
  return null;
}
// Stars for solving puzzle n in this many twists: 3 at par, 2 within two more, 1 otherwise.
const puzzleStars = (par, used) => (used <= par ? 3 : used <= par + 2 ? 2 : 1);
const puzzleLimit = par => par + 6;
// A puzzle to play: a run of its own, kept apart from the run you have going.
function puzzleRun(n) {
  const pz = makePuzzle(n);
  if (!pz) return null;
  const r = newRun({ seed: 'PUZZLE-' + n });
  r.puzzle = { n, goal: pz.goal, par: pz.par };
  r.coll = pz.coll;
  r.nextId = 54;
  r.phase = 'round';
  r.stage = 0;
  r.byes = [null, null]; r.event = null;
  r.round = {
    stage: 0, critic: null, target: 0, score: 0, plays: 1, playsLeft: 1, playsMade: 0, twists: puzzleLimit(pz.par), twistsUsed: 0, refill: 0, usedBefore: 0, wind: false,
    N: 3, cube: pz.cube, orient: M_ID.slice(), bag: [], used: [], undo: [], played: [], firstPid: null, twistedSinceLast: false, snob: null,
    tricksDone: 0, tricksBanked: 0, pop: null, popped: true, notes: [],
  };
  return r;
}
// Is the goal on the front face, as you see it?
function puzzleSolved(r) {
  if (!r.puzzle || !r.round) return false;
  const env = makeEnv(r, true);
  return findPatterns(env.face, env).some(c => c.pid === r.puzzle.goal);
}

/* ---------- Blitz: every round against the clock ---------- */
const blitzTime = stage => (stage === 2 ? 90 : 75);
// The clock runs down while you're in a round. Out of time and short of the target: the run is over.
function blitzTick(r, seconds) {
  const rd = r.round;
  if (!r.blitz || !rd || r.phase !== 'round' || rd.time == null) return false;
  rd.time = Math.max(0, rd.time - seconds);
  if (rd.time > 0) return false;
  rd.timedOut = true;
  r.phase = 'over';
  return true;
}

/* ---------- medals ---------- */
// Everything the medals look at: your saved progress (m), the run you're playing (r) and what just happened (e.res: a play).
function medalStats(m, r, e = {}, today = dayKey()) {
  const live = !!r && !r.counted;
  const res = e.res || null;
  const seenIds = new Set((m.seen || []).concat(r ? r.seen : []));
  const critics = new Set((m.critics || []).concat(r ? r.stats.critics : []));
  return {
    bestEx: Math.max(m.bestEx || 0, r ? r.ex : 0),
    bestPlay: Math.max(m.bestPlay || 0, r ? r.stats.bestPlay : 0),
    wins: m.wins || 0,
    tricks: (m.tricks || 0) + (live ? r.stats.tricks : 0),
    pops: (m.pops || 0) + (live ? r.stats.pops : 0),
    byes: (m.byes || 0) + (live ? r.stats.byes : 0),
    critics: critics.size,
    charms: CHARMS.filter(c => seenIds.has(c.id)).length,
    coins: r ? r.coins : 0,
    pids: res ? (res.pids || [res.pid]).map(famOf) : [],
    pretty: res ? res.pretty || [] : [],
    luckyHits: res ? res.luckyHits || 0 : 0,
    firstPlayWin: !!(res && res.won && r && r.round && r.round.playsMade === 1),
    cubeWins: m.cubeWins || {},
    tierWins: m.tierWins || [],
    streak: dailyStreak(m.daily && m.daily.days, today),
    dailyWon: !!(m.daily && Object.values(m.daily.best || {}).some(b => b && b.won)),
    puzzles: Object.keys(m.puzzles || {}).length,
    puzzles3: Object.values(m.puzzles || {}).filter(v => v >= 3).length,
    blitzWins: m.blitzWins || 0,
    practiceSolves: (m.practice && m.practice.solves) || 0,
    practiceFull: (m.practice && m.practice.full) || 0,
    practiceBest: m.practice && m.practice.best && m.practice.best.ms > 0 ? m.practice.best.ms : null,
    festive: !!m.festive,
  };
}
// The medals you've just earned and don't have yet.
function medalsDue(m, r, e, today) {
  const s = medalStats(m, r, e, today);
  return MEDALS.filter(x => !(m.medals && m.medals[x.id]) && x.test(s)).map(x => x.id);
}
