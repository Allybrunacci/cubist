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
const CUBE_MODS = { classic: {}, gilded: {}, triad: { plays: -2, twists: 5 }, abstract: { plays: -1 } };
function mods(r) {
  const m = { plays: 0, twists: 0, charmSlots: 0, toolSlots: 0, shopSlots: 0, interestCap: 0, discount: 0, rerollOff: 0, stickerChoices: 0, studyFocus: 0 };
  const add = o => { if (o) for (const k in o) m[k] += o[k]; };
  add(CUBE_MODS[r.cubeType]);
  for (const u of r.upgrades) add(UPGRADE[u] && UPGRADE[u].mods);
  for (const c of r.charms) add(CHARM[c.id] && CHARM[c.id].mods);
  return m;
}
const flagsOf = r => new Set(r.charms.map(c => CHARM[c.id] && CHARM[c.id].flag).filter(Boolean));
const charmSlots = r => BASE.charmSlots + mods(r).charmSlots;
const toolSlots = r => BASE.toolSlots + mods(r).toolSlots;
// The boss whose rules are in force: only in the third round, and not with Thick Skin.
const activeCritic = r => (r.round && r.round.critic && !flagsOf(r).has('thickskin') ? r.round.critic : null);
const twistsLeft = r => (r.round ? Math.max(0, r.round.twists - r.round.twistsUsed) : 0);
const stickerAt = (r, id) => (id == null ? null : r.coll[id] || null);
const collectionSize = r => Object.keys(r.coll).length;
// Your most-played pattern: the main pattern of each play (with Multi-Solve, the extra patterns that ride along don't count).
function mostPlayed(r) {
  const counts = r.top || r.played;
  let best = null;
  for (const [pid, n] of Object.entries(counts)) if (!best || n > counts[best] || (n === counts[best] && PAT[pid].rank > PAT[best].rank)) best = pid;
  return best;
}

/* ---------- starting a run ---------- */
function addSticker(r, c, k = 'plain') {
  const s = { id: r.nextId++, c, k };
  r.coll[s.id] = s;
  return s;
}
function newRun(opts = {}) {
  const seed = String(opts.seed || randomSeed()).toUpperCase().slice(0, 24);
  const r = {
    v: 1, seed, rng: seedState(seed), cubeType: CUBE[opts.cube] ? opts.cube : 'classic', ex: 1, stage: 0, phase: 'intro', coins: BASE.coins,
    charms: [], tools: [], levels: {}, played: {}, top: {}, coll: {}, nextId: 1, nextUid: 1, upgrades: [], usedCritics: [], critic: null,
    upgradeOffer: null, round: null, shop: null, pack: null, cash: null, endless: false, seen: [],
    stats: { plays: 0, twists: 0, bestPlay: 0, bestPid: '', roundsWon: 0, critics: [], earned: 0, started: Date.now() },
  };
  if (r.cubeType === 'triad') { for (const c of [0, 1, 2]) for (let i = 0; i < 24; i++) addSticker(r, c); }
  else for (let c = 0; c < 6; c++) for (let i = 0; i < 12; i++) addSticker(r, c, r.cubeType === 'gilded' && i === 0 ? 'gold' : 'plain');
  if (r.cubeType === 'abstract') for (let i = 0; i < 2; i++) { const id = randomCharm(r, { rare: 0 }); if (id) giveCharm(r, id); }
  startExhibition(r);
  return r;
}
function startExhibition(r) {
  r.stage = 0;
  r.phase = 'intro';
  if (r.ex % EXHIBITIONS === 0) r.critic = FINAL_CRITIC.id;
  else {
    let pool = CRITICS.filter(c => c.minEx <= r.ex && !r.usedCritics.includes(c.id));
    if (!pool.length) { r.usedCritics = []; pool = CRITICS.filter(c => c.minEx <= r.ex); }
    r.critic = pickOne(r, pool).id;
    r.usedCritics.push(r.critic);
  }
  const offers = UPGRADES.filter(u => !r.upgrades.includes(u.id) && (!u.need || r.upgrades.includes(u.need)));
  r.upgradeOffer = offers.length ? pickOne(r, offers).id : null;
}
// What the next round asks of you, before you start it.
function roundInfo(r, stage = r.stage) {
  const critic = stage === 2 ? r.critic : null;
  const skin = flagsOf(r).has('thickskin');
  return { stage, name: STAGES[stage].name, target: roundTarget(r.ex, stage, skin ? null : critic), critic, reward: STAGES[stage].reward, disabled: !!critic && skin };
}
function startRound(r) {
  if (r.phase !== 'intro') return false;
  const m = mods(r);
  const info = roundInfo(r);
  const critic = info.critic && !info.disabled ? info.critic : null;
  let plays = Math.max(1, BASE.plays + m.plays);
  let twists = Math.max(0, BASE.twists + m.twists);
  if (critic === 'minimalist') plays = 1;
  if (critic === 'hurrier') twists = Math.floor(twists / 2);
  if (critic === 'formalist') twists = 0;
  const ids = shuffle(r, Object.keys(r.coll).map(Number).sort((a, b) => a - b));
  const cube = new Array(54).fill(null);
  for (let i = 0; i < 54 && i < ids.length; i++) cube[i] = ids[i];
  r.round = {
    stage: r.stage, critic: info.critic, target: info.target, score: 0, plays, playsLeft: plays, playsMade: 0, twists, twistsUsed: 0,
    cube, orient: M_ID.slice(), bag: ids.slice(54), used: [], undo: [], played: [], firstPid: null, twistedSinceLast: false,
    snob: critic === 'coloursnob' ? shuffle(r, [0, 1, 2, 3, 4, 5]).slice(0, 2) : null,
  };
  r.phase = 'round';
  const api = runApi(r);
  for (const c of r.charms.slice()) { const d = CHARM[c.id]; if (d && d.roundStart) d.roundStart(r, c, api); }
  return true;
}

/* ---------- twisting ---------- */
function isFreeTwist(r, layer) {
  const f = flagsOf(r);
  return f.has('perpetual') || (f.has('wristbrace') && layer === 0);
}
// Why a twist can't happen right now, or '' if it can. axis/layer as you see the cube.
function twistBlocked(r, axis, layer) {
  if (r.phase !== 'round' || !r.round) return 'Not now.';
  const crit = activeCritic(r);
  if (layer === 'all') return '';
  if (crit === 'stickler' && layer === 0) return `${CRITIC.stickler.name}: the middle layers won’t turn.`;
  if (!isFreeTwist(r, layer) && twistsLeft(r) <= 0) return 'No twists left this round. Undo one, or play.';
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
  rd.undo.push({ cube: rd.cube.slice(), twistsUsed: rd.twistsUsed, paid, twistedSinceLast: rd.twistedSinceLast });
  if (rd.undo.length > 60) rd.undo.shift();
  const h = viewToHome(rd.orient, axis, layer, dir);
  rd.cube = applyMove(rd.cube, h.axis, h.layer, h.dir);
  if (!free) rd.twistsUsed++;
  r.coins -= paid;
  rd.twistedSinceLast = true;
  r.stats.twists++;
  return { ok: true, axis, layer, dir, free };
}
function turnCube(r, axis, dir) {
  if (!r.round) return false;
  r.round.orient = turnView(r.round.orient, axis, dir);
  return true;
}
function undo(r) {
  const rd = r.round;
  if (!rd || r.phase !== 'round' || !rd.undo.length) return false;
  const u = rd.undo.pop();
  rd.cube = u.cube; rd.twistsUsed = u.twistsUsed; r.coins += u.paid || 0; rd.twistedSinceLast = u.twistedSinceLast;
  return true;
}

/* ---------- the face you'd play ---------- */
function faceStickers(r, f = 'F') {
  const rd = r.round;
  return viewFace(rd.orient, f).map(i => stickerAt(r, rd.cube[i]));
}
function makeEnv(r, preview) {
  const rd = r.round;
  const flags = flagsOf(r);
  const critic = activeCritic(r);
  const kind = s => (critic === 'purist' ? 'plain' : s.k);
  const frontSlots = viewFace(rd.orient, 'F');
  const front = new Set(frontSlots);
  const all = rd.cube.map(id => stickerAt(r, id)).filter(Boolean);
  const others = rd.cube.filter((id, i) => !front.has(i)).map(id => stickerAt(r, id)).filter(Boolean);
  const env = {
    flags, critic, kind, preview, rnd: () => rnd(r), levels: r.levels, charms: resolveCharms(r.charms),
    face: frontSlots.map(i => stickerAt(r, rd.cube[i])),
    firstPlay: rd.playsMade === 0, lastPlay: rd.playsLeft === 1, twistsLeft: twistsLeft(r), twistsUsed: rd.twistsUsed,
    twistedSinceLast: rd.twistedSinceLast, criticRound: r.stage === 2, coins: r.coins, bagLeft: rd.bag.length,
    stonesOwned: Object.values(r.coll).filter(s => s.k === 'stone').length, collectionSize: collectionSize(r),
    all, others, played: rd.played, firstPid: rd.firstPid, fullAll: 0, fullOther: 0, backPids: [],
  };
  const key = matcher(env);
  for (const f of FACES) {
    const keys = faceStickers(r, f).map(key);
    if (monoOf(keys, [0, 1, 2, 3, 4, 5, 6, 7, 8], flags.has('closeenough')) !== false) { env.fullAll++; if (f !== 'F') env.fullOther++; }
  }
  env.backPids = [...new Set(findPatterns(faceStickers(r, 'B'), env).map(c => c.pid))];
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
      const slots = viewFace(r.round.orient, 'F').filter(i => r.round.cube[i] != null && r.coll[r.round.cube[i]].k !== 'wild');
      if (slots.length) r.coll[r.round.cube[pickOne(r, slots)]].k = 'wild';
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
  if (r.phase !== 'round' || !rd || rd.playsLeft <= 0) return null;
  const env = makeEnv(r, false);
  const ev = evaluateFace(env);
  const pid = ev.pid || 'single';
  const critic = env.critic;
  const frontSlots = viewFace(rd.orient, 'F');
  const res = {
    passes: ev.passes, total: ev.total, pid, cells: ev.cells, money: 0, luckyHits: 0, stones: 0, shattered: 0,
    peeled: [], refills: [], msgs: [], gone: [], before: rd.score,
  };
  rd._msgs = res.msgs;
  for (const p of ev.passes) { res.money += p.money; res.luckyHits += p.luckyHits; res.stones += p.stones; }
  const most = mostPlayed(r);
  rd.score += ev.total;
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
  // Glass can shatter after it scores.
  const shatter = new Set();
  if (!env.flags.has('safetyglass')) for (const cell of ev.cells) { const s = env.face[cell]; if (s && env.kind(s) === 'glass' && rnd(r) < 0.25) shatter.add(cell); }
  res.shattered = shatter.size;
  rd._centre = ev.cells.includes(CENTRE_CELL) ? rd.cube[frontSlots[CENTRE_CELL]] : null;
  const api = runApi(r);
  for (const c of r.charms.slice()) { const d = CHARM[c.id]; if (d && d.after) d.after(r, c, res, api); }
  dropGone(r, res);
  // Peel the stickers that scored and refill from the bag.
  for (const cell of ev.cells) {
    const slot = frontSlots[cell], id = rd.cube[slot];
    if (id == null) continue;
    const gone = shatter.has(cell);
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
  delete rd._centre; delete rd._msgs;
  if (critic === 'visionary') { scramble(r, 20); res.scrambled = true; }
  if (rd.score >= rd.target) { roundWon(r); res.won = true; }
  else if (rd.playsLeft <= 0) { r.phase = 'over'; res.lost = true; }
  return res;
}
function dropGone(r, res) {
  for (const c of r.charms.filter(c => c.gone)) res.gone.push(c);
  r.charms = r.charms.filter(c => !c.gone);
}
function scramble(r, n) {
  const rd = r.round;
  for (let i = 0; i < n; i++) rd.cube = applyMove(rd.cube, rint(r, 3), rint(r, 3) - 1, rnd(r) < 0.5 ? 1 : -1);
}

/* ---------- winning a round ---------- */
function roundWon(r) {
  const rd = r.round;
  const lines = [];
  const m = mods(r);
  const interest = Math.min(Math.floor(Math.max(0, r.coins) / 5), BASE.interestCap + m.interestCap);
  lines.push({ label: r.stage === 2 ? 'Boss beaten' : `${STAGES[r.stage].name} cleared`, v: STAGES[r.stage].reward });
  if (rd.playsLeft) lines.push({ label: `${rd.playsLeft} spare play${rd.playsLeft === 1 ? '' : 's'}`, v: rd.playsLeft });
  if (interest) lines.push({ label: 'Interest ($1 for every $5)', v: interest });
  const api = runApi(r);
  for (const c of resolveCharms(r.charms)) {
    if (!c.def || !c.def.roundEnd || (c.def.copied && c.def.noCopyEnd)) continue;
    const v = c.def.roundEnd(r, c.st, api) || 0;
    if (v) lines.push({ label: CHARM[c.inst.id].name + (c.def.copied ? ` (copying ${CHARM[c.st.id].name})` : ''), v });
  }
  const res = { gone: [] };
  dropGone(r, res);
  r.cash = { lines, total: lines.reduce((t, l) => t + l.v, 0), gone: res.gone.map(c => c.id) };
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
  if (flagsOf(r).has('bargain')) p -= 1;
  p = Math.ceil(p * (1 - Math.min(0.75, mods(r).discount)));
  return Math.max(1, p);
}
const owned = (r, id) => r.charms.some(c => c.id === id);
function randomCharm(r, opts = {}) {
  const w = opts.weights || [[R.C, 70], [R.U, 25], [R.R, opts.rare == null ? 5 : opts.rare]];
  const not = new Set(opts.not || []);
  const ok = c => !owned(r, c.id) && !not.has(c.id);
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
function shopItem(r, not) {
  const type = pickWeighted(r, [['charm', 70], ['tool', 15], ['study', 15]]);
  if (type === 'charm') {
    const id = randomCharm(r, { not });
    if (id) { seen(r, id); return { type, id, price: priceOf(r, CHARM[id].cost) }; }
  }
  if (type === 'study') { const s = pickOne(r, STUDIES); return { type: 'study', id: s.id, price: priceOf(r, s.cost) }; }
  const t = pickOne(r, TOOLS);
  return { type: 'tool', id: t.id, price: priceOf(r, t.cost) };
}
function stockShop(r) {
  const n = BASE.shopSlots + mods(r).shopSlots;
  const items = [];
  for (let i = 0; i < n; i++) items.push(shopItem(r, items.filter(x => x.type === 'charm').map(x => x.id)));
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
}
const rerollCost = r => (r.shop && r.shop.free > 0 ? 0 : Math.max(0, BASE.reroll - mods(r).rerollOff + r.shop.rerolls));
function reroll(r) {
  if (r.phase !== 'shop' || r.pack) return { ok: false };
  const cost = rerollCost(r);
  if (r.coins < cost) return { ok: false, why: `A reroll costs $${cost}.` };
  r.coins -= cost;
  if (r.shop.free > 0) r.shop.free--; else r.shop.rerolls++;
  r.shop.items = stockShop(r);
  return { ok: true };
}
function buyItem(r, i) {
  const it = r.shop && r.shop.items[i];
  if (r.phase !== 'shop' || r.pack || !it || it.sold) return { ok: false };
  if (r.coins < it.price) return { ok: false, why: `You need $${it.price}.` };
  if (it.type === 'charm' && r.charms.length >= charmSlots(r)) return { ok: false, why: 'Your charm slots are full. Sell a charm first.' };
  if (it.type === 'tool' && r.tools.length >= toolSlots(r)) return { ok: false, why: 'Your tool slots are full. Use or sell a tool first.' };
  r.coins -= it.price;
  it.sold = true;
  if (it.type === 'charm') giveCharm(r, it.id);
  else if (it.type === 'tool') r.tools.push({ id: it.id, uid: r.nextUid++ });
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
function buyPack(r, i) {
  const p = r.shop && r.shop.packs[i];
  if (r.phase !== 'shop' || r.pack || !p || p.sold) return { ok: false };
  if (r.coins < p.price) return { ok: false, why: `You need $${p.price}.` };
  if ((p.id === 'portfolio' || p.id === 'masterwork') && r.charms.length >= charmSlots(r)) return { ok: false, why: 'Your charm slots are full. Sell a charm first.' };
  if (p.id === 'tool' && r.tools.length >= toolSlots(r)) return { ok: false, why: 'Your tool slots are full. Use or sell a tool first.' };
  r.coins -= p.price;
  p.sold = true;
  const m = mods(r);
  let options = [];
  if (p.id === 'sticker') for (let k = 0; k < 3 + m.stickerChoices; k++) options.push({ type: 'sticker', c: rint(r, 6), k: pickWeighted(r, STICKER_KIND_WEIGHTS) });
  else if (p.id === 'tool') options = shuffle(r, TOOLS.slice()).slice(0, 3).map(t => ({ type: 'tool', id: t.id }));
  else if (p.id === 'study') {
    let pool = shuffle(r, STUDIES.slice());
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
  if (o.type === 'charm') { if (r.charms.length >= charmSlots(r)) return { ok: false, why: 'Your charm slots are full. Sell a charm first.' }; giveCharm(r, o.id); }
  else if (o.type === 'tool') { if (r.tools.length >= toolSlots(r)) return { ok: false, why: 'Your tool slots are full. Use or sell a tool first.' }; r.tools.push({ id: o.id, uid: r.nextUid++ }); }
  else if (o.type === 'study') levelUp(r, STUDY[o.id].pid);
  else addSticker(r, o.c, o.k);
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
  const slots = rd ? viewFace(rd.orient, 'F') : [];
  const ss = cells.map(c => r.coll[rd.cube[slots[c]]]);
  let msg = '';
  if (t.colour != null) { for (const s of ss) { s.c = t.colour; if (s.k === 'stone' || s.k === 'wild') s.k = 'plain'; } msg = `Re-stickered ${ss.length} ${COLOURS[t.colour].name.toLowerCase()}.`; }
  else if (t.kind) { for (const s of ss) s.k = t.kind; msg = `${ss.length === 1 ? 'Sticker is' : 'Stickers are'} now ${KINDS[t.kind].name.toLowerCase()}.`; }
  else if (inst.id === 'scraper') {
    cells.forEach(c => { const slot = slots[c]; delete r.coll[rd.cube[slot]]; rd.cube[slot] = rd.bag.length ? rd.bag.pop() : null; });
    msg = `Scraped ${cells.length} out of your collection.`;
  } else if (inst.id === 'stamp') {
    for (let k = 0; k < 2; k++) { const s = addSticker(r, ss[0].c, ss[0].k); rd.bag.splice(rint(r, rd.bag.length + 1), 0, s.id); }
    msg = 'Added 2 copies to your collection.';
  } else if (inst.id === 'knife') { ss[0].c = ss[1].c; ss[0].k = ss[1].k; msg = 'Copied.'; }
  else if (inst.id === 'windfall') { const v = Math.min(Math.max(0, r.coins), 20); r.coins += v; msg = `+$${v}.`; }
  else if (inst.id === 'notebook') { const pid = mostPlayed(r) || 'pair'; levelUp(r, pid); msg = `${PAT[pid].name} is now level ${r.levels[pid]}.`; }
  else if (inst.id === 'invitation') { const id = randomCharm(r); if (id) giveCharm(r, id); msg = id ? `${CHARM[id].name} joins your charms.` : 'No charm left to get.'; }
  r.tools = r.tools.filter(x => x.uid !== uid);
  if (rd) rd.undo = [];
  return { ok: true, msg };
}
