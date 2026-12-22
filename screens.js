/* Cubist — the screens: the title, a new run, the rounds of each stage, the game, cashing out, the shop, packs, the
   end of a run, the collection book, how to play and settings. */
'use strict';

const UI = {
  screen: 'home', view: null, show: null, busy: false, skip: false, tool: null, sel: [], hl: new Set(), frozen: null,
  bookTab: 'charms', newCube: 'classic', coach: null, pick: null, packPick: null, packFresh: false, dealKey: '', trick: null,
  newTier: null, medalQ: [], pUndo: [], pClock: 0, pAt: 0,
};
const exName = ex => (ex <= EXHIBITIONS ? STAGE_NAMES[ex - 1] : `Rescramble ${ex - EXHIBITIONS}`);
const exLabel = ex => (ex <= EXHIBITIONS ? `Stage ${ex} · ${STAGE_NAMES[ex - 1]}` : `Rescramble ${ex - EXHIBITIONS}`);
const exShort = ex => (ex <= EXHIBITIONS ? `Stage ${ex} of ${EXHIBITIONS}` : `Rescramble ${ex - EXHIBITIONS}`);
const roundLabel = st => (st === 2 ? 'Boss round' : `Round ${st + 1} of 3`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const money = v => `<span class="money num" aria-label="$${v}">$<span class="mv">${v}</span></span>`;
const shortVal = v => String(v).replace(/ (mult|points)$/, '');
const lvl = pid => (RUN && RUN.levels[pid]) || 1;
function mini(pid, cells) {
  const P = PAT[pid], n = P.n || 3;
  const on = new Set(cells || P.cells);
  const two = new Set(Array.isArray(P.two) ? P.two : []);
  return `<span class="mini n${n}" aria-hidden="true">${Array.from({ length: n * n }, (_, i) => `<i class="${two.has(i) ? 'two' : on.has(i) ? 'on' : ''}"></i>`).join('')}</span>`;
}
// The patterns of the cube you're playing (or the 3×3's, outside a run).
const runPatterns = () => patternsFor(RUN ? runN(RUN) : 3);

/* ---------- cards and tokens ---------- */
const BADGE = { 1: '#5B6672', 2: '#1F6FE5', 3: '#C62F35', 4: '#8E46D9', tool: '#B35F00', alg: '#1A7A3D', pack: '#4A525C', upgrade: '#8A6200', sticker: '#4A525C', boss: '#C62F35', trick: '#0E7F88' };
const stickerName = (s, colour) => {
  const base = s.k === 'stone' ? 'stone sticker' : s.k === 'wild' ? 'wild sticker' : `${s.k === 'plain' ? '' : KINDS[s.k].name.toLowerCase() + ' '}${colour || COLOURS[s.c].name.toLowerCase()} sticker`;
  const n = (s.f && FINISHES[s.f] ? FINISHES[s.f].name.toLowerCase() + ' ' : '') + base;
  return n.charAt(0).toUpperCase() + n.slice(1);
};
const stickerText = s => KINDS[s.k].text + (s.f && FINISHES[s.f] ? ` ${FINISHES[s.f].name}: ${FINISHES[s.f].text.charAt(0).toLowerCase()}${FINISHES[s.f].text.slice(1)}` : '');
// What a card shows for anything you can hold, buy or pick.
function cardLook(type, id, o) {
  if (type === 'charm') { const d = CHARM[id]; return { spr: d.spr, pal: d.rarity, rim: RARITY_RIM[d.rarity], name: d.name, text: d.text, kind: `${RARITY[d.rarity]} charm`, badge: BADGE[d.rarity] }; }
  if (type === 'tool') { const d = TOOL[id]; return { spr: d.spr, pal: 'tool', rim: '#FF9A1F', name: d.name, text: d.text, kind: 'Tool · used once', badge: BADGE.tool }; }
  if (type === 'trick') { const d = TRICK[id]; return { spr: d.spr, pal: 'trick', rim: '#2CD4E0', name: d.name, text: `${HOLDS[d.hold].name}: ${d.moves}. ${d.text}`, kind: 'Finger trick · keep it', badge: BADGE.trick, cls: 'trk' }; }
  if (type === 'study') { const d = STUDY[id]; return { spr: d.spr, pal: 1, rim: '#2EB35A', name: d.name, text: `${d.text} Now level ${lvl(d.pid)}.`, kind: `Algorithm · ${PAT[d.pid].name}`, badge: BADGE.alg }; }
  if (type === 'pack') { const d = PACK[id]; return { spr: d.spr, pal: 'white', rim: '#0B1117', name: d.name, text: d.text, kind: 'Pack', badge: BADGE.pack, cls: 'pack pk-' + id }; }
  if (type === 'upgrade') { const d = UPGRADE[id]; return { spr: d.spr, pal: 'gold', rim: '#FFC93D', name: d.name, text: d.text, kind: 'Upgrade · lasts all run', badge: BADGE.upgrade, cls: 'upg' }; }
  // a sticker from a sticker pack
  return { spr: `stk:${o.k}:${o.c}${o.f ? ':' + o.f : ''}`, pal: 1, rim: o.f ? '#5CF9FF' : '#F3F4F6', name: stickerName(o), text: stickerText(o), kind: 'Sticker · yours for good', badge: BADGE.sticker };
}
function cardHtml(look, o = {}) {
  const size = o.size || 'md';
  const px = size === 'lg' ? 64 : size === 'sm' ? 30 : 40;
  const data = Object.entries(o.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
  const tag = o.price != null ? `<span class="tag${o.price === 0 ? ' free' : o.poor ? ' poor' : ''}">${o.price === 0 ? 'Free' : '$' + o.price}</span>` : '';
  const badge = o.badge ? `<span class="badge">${esc(o.badge)}</span>` : '';
  const cls = ['card', size, look.cls, o.lift ? 'lift' : '', o.cls].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" style="--rim:${look.rim};--i:${o.i || 0}" data-act="${o.act}"${data} aria-label="${esc(o.label || look.name)}${o.price != null ? (o.price === 0 ? ', free' : `, $${o.price}`) : ''}">${sprImg(look.spr, look.pal, px)}${tag}${badge}${o.extra || ''}</button>`;
}
const tokenHtml = (c, size = 'md', pal = 'boss') => `<span class="tok ${size}" aria-hidden="true">${sprImg(c.spr, pal, size === 'sm' ? 22 : 34)}</span>`;
const isPick = (zone, i) => !!UI.pick && UI.pick.zone === zone && UI.pick.i === i;
const TRICK_DECK = { spr: 'clubs', pal: 'trick', rim: '#2CD4E0', name: 'Finger tricks', cls: 'trk deck' };
// Your charms, tools and finger tricks, all on screen at once: never anything to swipe. The CSS (.tray) works out the
// sizes from these counts: cards shrink to fit (to 40px at the least), then empty slots go thin, then the cards overlap
// a little, like a fanned hand.
function trayHtml() {
  const cs = charmSlots(RUN), ts = toolSlots(RUN);
  const shop = RUN.phase === 'shop';
  const nc = RUN.charms.length, nto = RUN.tools.length, nt = RUN.tricks.length;
  let h = RUN.charms.map((inst, i) => {
    const d = CHARM[inst.id];
    const v = d.val ? d.val(inst) : '';
    return cardHtml(cardLook('charm', inst.id), { size: 'sm', act: 'charm', data: { uid: inst.uid }, badge: v ? shortVal(v) : '', i, cls: i < nc - 1 ? 'under' : '', label: `${d.name}${v ? `, now ${v}` : ''}`, lift: shop && !!UI.pick && UI.pick.zone === 'charm' && UI.pick.uid === inst.uid });
  }).join('');
  for (let k = nc; k < cs; k++) h += '<span class="slot sm" aria-hidden="true"></span>';
  h += '<span class="sep" aria-hidden="true"></span>';
  h += RUN.tools.map((inst, i) => cardHtml(cardLook('tool', inst.id), { size: 'sm', act: 'tool', data: { uid: inst.uid }, i: nc + i, cls: [UI.tool === inst.uid ? 'armed' : '', i < nto - 1 ? 'under' : ''].filter(Boolean).join(' '), lift: shop && !!UI.pick && UI.pick.zone === 'tool' && UI.pick.uid === inst.uid })).join('');
  for (let k = nto; k < ts; k++) h += '<span class="slot sm tool" aria-hidden="true"></span>';
  // Finger tricks share one card: tap it to see them all.
  if (nt) {
    h += '<span class="sep" aria-hidden="true"></span>';
    h += cardHtml(TRICK_DECK, { size: 'sm', act: 'tricks', badge: `${nt}/${trickSlots(RUN)}`, i: cs + ts, cls: UI.trick ? 'armed' : '', label: `Your finger tricks, ${nt} of ${trickSlots(RUN)}` });
  }
  const n = Math.max(cs, nc) + Math.max(ts, nto) + (nt ? 1 : 0);
  const empty = Math.max(0, cs - nc) + Math.max(0, ts - nto);
  const seps = nt ? 2 : 1;
  // Overlapping happens between cards side by side: charm on charm, tool on tool.
  const pairs = Math.max(0, nc - 1) + Math.max(0, nto - 1);
  // A crowded tray packs tighter and reaches out over the screen's side margins.
  const crowd = n + seps > 8;
  const vars = `--n:${n};--e:${empty};--ed:${Math.max(1, empty)};--seps:${seps};--pairs:${Math.max(1, pairs)};--gap:${crowd ? 3 : 6}px;--sepw:${crowd ? 2 : 6}px;--pad:${crowd ? 10 : 26}px`;
  return `<div class="tray${crowd ? ' crowd' : ''}" id="tray" role="group" style="${vars}" aria-label="Your charms, ${nc} of ${cs}, tools, ${nto} of ${ts}${nt ? `, and finger tricks, ${nt}` : ''}">${h}</div>`;
}
// Redraw the tray in place, without dealing its cards in again.
function swapTray() {
  const t = $('#tray');
  if (!t || !RUN) return;
  t.outerHTML = trayHtml();
  const n = $('#tray');
  if (n) n.classList.add('nodeal');
}
const topBar = (title, sub) => `<header class="top"><button type="button" class="icon-btn" data-act="menu" aria-label="Menu">${icon('menu')}</button><div class="where"><h1 class="big">${esc(title)}</h1>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${RUN && UI.screen === 'run' && !RUN.puzzle ? money(RUN.coins) : ''}</header>`;

/* ---------- puzzles ---------- */
// A puzzle's goal, in words: "an X", "Corners".
const GOAL_WORDS = { line: 'a Line', block: 'a Block', corners: 'Corners', cross: 'a Cross', x: 'an X', twolines: 'Two lines', ring: 'a Ring', checker: 'a Checkerboard', full: 'a Full face' };
const goalText = pid => GOAL_WORDS[pid] || `a ${PAT[pid].name}`;
const PUZZLE_INFO = {};
const puzzleInfo = n => PUZZLE_INFO[n] || (PUZZLE_INFO[n] = (() => { const p = makePuzzle(n); return p ? { goal: p.goal, par: p.par } : null; })());
// The first six are open; each one after opens when you've solved the one before.
const puzzleOpen = n => n <= 6 || !!META.puzzles[n - 1];
const starsHtml = (n, of = 3) => `<span class="stars" role="img" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => icon('star', i < n ? 'on' : '')).join('')}</span>`;
function scrPuzzles() {
  const solved = Object.keys(META.puzzles).length, three = Object.values(META.puzzles).filter(v => v >= 3).length;
  const tiles = Array.from({ length: PUZZLE_COUNT }, (_, i) => {
    const n = i + 1, info = puzzleInfo(n), open = puzzleOpen(n), got = META.puzzles[n] || 0;
    if (!info) return '';
    return `<button type="button" class="panel pz-tile${got ? ' done' : ''}${open ? '' : ' locked'}" data-act="puzzle" data-n="${n}" ${open ? '' : 'aria-disabled="true"'} aria-label="Puzzle ${n}: make ${esc(goalText(info.goal))} in ${plural(info.par, 'twist')}${got ? `, ${got} stars` : ''}${open ? '' : ', locked'}">
      <b class="big">${n}</b>${open ? mini(info.goal) : `<span class="lockbox sm">${icon('lock')}</span>`}<small>${open ? `${esc(PAT[info.goal].name)} · ${info.par}` : 'Locked'}</small>${starsHtml(got)}</button>`;
  }).join('');
  return `<div class="page-head"><button type="button" class="icon-btn" data-act="home" aria-label="Back">${icon('left')}</button><h1 class="big">Puzzles</h1></div>
    <p class="muted small">Each cube is a few twists from a pattern. Make it on the front face, then Check. Solve it in par for 3 stars. ${solved} of ${PUZZLE_COUNT} solved · ${three} at par.</p>
    <div class="pz-grid">${tiles}</div>`;
}
function startPuzzle(n) {
  if (n > PUZZLE_COUNT || !puzzleOpen(n)) { go('puzzles'); return; }
  const r = puzzleRun(n);
  if (!r) return;
  if (PARKED === undefined) PARKED = RUN;
  RUN = r;
  UI.screen = 'run';
  render();
  sfx('tap');
  fxBanner(`Puzzle ${n}`, `Make ${goalText(r.puzzle.goal)} · par ${plural(r.puzzle.par, 'twist')}`, '', 1200);
}
function endPuzzle() {
  if (PARKED === undefined) return;
  RUN = PARKED;
  PARKED = undefined;
}
function checkPuzzle() {
  const pz = RUN.puzzle, rd = RUN.round;
  if (!puzzleSolved(RUN)) { toast(esc(`Not yet: make ${goalText(pz.goal)} on the front face.`)); sfx('nope'); fxShake($('#g-play'), 0.6); return; }
  const stars = puzzleStars(pz.par, rd.twistsUsed), before = META.puzzles[pz.n] || 0;
  META.puzzles[pz.n] = Math.max(before, stars);
  saveAll();
  sfx('win');
  fxConfetti(30);
  queueMedals(awardMedals({ t: 'puzzle' }));
  flushMedals();
  const next = pz.n < PUZZLE_COUNT;
  openSheet(`${sheetHead('', `Puzzle ${pz.n} solved!`, `${plural(rd.twistsUsed, 'twist')} · par ${pz.par}`)}<div class="pz-result">${starsHtml(stars)}</div>
    <p class="center">${stars === 3 ? 'At par: perfect.' : `Do it in ${plural(pz.par, 'twist')} for 3 stars.`}${stars > before && before ? ' A new best.' : ''}</p>
    <div class="btn-row">${next ? '<button type="button" class="btn b-green" data-act="next">Next puzzle</button>' : ''}<button type="button" class="btn b-grey" data-act="again">Try again</button><button type="button" class="btn b-grey" data-act="list">All puzzles</button></div>`, {
    label: `Puzzle ${pz.n} solved`,
    act: {
      next: (a, e, sh) => { sh.close(); startPuzzle(pz.n + 1); },
      again: (a, e, sh) => { sh.close(); startPuzzle(pz.n); },
      list: (a, e, sh) => { sh.close(); go('puzzles'); },
    },
  });
}

/* ---------- which screen ---------- */
function screenKey() {
  if (UI.screen !== 'run' || !RUN) return UI.screen + (UI.screen === 'book' ? UI.bookTab : '');
  return `${RUN.phase}|${RUN.ex}|${RUN.stage}|${RUN.shop ? RUN.shop.rerolls + '/' + RUN.shop.free : ''}`;
}
function render() {
  closeCoach();
  clearInterval(UI.clock);
  clearInterval(UI.pClock);
  if (UI.view) { UI.view.destroy(); UI.view = null; }
  if (UI.show) { UI.show.destroy(); UI.show = null; }
  // Leaving a puzzle: the run you had going comes back.
  if (UI.screen !== 'run' && RUN && RUN.puzzle) endPuzzle();
  const app = $('#app');
  if (UI.screen === 'run' && !RUN) UI.screen = 'home';
  const key = screenKey();
  const fresh = key !== UI.dealKey;
  UI.dealKey = key;
  if (fresh) UI.pick = null;
  let html = '';
  if (UI.screen === 'home') html = scrHome();
  else if (UI.screen === 'new') html = scrNew();
  else if (UI.screen === 'book') html = scrBook();
  else if (UI.screen === 'puzzles') html = scrPuzzles();
  else {
    const p = RUN.phase;
    html = p === 'intro' ? scrIntro() : p === 'round' ? scrGame() : p === 'cashout' ? scrCash() : p === 'shop' ? scrShop() : p === 'over' ? scrOver() : scrWon();
  }
  app.className = 'app ' + (fresh ? 'enter' : 'still') + ' scr-' + (UI.screen === 'run' ? RUN.phase : UI.screen);
  app.innerHTML = html;
  if (fresh) window.scrollTo(0, 0);
  if (UI.screen === 'home') mountHome();
  if (UI.screen === 'run' && RUN.phase === 'round') mountGame();
  if (UI.screen === 'run' && RUN.phase === 'shop') { mountPack(); coachLater('shop', '.shop', 'The shop', 'Tap a card to lift it and read it, then BUY. Charms change the rules: you can hold 5 at a time.'); }
  if (UI.screen === 'run' && RUN.phase === 'cashout' && fresh) mountCash();
  if (UI.screen === 'run' && RUN.phase === 'won' && fresh) fxConfetti();
  fitScreen();
  saveSoon();
  queueMedals(awardMedals({ t: 'tick' }));
  flushMedals();
}
function go(screen) { UI.screen = screen; render(); }

/* ---------- medals ---------- */
const MEDAL_PAL = { 1: 'bronze', 2: 'white', 3: 'gold' };
const medalTok = (m, size = 'md', got = true) => `<span class="tok ${size} medal g${m.grade}${got ? '' : ' off'}" aria-hidden="true">${sprImg(m.spr, got ? MEDAL_PAL[m.grade] : 'dim', size === 'sm' ? 22 : 34)}</span>`;
const styleName = (k, s) => (k === 'body' ? `the ${s.name} cube` : k === 'mat' ? `the ${s.name} mat` : `${s.name} card backs`);
function medalUnlock(id) {
  const got = [];
  for (const k of ['body', 'mat', 'back']) for (const s of STYLES[k]) if (s.medal === id) got.push(styleName(k, s));
  return got.length < 2 ? (got[0] || '') : `${got.slice(0, -1).join(', ')} and ${got[got.length - 1]}`;
}
function queueMedals(list) { if (list && list.length) UI.medalQ.push(...list); }
let MEDAL_T = 0;
// One at a time, at the top of the screen, so they never cover a toast.
function flushMedals() {
  if (!UI.medalQ.length || MEDAL_T) return;
  const id = UI.medalQ.shift();
  const el = document.createElement('div');
  el.className = 'medal-pop';
  el.setAttribute('role', 'status');
  if (typeof id === 'object') el.innerHTML = `${medalTok(MEDAL.solved, 'sm')}<span><b>Medals!</b><small>${esc(`You already had ${plural(id.quiet, 'medal')}. See them in Collection.`)}</small></span>`;
  else {
    const m = MEDAL[id], u = medalUnlock(id);
    el.innerHTML = `${medalTok(m, 'sm')}<span><b>${esc(`${GRADE[m.grade].name} medal: ${m.name}`)}</b><small>${esc(m.text + (u ? ` Unlocks ${u}.` : ''))}</small></span>`;
    sfx('medal');
  }
  document.body.appendChild(el);
  MEDAL_T = setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => { el.remove(); MEDAL_T = 0; flushMedals(); }, 320);
  }, 3600);
}

/* ---------- fitting the screen ---------- */
// The play screens are exactly the visible screen, so there's nothing to scroll (or pull down). One that doesn't fit gets
// tighter step by step (t1 to t3), and the game screen tightens to give the cube room too. If it still doesn't fit, it
// scrolls rather than cut anything off. Sizes come from the layout, so animations moving things about don't count.
const FIT = new Set(['home', 'intro', 'round', 'cashout', 'shop', 'over', 'won']);
function overflows(box, items) {
  const cs = getComputedStyle(box);
  const room = box.clientHeight - (parseFloat(cs.paddingBottom) || 0) + 1;
  for (const el of items) {
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'absolute' || !el.offsetHeight) continue;
    if (el.offsetTop + el.offsetHeight > room) return true;
  }
  return false;
}
function fitScreen(keep) {
  const app = $('#app');
  if (!app) return;
  const on = FIT.has(UI.screen === 'run' && RUN ? RUN.phase : UI.screen);
  const was = keep ? ['t1', 't2', 't3'].filter(t => app.classList.contains(t)).length : 0;
  app.classList.remove('t1', 't2', 't3', 'spill');
  app.classList.toggle('fit', on);
  if (!on) return;
  const pv = $('.pack-view', app);
  const stage = $('#stage', app);
  const tooTall = () => overflows(app, app.querySelectorAll(':scope > *, :scope > .game > *, :scope > .home > *'))
    || (!!pv && overflows(pv, pv.querySelectorAll(':scope > .pv-inner > *')));
  const cramped = () => !!stage && stage.clientHeight < Math.min(300, app.clientHeight * 0.42);
  let t = 0;
  while (t < was) app.classList.add('t' + ++t);
  while (t < 3 && (tooTall() || cramped())) app.classList.add('t' + ++t);
  if (tooTall()) app.classList.add('spill');
}
let FIT_RAF = 0;
const fitSoon = keep => { cancelAnimationFrame(FIT_RAF); FIT_RAF = requestAnimationFrame(() => fitScreen(keep)); };
window.addEventListener('resize', () => fitSoon(false));

/* ---------- the title: a real cube to twist and solve ---------- */
// The cube on the title screen is a real one, saved as you leave it. Your first is a few twists from solved. Scramble
// gives it a proper 25-twist scramble and starts the clock on your first twist; your best time is kept. A cube you
// twist from solved yourself is free play: no clock.
const P_COLL = (() => { const c = {}; for (let i = 0; i < 54; i++) c[i] = { c: homeColour(i, 3), k: 'plain' }; return c; })();
const P_FIRST = "R U R' U' F";
const NO_HL = new Set();
function freshPractice() {
  let cube = solvedCube(3);
  for (const m of parseMoves(P_FIRST)) for (let t = 0; t < (m.twice ? 2 : 1); t++) cube = applyMove(cube, m.axis, m.layer, m.dir);
  return { cube, orient: M_ID.slice(), kind: 'first', moves: 0, ms: 0, going: false, solves: 0, full: 0, best: null, last: null };
}
const okPerm = a => Array.isArray(a) && a.length === 54 && a.every(i => Number.isInteger(i) && i >= 0 && i < 54) && new Set(a).size === 54;
const okOrient = M => Array.isArray(M) && M.length === 9 && M.every(v => v === 0 || v === 1 || v === -1) && M.filter(v => v).length === 3;
function practice() {
  const P = META.practice;
  if (isObj(P) && okPerm(P.cube) && okOrient(P.orient)) return P;
  const keep = isObj(P) ? { solves: P.solves | 0, full: P.full | 0, best: isObj(P.best) && P.best.ms > 0 ? P.best : null } : {};
  return (META.practice = Object.assign(freshPractice(), keep));
}
const pTime = ms => { const s = Math.max(0, ms) / 1000; return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };
function pText(P) {
  if (P.going) return `${plural(P.moves, 'move')} · ${pTime(P.ms)}`;
  if (cubeSolved(P.cube, 3)) return P.best ? `Solved · best ${pTime(P.best.ms)}` : 'Solved! Scramble it for a real solve.';
  if (P.kind === 'full') return 'Scrambled. The clock starts when you twist.';
  if (P.kind === 'first') return 'Drag a row to twist it. Can you solve it?';
  return P.moves ? `${plural(P.moves, 'move')} · free play` : 'Drag a row to twist it.';
}
function pStatus() { const el = $('#p-status'), P = practice(); if (el) { el.textContent = pText(P); el.classList.toggle('going', !!P.going); } }
// The clock runs while you're solving on the title screen: not while you're elsewhere, a sheet is open or the app's hidden.
function pTick() {
  const P = practice(), now = performance.now();
  if (P.going && UI.screen === 'home' && !document.hidden && !SHEET) P.ms += Math.min(1000, now - (UI.pAt || now));
  UI.pAt = now;
  if (P.going) pStatus();
}
const PHOST = {
  state() { const P = practice(); return { N: 3, cube: P.cube, orient: P.orient, coll: P_COLL, hl: NO_HL, sel: null, snob: null, mystic: false, pop: null }; },
  dragOk: () => true,
  blocked: () => '',
  // the title cube's spin, folded into the way the cube faces you
  fold(k) { const P = practice(); for (let i = 0; i < Math.abs(k) % 4; i++) P.orient = turnView(P.orient, 1, Math.sign(k)); },
  onTwist(axis, layer, dir, k = 0) {
    const P = practice();
    // A flick of a half turn that solves the cube on its first quarter stops there, solved.
    if (k > 0 && cubeSolved(P.cube, 3)) return { ok: false };
    const wasSolved = cubeSolved(P.cube, 3);
    UI.pUndo.push({ cube: P.cube.slice(), moves: P.moves });
    if (UI.pUndo.length > 300) UI.pUndo.shift();
    const h = viewToHome(P.orient, axis, layer, dir);
    P.cube = applyMove(P.cube, h.axis, h.layer, h.dir);
    if (wasSolved && !P.going) { P.kind = 'free'; P.moves = 0; }
    if (!P.going && P.kind !== 'free') { P.going = true; P.ms = 0; P.moves = 0; UI.pAt = performance.now(); }
    P.moves++;
    sfx('twist');
    if (!wasSolved && cubeSolved(P.cube, 3)) practiceSolved(); else pStatus();
    saveSoon();
    return { ok: true, dir };
  },
  onTurn(axis, dir) { const P = practice(); P.orient = turnView(P.orient, axis, dir); saveSoon(); return true; },
};
function practiceSolved() {
  const P = practice();
  const kind = P.going ? P.kind : 'free';
  const rec = { ms: Math.round(P.ms), moves: P.moves, at: Date.now() };
  let best = false;
  if (kind !== 'free') {
    P.solves = (P.solves || 0) + 1;
    P.last = rec;
    if (kind === 'full') { P.full = (P.full || 0) + 1; if (!P.best || rec.ms < P.best.ms) { P.best = rec; best = true; } }
  }
  P.going = false; P.kind = 'free'; P.moves = 0;
  UI.pUndo = [];
  saveAll();
  pStatus();
  if (kind === 'free') { sfx('snap'); return; }
  sfx('win');
  fxConfetti(kind === 'full' ? 70 : 45);
  if (UI.show) UI.show.victorySpin();
  fxBanner('Solved!', kind === 'full' ? `${pTime(rec.ms)} · ${plural(rec.moves, 'move')}${best ? ' · a new best' : ''}` : 'Your first cube. Scramble it for a real solve.', 'good', 1800);
  queueMedals(awardMedals({ t: 'practice' }));
  flushMedals();
}
function practiceUndo() {
  const u = UI.pUndo.pop();
  if (!u) { sfx('nope'); return; }
  const P = practice();
  P.cube = u.cube;
  P.moves = u.moves;
  sfx('tap');
  if (UI.show) UI.show.draw();
  pStatus();
  saveSoon();
}
function practiceScramble() {
  const P = practice();
  Object.assign(P, { cube: applyScramble(solvedCube(3), scrambleMoves(3, Math.random)), orient: M_ID.slice(), kind: 'full', moves: 0, ms: 0, going: false });
  UI.pUndo = [];
  sfx('open');
  if (UI.show) { UI.show.anim = null; UI.show.spin = 0; UI.show.spinning = true; UI.show.boost = reducedMotion() ? 0 : 0.012; UI.show.camera(); UI.show.draw(); }
  pStatus();
  saveAll();
}
function scrHome() {
  const st = META.runs ? [`Runs ${META.runs}`, `Wins ${META.wins}`, `Best stage ${Math.min(META.bestEx, 99)}`, META.bestPlay ? `Best play ${fmt(META.bestPlay)}` : ''].filter(Boolean).join(' · ') : 'Twist the cube. Make patterns. Beat the bosses.';
  const where = RUN ? `${exShort(RUN.ex)} · ${RUN.phase === 'over' ? 'run over' : RUN.phase === 'won' ? 'solved' : RUN.phase === 'shop' ? 'in the shop' : roundLabel(RUN.stage).toLowerCase()}${RUN.daily ? ' · daily' : ''}` : '';
  const d = dailyInfo();
  const P = practice();
  return `<div class="home">
    ${ART.logo()}
    <p class="tagline">A roguelike on a twisting cube</p>
    <div class="showcase">
      <div class="sc-box"><canvas id="title-cube" role="img" aria-label="A real cube to solve. Drag a row to twist it, or beside it to turn it. Keys R U F L D B twist it too."></canvas></div>
      <div class="p-strip">
        <button type="button" class="icon-btn" data-act="pundo" aria-label="Undo a twist">${icon('undo')}</button>
        <p class="p-status${P.going ? ' going' : ''}" id="p-status">${esc(pText(P))}</p>
        <button type="button" class="btn b-grey sm" data-act="pscramble" id="p-scramble">${icon('reroll')}<span>Scramble</span></button>
      </div>
    </div>
    <div class="menu">
      ${RUN ? `<button type="button" class="btn b-blue big" data-act="continue">Continue<small>${esc(where)}</small></button>` : ''}
      <button type="button" class="btn ${RUN ? 'b-grey' : 'b-blue'} big" data-act="new">New run</button>
      <div class="chips">
        <button type="button" class="btn b-grey daily-chip" data-act="new">${sprImg('sun', 'gold', 26)}<span><b>Daily Scramble</b><small>${esc(d.best ? `Played today · best stage ${d.best.ex}` : 'Not played today')}${d.streak ? ` · ${plural(d.streak, 'day')} in a row` : ''}</small></span></button>
        <button type="button" class="btn b-grey daily-chip" data-act="puzzles">${icon('puzzle')}<span><b>Puzzles</b><small>${Object.keys(META.puzzles).length} of ${PUZZLE_COUNT} solved</small></span></button>
      </div>
      <div class="row3${fullOK() ? ' four' : ''}">
        <button type="button" class="btn b-grey" data-act="howto">${icon('help')}<span>How to play</span></button>
        <button type="button" class="btn b-grey" data-act="book">${icon('book')}<span>Collection</span></button>
        <button type="button" class="btn b-grey" data-act="settings">${icon('gear')}<span>Settings</span></button>
        ${fullOK() ? `<button type="button" class="btn b-grey" data-act="fullscreen" id="fullbtn">${icon(isFull() ? 'shrink' : 'expand')}<span>${isFull() ? 'Exit full screen' : 'Full screen'}</span></button>` : ''}
      </div>
    </div>
    <p class="stats-line">${esc(st)}</p>
  </div>`;
}
function mountHome() {
  const c = $('#title-cube');
  if (!c) return;
  const P = practice();
  UI.show = new CubeView(c, PHOST, { idle: true, practice: true, spinning: !P.going });
  UI.pAt = performance.now();
  UI.pClock = setInterval(pTick, 100);
}

/* ---------- a new run ---------- */
// Today's Daily Scramble: its date, cube, your best run of it and your streak.
function dailyInfo() {
  const key = dayKey();
  const label = new Date(key + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { key, label, cube: dailyCube(key), best: META.daily.best[key] || null, streak: dailyStreak(META.daily.days, key), going: !!RUN && RUN.daily === key && !RUN.counted };
}
function scrNew() {
  const d = dailyInfo();
  const tier = UI.newTier != null ? UI.newTier : Math.min(META.lastTier || 0, META.tier);
  UI.newTier = tier;
  const opts = CUBES.map(c => {
    const open = META.unlocked.includes(c.id), on = UI.newCube === c.id;
    return `<button type="button" class="panel cube-opt${on ? ' on' : ''}${open ? '' : ' locked'}" data-act="pickcube" data-id="${c.id}" aria-pressed="${on}" ${open ? '' : 'aria-disabled="true"'}>
      <span class="co-art">${open ? ART.cube(c.id, 11) : `<span class="lockbox">${icon('lock')}</span>`}</span>
      <span class="co-main"><b class="big">${esc(c.name)}</b><small>${esc(open ? c.text : `Locked. ${c.unlock.text}`)}</small></span>${on ? `<span class="tick">${icon('check')}</span>` : ''}</button>`;
  }).join('');
  const tiers = TIERS.map((t, i) => {
    const open = i <= META.tier;
    return `<button type="button" data-act="picktier" data-i="${i}" aria-pressed="${i === tier}" ${open ? '' : 'aria-disabled="true"'} aria-label="${esc(t.name)}${open ? '' : ', locked'}">${open ? '' : icon('lock')}${esc(t.name)}</button>`;
  }).join('');
  const best = d.best ? (d.best.won ? 'Solved it' : `Best: stage ${d.best.ex}`) + ` · ${fmt(d.best.points)} points` : 'Not played yet today';
  return `<div class="page-head"><button type="button" class="icon-btn" data-act="home" aria-label="Back">${icon('left')}</button><h1 class="big">New run</h1></div>
    <section class="panel daily" aria-label="Daily Scramble">
      <div class="row">${sprImg('sun', 'gold', 40)}<div class="grow"><div class="label">Daily Scramble · ${esc(d.label)}</div><b class="big">${esc(CUBE[d.cube].name)} cube</b>
        <small>${esc(best)}${d.streak ? ` · ${plural(d.streak, 'day')} in a row` : ''}. The same cube, shops and bosses all day; a new one at midnight.</small></div></div>
      <button type="button" class="btn b-green wide" data-act="${d.going ? 'continue' : 'daily'}">${d.going ? 'Carry on today’s scramble' : d.best ? 'Play it again' : 'Play today’s scramble'}</button>
    </section>
    <div class="label">Competition</div>
    <div class="seg tiers" role="group" aria-label="Competition">${tiers}</div>
    <p class="muted small tier-text">${esc(TIERS[tier].text)}${META.tier < TIERS.length - 1 ? ` Win at ${esc(TIERS[META.tier].name)} to open ${esc(TIERS[META.tier + 1].name)}.` : ''}</p>
    <div class="label">Clock</div>
    <div class="seg tiers modes" role="group" aria-label="Clock"><button type="button" data-act="pickmode" data-v="0" aria-pressed="${!UI.newBlitz}">Untimed</button><button type="button" data-act="pickmode" data-v="1" aria-pressed="${!!UI.newBlitz}">${icon('clock')}Blitz</button></div>
    <p class="muted small tier-text">${UI.newBlitz ? `Blitz: every round against the clock, ${blitzTime(0)} seconds (${blitzTime(2)} for a boss). Out of time is out. Seconds to spare pay $1 for every 10.` : 'Take as long as you like over every round.'}</p>
    <div class="label">Starting cube</div>
    <div class="cube-pick">${opts}</div>
    <div class="label">Seed (optional)</div>
    <label class="field"><span class="vh">Seed</span><input id="seed" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Leave empty for a random run"></label>
    <p class="muted small">The same seed gives the same cubes, shops and bosses.</p>
    <div class="spacer"></div>
    <div class="bottom-bar">${RUN && !RUN.counted ? '<p class="muted small center">A new run ends the run you have going.</p>' : ''}<button type="button" class="btn b-orange big wide" data-act="startrun">Start the run</button></div>`;
}

/* ---------- a stage: its rounds, and the whole solve ---------- */
const byeTok = (b, size = 'sm') => `<span class="tok ${size} bye-tok" aria-hidden="true">${sprImg(b.spr, b.spr.startsWith('stk:') ? 1 : 'gold', size === 'sm' ? 22 : 34)}</span>`;
function scrIntro() {
  const rounds = [0, 1, 2].map(i => {
    const info = roundInfo(RUN, i);
    const done = i < RUN.stage, now = i === RUN.stage;
    const boss = i === 2 ? CRITIC[RUN.critic] : null;
    const rule = boss ? (info.disabled ? 'Thick Skin: this boss’s rule doesn’t apply.' : boss.text) : '';
    const bye = !done && info.bye ? BYE[info.bye] : null;
    const skipped = done && (RUN.skipped || []).includes(`${RUN.ex}:${i}`);
    return `<div class="panel round${now ? ' now' : ''}${done ? ' done' : ''}${boss ? ' boss' : ''}" style="--p:${i + 1}">
      <div class="row"><div class="grow">
        <h2 class="big">${esc(boss ? boss.name : STAGES[i].name)}</h2>
        ${done ? '' : boss ? `<p>${esc(rule)}</p><p class="muted small">Score at least ${fmt(info.target)} · Reward $${info.reward}</p>` : `<p>Score at least <b class="num">${fmt(info.target)}</b> <span class="muted">· Reward $${info.reward}</span></p>`}
      </div>${boss ? tokenHtml(boss, 'md') : done ? `<span class="done-mark">${skipped ? 'Skipped' : 'Cleared'}${icon('check')}</span>` : ''}</div>
      ${now ? `<div class="go-row"><button type="button" class="btn ${boss ? 'b-red' : 'b-orange'} wide" data-act="start">${boss ? 'Play the boss' : `Play ${esc(STAGES[i].name)}`}</button>${bye ? `<button type="button" class="btn b-grey skip" data-act="bye" aria-label="Skip this round for ${esc(bye.name)}">${sprImg(bye.spr, bye.spr.startsWith('stk:') ? 1 : 'gold', 22)}<span>Skip</span></button>` : ''}</div>` : ''}
      ${bye ? `<p class="bye-line${now ? '' : ' later'}"><b>Skip for ${esc(bye.name)}.</b> <span>${esc(bye.text)}</span></p>` : ''}
    </div>`;
  }).join('');
  return `${topBar(exLabel(RUN.ex), roundLabel(RUN.stage))}
    ${trayHtml()}
    ${eventHtml()}
    <div class="rounds">${rounds}</div>
    ${ladderHtml()}
    ${runPanel()}`;
}
function eventHtml() {
  const ev = RUN.event && RUN.stage === 0 ? EVENT[RUN.event.id] : null;
  if (!ev) return '';
  const can = eventOk(RUN, ev.id), poor = RUN.coins < ev.cost;
  return `<section class="panel event" style="--p:0" aria-label="${esc(ev.name)}">
    <div class="row">${byeTok(ev, 'md')}<div class="grow"><div class="label">Before you start</div><h2 class="big">${esc(ev.name)}</h2><p>${esc(ev.text)}</p></div></div>
    <div class="btn-row"><button type="button" class="btn b-grey" data-act="evno">No thanks</button><button type="button" class="btn b-green" data-act="evyes"${!can || poor ? ' aria-disabled="true"' : ''}>${ev.cost ? `Pay $${ev.cost}` : 'Take it'}</button></div>
  </section>`;
}
function ladderHtml() {
  if (RUN.ex > EXHIBITIONS) return `<div class="panel ladder" style="--p:4"><div class="label">${esc(exName(RUN.ex))}</div><p class="muted small">Endless: the targets keep growing. How far can you go?</p></div>`;
  const steps = STAGE_NAMES.map((n, i) => {
    const ex = i + 1, past = ex < RUN.ex, now = ex === RUN.ex;
    const bid = now ? RUN.critic : ex === EXHIBITIONS ? FINAL_CRITIC.id : past ? RUN.usedCritics[i] : null;
    const b = bid && CRITIC[bid];
    const tok = b ? `<span class="tok sm${now ? ' now' : ''}${past ? ' beat' : ''}" aria-hidden="true">${sprImg(b.spr, past ? 'dim' : 'boss', 22)}${past ? `<i class="beat-mark">${icon('check')}</i>` : ''}</span>` : '<span class="tok sm unknown" aria-hidden="true">?</span>';
    return `<li class="${past ? 'past' : now ? 'now' : 'future'}" aria-label="Stage ${ex}, ${esc(n)}${past ? ', beaten' : now ? ', now' : ''}">${tok}<span>${esc(n)}</span></li>`;
  }).join('');
  return `<div class="panel ladder" style="--p:4"><div class="label">The solve · ${EXHIBITIONS} stages</div><ol class="steps">${steps}</ol><div class="label center">Final boss: ${esc(FINAL_CRITIC.name)}</div></div>`;
}
const cnt = (k, v, cls = '') => `<div class="count ${cls}"><span>${esc(k)}</span><b class="num">${esc(v)}</b></div>`;
function runPanel() {
  const s = RUN.stats;
  return `<div class="panel run-panel" style="--p:5"><div class="label">This run${RUN.daily ? ' · Daily Scramble' : ''}${RUN.tier ? ` · ${esc(TIERS[RUN.tier].name)}` : ''}${RUN.blitz ? ' · Blitz' : ''}</div>
    <div class="counts">${cnt('Best play', fmt(s.bestPlay))}${cnt('Points', fmt(s.points || 0))}${cnt('Twists', fmt(s.twists))}</div>
    <div class="counts">${cnt('Cube', CUBE[RUN.cubeType].name)}${cnt('Seed', RUN.seed)}</div></div>`;
}

/* ---------- the game ---------- */
function scrGame() {
  const rd = RUN.round;
  const crit = rd.critic ? CRITIC[rd.critic] : null;
  const off = crit && !activeCritic(RUN);
  const pz = RUN.puzzle;
  const head = pz
    ? `<div class="row between"><div class="row pz-goal">${mini(pz.goal)}<div><div class="label">Goal · on the front face</div><div class="big score" id="g-score">${esc(PAT[pz.goal].name)}</div></div></div>
        <div class="right"><div class="label">Par</div><div class="big target num" id="g-target">${plural(pz.par, 'twist')}</div></div></div>`
    : `<div class="row between"><div><div class="label">Score</div><div class="big score num" id="g-score">${fmt(rd.score)}</div></div>
        <div class="right"><div class="label">Target</div><div class="big target num" id="g-target">${fmt(rd.target)}</div></div></div>`;
  return `<div class="game${pz ? ' puzzle' : ''}" id="game">
    ${topBar(pz ? `Puzzle ${pz.n}` : exLabel(RUN.ex), pz ? `Make ${goalText(pz.goal)} in ${plural(pz.par, 'twist')}` : crit ? `Boss · ${crit.name}` : roundLabel(rd.stage))}
    <section class="panel goal" aria-label="${pz ? 'Goal' : 'Score'}">
      ${head}
      <div class="bar" role="progressbar" aria-label="${pz ? 'Twists used' : 'Score towards the target'}" aria-valuemin="0" aria-valuemax="100" id="g-barwrap"><i id="g-bar"></i></div>
      <button type="button" class="tally" data-act="patterns" id="g-tally" aria-label="Patterns and their scores">
        <span class="pts num" id="g-pts">0</span><span class="x big" aria-hidden="true">×</span><span class="mul num" id="g-mul">0</span>
        <span class="pv"><b class="big" id="g-pname"></b><small id="g-psub"></small></span></button>
      <div class="counts"><span class="count p" id="g-plays"></span><span class="count t" id="g-twists"></span>${RUN.blitz ? '<span class="count c" id="g-time"></span>' : ''}${pz ? '' : '<button type="button" class="count" data-act="bag" id="g-bag"></button>'}</div>
    </section>
    ${crit ? `<div class="boss-strip${off ? ' off' : ''}">${tokenHtml(crit, 'sm')}<p><b>${esc(crit.name)}</b> ${esc(off ? 'Thick Skin: this rule doesn’t apply.' : crit.text)}</p></div>` : ''}
    ${pz ? '' : trayHtml()}
    <div class="stage" id="stage">
      <canvas id="cube" role="img" aria-label="The cube"></canvas>
      ${SET.map ? '<button type="button" class="mapbtn" data-act="map" aria-label="Map of the whole cube"><canvas id="net" width="84" height="63"></canvas></button>' : ''}
      <button type="button" class="turn l" data-act="turn" data-axis="1" data-dir="-1" aria-label="Turn the cube left">${icon('left')}</button>
      <button type="button" class="turn r" data-act="turn" data-axis="1" data-dir="1" aria-label="Turn the cube right">${icon('right')}</button>
      <button type="button" class="turn u" data-act="turn" data-axis="0" data-dir="-1" aria-label="Turn the cube up">${icon('up')}</button>
      <button type="button" class="turn d" data-act="turn" data-axis="0" data-dir="1" aria-label="Turn the cube down">${icon('down')}</button>
    </div>
    <div id="g-pick"></div>
    <div class="actions">
      <button type="button" class="btn b-red" data-act="undo" id="g-undo" aria-label="Undo a twist">${icon('undo')}<span>Undo</span></button>
      <button type="button" class="btn b-blue big" data-act="play" id="g-play" aria-label="${pz ? 'Check the front face' : 'Play the front face'}">${pz ? 'Check' : 'Play'}</button>
      <button type="button" class="btn b-grey" data-act="map" aria-label="Map of the whole cube">${icon('map')}<span>Map</span></button>
    </div>
  </div>`;
}
const HOST = {
  state() {
    if (UI.frozen) return UI.frozen;
    return HOST.live();
  },
  live() {
    if (!RUN || !RUN.round) return null;
    const crit = activeCritic(RUN);
    return { N: RUN.round.N || 3, cube: RUN.round.cube, orient: RUN.round.orient, coll: RUN.coll, hl: UI.hl, sel: UI.tool ? UI.sel : null, snob: crit === 'coloursnob' ? RUN.round.snob : null, mystic: crit === 'mystic', pop: RUN.round.pop };
  },
  // Can a finger move the cube right now? (Taps still work, for tools and reading stickers.)
  dragOk() { return !UI.busy && !!RUN && RUN.phase === 'round' && !UI.tool; },
  refuse() { if (UI.tool) toast('Use or cancel the tool first.'); },
  blocked(axis, layer) { return RUN ? twistBlocked(RUN, axis, layer) : 'Not now.'; },
  onTwist(axis, layer, dir) {
    if (UI.busy || !RUN || RUN.phase !== 'round') return null;
    if (UI.tool) { toast('Use or cancel the tool first.'); return null; }
    const res = twist(RUN, axis, layer, dir);
    if (!res.ok) { if (!UI.popNew) { toast(esc(res.why)); sfx('nope'); } return res; }
    sfx('twist');
    afterChange();
    if (res.wind) toast(`${esc(CHARM.secondwind.name)}: +4 twists.`);
    if (res.popped) { popped(); return res; }
    if (META.tips.includes('front')) coachLater('play', '#g-play', 'Play it', 'Score the front face. Reach the target before your plays run out.');
    else if (META.tips.includes('swipe')) coachLater('front', '#g-tally', 'The front face is your hand', 'Its best pattern shows here, as points × mult. Bigger patterns score more.');
    return res;
  },
  onTurn(axis, dir) {
    if (UI.busy || !RUN || RUN.phase !== 'round') return false;
    turnCube(RUN, axis, dir);
    afterChange();
    return true;
  },
  onTap(hit) {
    if (UI.busy || !RUN || !RUN.round) return;
    const cell = viewFace(RUN.round.orient, 'F', RUN.round.N || 3).indexOf(hit.slot);
    if (UI.tool) {
      if (cell < 0) { toast('Pick stickers on the front face.'); return; }
      const t = TOOL[RUN.tools.find(x => x.uid === UI.tool).id];
      const i = UI.sel.indexOf(cell);
      if (i >= 0) UI.sel.splice(i, 1);
      else if (UI.sel.length < t.pick) UI.sel.push(cell);
      else { toast(`This tool takes ${t.pick === 1 ? 'one sticker' : `up to ${t.pick}`}.`); return; }
      if (!RUN.coll[RUN.round.cube[hit.slot]]) { UI.sel = UI.sel.filter(c => c !== cell); toast('That place is empty.'); }
      sfx('tap');
      pickBar();
      UI.view.draw();
      return;
    }
    const s = RUN.coll[RUN.round.cube[hit.slot]];
    if (!s) return;
    const crit = activeCritic(RUN);
    if (crit === 'mystic' && cell < 0) { toast(`${esc(CRITIC.mystic.name)}: that face is hidden.`); return; }
    const snob = crit === 'coloursnob' ? RUN.round.snob : null;
    stickerSheet(snob && s.c === snob[1] ? Object.assign({}, s, { c: snob[0] }) : s, cell >= 0 ? 'On the front face' : 'On the cube', !!snob && (s.c === snob[0] || s.c === snob[1]));
  },
};
function mountGame() {
  UI.tool = null; UI.sel = []; UI.trick = null;
  UI.view = new CubeView($('#cube'), HOST, { idle: true });
  updateHud();
  updatePreview();
  drawMini();
  $('#game').addEventListener('pointerdown', () => { if (UI.busy) UI.skip = true; }, true);
  if (RUN.blitz) { UI.clockAt = performance.now(); UI.clock = setInterval(tickClock, 250); }
  if (RUN.round.pop) { popBar(); return; }
  if (RUN.puzzle) return;
  if (!META.tips.includes('swipe')) setTimeout(() => coach('swipe', '.goal', 'Twist the cube', 'Drag a row or column to twist it: it follows your finger. Drag beside the cube, or use the arrows, to turn the whole cube. That’s free.'), 350);
  else if (RUN.tools.length) coachLater('tools', '#tray', 'Tools', 'Tap a tool, then pick stickers on the front face to use it.');
  else if (RUN.tricks.length) coachLater('tricks', '#tray', 'Finger tricks', 'Tap the trick card to do a whole finger trick for just one twist.');
}
function afterChange() {
  updateHud();
  updatePreview();
  drawMini();
  if (UI.trick) trickBar();
  saveSoon();
}
// Blitz: the clock runs while you're in the round, and stops while the screen is busy scoring, hidden, or under a sheet.
function tickClock() {
  const now = performance.now(), dt = Math.min(1, (now - (UI.clockAt || now)) / 1000);
  UI.clockAt = now;
  if (!RUN || !RUN.blitz || RUN.phase !== 'round' || !$('#game')) return;
  if (UI.busy || document.hidden || SHEET) return;
  const out = blitzTick(RUN, dt);
  showClock();
  if (out) {
    clearInterval(UI.clock);
    UI.busy = true;
    saveAll();
    sfx('lose');
    fxShake($('#app'), 1.2);
    fxBanner('Time!', 'Out of time', 'bad', 1400, true).then(() => { UI.busy = false; if (UI.screen === 'run' && RUN) render(); });
  }
}
function showClock() {
  const el = $('#g-time'), rd = RUN && RUN.round;
  if (!el || !rd || rd.time == null) return;
  const t = Math.ceil(rd.time);
  el.innerHTML = `<span>Time</span><b class="num">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b>`;
  el.classList.toggle('low', t <= 15);
}
function updateHud() {
  const rd = RUN && RUN.round;
  if (!rd || !$('#g-score')) return;
  const pz = RUN.puzzle;
  if (pz) {
    const limit = rd.twists;
    $('#g-bar').style.width = clamp(rd.twistsUsed / limit * 100, 0, 100) + '%';
    $('#g-barwrap').setAttribute('aria-valuenow', String(Math.round(rd.twistsUsed / limit * 100)));
    $('#g-plays').innerHTML = `<span>Twists used</span><b class="num">${rd.twistsUsed}</b>`;
    $('#g-plays').classList.toggle('over', rd.twistsUsed > pz.par);
    $('#g-twists').innerHTML = `<span>Left</span><b class="num">${twistsLeft(RUN)}</b>`;
    $('#g-twists').classList.toggle('low', twistsLeft(RUN) <= 2);
  } else {
    $('#g-score').textContent = fmt(rd.score);
    const pct = clamp(rd.score / rd.target * 100, 0, 100);
    $('#g-bar').style.width = pct + '%';
    $('#g-barwrap').setAttribute('aria-valuenow', String(Math.round(pct)));
    const pl = $('#g-plays');
    pl.innerHTML = `<span>Plays</span><b class="num">${rd.playsLeft}</b>`;
    pl.classList.toggle('low', rd.playsLeft === 1);
    const free = flagsOf(RUN).has('perpetual');
    const tw = $('#g-twists');
    const left = twistsLeft(RUN), more = free ? 0 : nextRefill(RUN);
    tw.innerHTML = `<span>Twists</span><b class="num">${free ? 'Free' : left}${more ? `<small class="refill" aria-hidden="true">+${more}</small>` : ''}</b>${more ? `<span class="vh">, and ${more} more after this play</span>` : ''}`;
    tw.classList.toggle('low', !free && (more ? left === 0 : left <= 2));
    $('#g-bag').innerHTML = `<span>Bag</span><b class="num">${rd.bag.length}</b>`;
    $('#g-bag').setAttribute('aria-label', `${rd.bag.length} stickers left in your bag. Show them`);
  }
  showClock();
  $$('.top .money .mv').forEach(el => { el.textContent = RUN.coins; });
  $('#g-undo').disabled = UI.busy || !rd.undo.length || !!rd.pop;
  $('#g-play').disabled = UI.busy || RUN.phase !== 'round' || !!rd.pop;
}
function drawMini() {
  const c = $('#net');
  if (c && HOST.state()) drawNet(c, HOST.state(), 84, 63);
}
function setTally(points, mult, name, sub, zero) {
  const p = $('#g-pts'), m = $('#g-mul');
  if (!p) return;
  p.textContent = fmt(points);
  m.textContent = fmtMult(mult);
  $('#g-pname').textContent = name;
  $('#g-psub').textContent = sub;
  $('#g-tally').classList.toggle('zero', !!zero);
  $('#g-tally').classList.remove('pretty');
}
const prettyWords = ids => ids.map(id => `${PRETTY_BY[id].name} ×${fmtMult(PRETTY_BY[id].x * (flagsOf(RUN).has('patternbook') ? 2 : 1))}`).join(', ');
function updatePreview() {
  if (!$('#g-pts') || !RUN.round) return;
  if (RUN.round.pop) { UI.hl = new Set(); if (UI.view) UI.view.draw(); setTally(0, 0, 'Pop!', 'Put the cubie back to play'); return; }
  const ev = previewFace(RUN);
  UI.hl = new Set(ev && ev.passes.length ? ev.cells : []);
  if (UI.view) UI.view.draw();
  if (!ev || !ev.passes.length) { setTally(0, 0, 'Nothing to play', 'The front face is empty'); return; }
  const last = ev.passes[ev.passes.length - 1];
  const many = ev.passes.length > 1;
  const zero = ev.passes.every(p => p.zero);
  const name = many ? `Multi-Solve: ${ev.passes.length} patterns` : PAT[last.pid].name + (last.diagonal ? ' (diagonal)' : '');
  const pretty = ev.pretty && ev.pretty.length ? ` · ${prettyWords(ev.pretty)}` : '';
  const sub = zero ? `Scores nothing: ${last.zero}` : many ? `${ev.passes.map(p => PAT[p.pid].name).join(' + ')} · +${fmt(ev.total)}${pretty}` : `Level ${lvl(last.pid)} · +${fmt(ev.total)}${pretty}${ev.lucky ? ' · lucky chances' : ''}`;
  setTally(last.points, last.mult, name, sub, zero);
  $('#g-tally').classList.toggle('pretty', !!pretty && !zero);
  const c = $('#cube');
  if (c) c.setAttribute('aria-label', `The cube. Front face, row by row: ${frontWords()}. Best pattern: ${name}, ${fmt(ev.total)}${pretty}.`);
  say(`${name}, ${fmt(ev.total)}${pretty}`);
}
function frontWords() {
  return faceStickers(RUN).map(s => (!s ? 'empty' : stickerName(s).replace(/ sticker$/, '').toLowerCase())).reduce((a, w, i) => a + (i % runN(RUN) ? ', ' : i ? '; ' : '') + w, '');
}

/* ---------- playing the front face ---------- */
const wait = ms => (UI.skip ? Promise.resolve() : sleep(ms));
async function doPlay() {
  if (UI.busy || !RUN || RUN.phase !== 'round') return;
  if (RUN.round.pop) { toast('Put the popped cubie back first.'); sfx('nope'); return; }
  if (RUN.puzzle) { checkPuzzle(); return; }
  if (UI.tool) cancelTool();
  if (UI.trick) closeTricks();
  const rd = RUN.round;
  const frontSlots = viewFace(rd.orient, 'F', rd.N || 3);
  const snap = {};
  for (const id of rd.cube) if (id != null) snap[id] = Object.assign({}, RUN.coll[id]);
  const st = HOST.state();
  UI.frozen = Object.assign({}, st, { cube: rd.cube.slice(), orient: rd.orient.slice(), coll: snap, hl: new Set(), sel: null });
  const oldFront = new Map(frontSlots.map((slot, cell) => [cell, snap[rd.cube[slot]] || null]));
  const res = play(RUN);
  if (!res) { UI.frozen = null; return; }
  queueMedals(awardMedals({ t: 'play', res }));
  UI.busy = true; UI.skip = false;
  closeCoach();
  if (!META.tips.includes('play')) META.tips.push('play');
  $('#g-play').disabled = true;
  $('#g-undo').disabled = true;
  $('#g-plays').innerHTML = `<span>Plays</span><b class="num">${rd.playsLeft}</b>`;
  saveAll();
  fxSquash($('#cube'));
  sfx('snap');
  try { await scoreAndPeel(res, rd, oldFront); }
  finally { UI.frozen = null; UI.busy = false; }
}
// The rest of a play, once it has counted: the scoring animation, peeling, and winning or losing.
async function scoreAndPeel(res, rd, oldFront) {
  await animateScoring(res);
  // You can leave the game from the menu while it scores: the play has already counted, so just stop here.
  const gone = () => { if ($('#game') && RUN && RUN.round === rd) return false; UI.frozen = null; UI.busy = false; return true; };
  if (gone()) return;
  UI.frozen = null;
  UI.hl = new Set();
  if (!res.scrambled && res.peeled.length) {
    const map = new Map(res.peeled.map(p => [p.cell, oldFront.get(p.cell)]));
    for (const p of res.peeled) {
      const s = oldFront.get(p.cell), pt = UI.view && UI.view.cellPoint(p.cell);
      if (s && pt) { const hex = s.k === 'stone' ? STONE.hex : s.k === 'wild' ? '#FFFFFF' : COLOURS[s.c].hex; fxBurst(pt[0], pt[1], p.shattered ? ['#BFE3FF', '#FFFFFF'] : [hex, shadeHex(hex, -0.35), '#FFFFFF'], p.shattered ? 14 : 8); }
    }
    if (UI.view) UI.view.startPeel(map, SET.fast ? 300 : 520);
    sfx('peel');
    await wait(SET.fast ? 300 : 520);
    if (gone()) return;
  } else if (res.scrambled) { toast(`${esc(FINAL_CRITIC.name)} scrambled your cube.`); sfx('turn'); }
  if (UI.view) UI.view.draw();
  const notes = res.msgs.slice();
  if (res.shattered) notes.push(`${plural(res.shattered, 'glass sticker')} shattered.`);
  if (res.stayed.length) notes.push(`${plural(res.stayed.length, 'matte sticker')} stayed put.`);
  for (const c of res.gone) notes.push(`${CHARM[c.id].name} ${c.id === 'gelato' ? 'melted' : 'is used up'}.`);
  if (res.money) notes.push(`+$${res.money}`);
  if (notes.length) toast(esc(notes.join(' ')), 3600);
  if (res.won) {
    sfx('win');
    fxConfetti(40);
    await fxBanner(rd.stage === 2 ? 'Boss beaten!' : 'Round cleared!', `${fmt(rd.score)} of ${fmt(rd.target)}`, 'good', 1300, true);
    UI.busy = false;
    if (UI.screen === 'run' && RUN) render();
  } else if (res.lost) {
    sfx('lose');
    fxShake($('#app'), 1.4);
    await fxBanner('DNF', 'Did not finish', 'bad', 1400, true);
    UI.busy = false;
    if (UI.screen === 'run' && RUN) render();
  } else { UI.busy = false; swapTray(); afterChange(); flushMedals(); if (res.refill) refilled(res.refill); }
}
// The next play's twists arrive: float them up from the count, and say what happened the first time.
function refilled(n) {
  const el = $('#g-twists');
  if (el) { const b = el.getBoundingClientRect(); fxFloat(b.left + b.width / 2, b.top, `+${n}`, 't'); fxPulse(el); }
  coachLater('refill', '#g-twists', 'More twists', `Every play brings more twists: here are ${n}. Twists you don’t use carry over to your next play.`);
}
async function animateScoring(res) {
  const n = res.passes.reduce((t, p) => t + p.steps.length, 0);
  const per = SET.fast || reducedMotion() ? 40 : clamp(1900 / Math.max(1, n), 70, 210);
  const here = () => !!$('#game') && !!UI.frozen;
  let k = 0;
  for (const pass of res.passes) {
    if (!here()) return;
    UI.frozen.hl = new Set(pass.cells);
    if (UI.view) UI.view.draw();
    const name = PAT[pass.pid].name, sub = pass.zero ? `Scores nothing: ${pass.zero}` : `Level ${lvl(pass.pid)}`;
    setTally(pass.base[0], pass.base[1], name, sub, !!pass.zero);
    fxPulse($('#g-tally'));
    await wait(per * 2);
    for (const s of pass.steps) {
      if (!here()) return;
      setTally(s.points, s.mult, name, sub);
      fxPulse(s.k === 'p' ? $('#g-pts') : s.k === '$' ? $('.top .money') : $('#g-mul'), s.k === 'x');
      if (s.src && s.src.t === 'pretty') {
        // A pretty pattern on the whole cube: a jackpot.
        sfx('jackpot');
        const tl = $('#g-tally');
        if (!UI.skip) { fxShake($('.goal'), 1); fxBanner(PRETTY_BY[s.src.id].name, `Pretty pattern · ×${fmtMult(s.v)}`, 'good', SET.fast ? 700 : 1100); }
        if (tl && !UI.skip) { const t = tl.getBoundingClientRect(); fxFloat(t.left + t.width / 2, t.top, `×${fmtMult(s.v)}`, 'x'); }
        await wait(SET.fast ? 500 : 900);
        continue;
      }
      pop(s);
      sfx(s.k, k++);
      await wait(per);
    }
    setTally(pass.points, pass.mult, name, `${sub} · +${fmt(pass.total)}`, !!pass.zero);
    await wait(per * 3);
  }
  if (!here() || !RUN || !RUN.round) return;
  sfx('score');
  const rd = RUN.round;
  fxCount($('#g-score'), res.before, res.before + res.total, UI.skip ? 0 : 650);
  fxPulse($('#g-score'), true);
  if (res.total >= rd.target * 0.5) fxShake($('.goal'), res.total >= rd.target ? 1.3 : 0.8);
  const bar = $('#g-bar');
  if (bar) bar.style.width = clamp((res.before + res.total) / rd.target * 100, 0, 100) + '%';
  await wait(700);
}
function pop(s) {
  let pt = null;
  if (s.src && s.src.t === 'charm') {
    const card = $(`#tray .card[data-uid="${s.src.uid}"]`);
    if (card) {
      const r = card.getBoundingClientRect();
      pt = [r.left + r.width / 2, r.top - 4];
      card.classList.remove('wiggle'); void card.offsetWidth; card.classList.add('wiggle');
    }
  } else if (s.cell != null && UI.view) pt = UI.view.cellPoint(s.cell);
  if (!pt || UI.skip) return;
  fxFloat(pt[0], pt[1], s.k === 'p' ? `+${fmt(s.v)}` : s.k === 'm' ? `+${fmtMult(s.v)} mult` : s.k === 'x' ? `×${fmtMult(s.v)}` : `+$${s.v}`, s.k === '$' ? 'cash' : s.k);
}

/* ---------- tools ---------- */
function armTool(uid) {
  if (RUN.round && RUN.round.pop) { toast('Put the popped cubie back first.'); sfx('nope'); return; }
  UI.trick = null;
  UI.tool = uid;
  UI.sel = [];
  const g = $('#game');
  if (g) g.classList.add('picking');
  pickBar();
  swapTray();
  if (UI.view) UI.view.draw();
}
function cancelTool() {
  UI.tool = null; UI.sel = [];
  const pb = $('#g-pick');
  if (pb) pb.innerHTML = '';
  const g = $('#game');
  if (g) g.classList.remove('picking');
  if (RUN) swapTray();
  if (UI.view) UI.view.draw();
  barBack();
}
// A popped cubie's bar comes back whenever another bar goes away.
const barBack = () => { if (RUN && RUN.round && RUN.round.pop && $('#game') && !UI.busy) popBar(); };
function pickBar() {
  const pb = $('#g-pick');
  const inst = RUN.tools.find(t => t.uid === UI.tool);
  if (!pb || !inst) return;
  const t = TOOL[inst.id];
  const need = t.exact ? `exactly ${t.pick}` : t.pick === 1 ? 'one sticker' : `up to ${t.pick} stickers`;
  pb.innerHTML = `<div class="pick-bar panel">${sprImg(t.spr, 'tool', 30)}<p><b>${esc(t.name)}</b>: tap ${need} on the front face. ${UI.sel.length} picked.</p>
    <button type="button" class="btn b-grey sm" data-act="toolcancel">Cancel</button><button type="button" class="btn b-green sm" data-act="tooluse" ${UI.sel.length ? '' : 'disabled'}>Use</button></div>`;
  fitSoon(true);
}
function useNow(uid, cells) {
  const res = useTool(RUN, uid, cells);
  if (!res.ok) { toast(esc(res.why)); sfx('nope'); return false; }
  sfx('buy');
  toast(esc(res.msg));
  UI.tool = null; UI.sel = [];
  if ($('#g-pick')) $('#g-pick').innerHTML = '';
  if ($('#game')) $('#game').classList.remove('picking');
  if (RUN.phase === 'round' && $('#game')) {
    swapTray();
    afterChange();
    for (const c of cells) { const pt = UI.view && UI.view.cellPoint(c); if (pt) fxBurst(pt[0], pt[1], ['#FFC93D', '#FFFFFF', '#FF9A1F'], 8, 50); }
    barBack();
  } else { UI.pick = null; render(); }
  return true;
}

/* ---------- finger tricks ---------- */
// The trick bar takes the place of Undo, Play and Map. You can still twist and turn while it's open, and it shows what
// the front face would play after each trick.
function openTricks(uid) {
  if (UI.busy || !RUN || !RUN.round) return;
  if (RUN.round.pop) { toast('Put the popped cubie back first.'); sfx('nope'); return; }
  if (UI.tool) cancelTool();
  UI.trick = { sel: uid != null ? uid : RUN.tricks.length === 1 ? RUN.tricks[0].uid : null };
  const g = $('#game');
  if (g) g.classList.add('picking');
  swapTray();
  trickBar();
  sfx('lift');
}
function closeTricks() {
  UI.trick = null;
  const pb = $('#g-pick');
  if (pb) pb.innerHTML = '';
  const g = $('#game');
  if (g) g.classList.remove('picking');
  if (RUN) swapTray();
  fitSoon(false);
  barBack();
}
const evWords = ev => (!ev || !ev.passes.length ? 'nothing' : `${ev.passes.length > 1 ? 'Multi-Solve' : PAT[ev.passes[ev.passes.length - 1].pid].name} +${fmt(ev.total)}`);
// The front face as a trick leaves it, in the same stickers as the menus and the book, marks and all (so it's never
// colour alone), and as the Colour Snob shows them. A cubie that pops out leaves a dashed gap, as on the cube.
function afterFace(face) {
  const N = runN(RUN), px = N <= 2 ? 26 : N >= 4 ? 14 : 18;
  const snob = activeCritic(RUN) === 'coloursnob' ? RUN.round.snob : null;
  const looks = s => (snob && s.c === snob[1] ? Object.assign({}, s, { c: snob[0] }) : s);
  const name = s => (!s ? 'empty' : stickerName(s, snob && (s.c === snob[0] || s.c === snob[1]) ? `${COLOURS[snob[0]].name.toLowerCase()} or ${COLOURS[snob[1]].name.toLowerCase()}` : null).toLowerCase());
  const rows = [];
  for (let i = 0; i < N; i++) rows.push(face.slice(i * N, i * N + N).map(name).join(', '));
  const cells = face.map(s => (s ? stickerSVG(looks(s), px) : '<span class="tb-gap"></span>')).join('');
  return `<figure class="tb-after" role="img" aria-label="${esc(`After the trick, the front face, row by row: ${rows.join('; ')}.`)}"><figcaption>After</figcaption><div class="tb-face" style="--n:${N};--px:${px}px">${cells}</div></figure>`;
}
function trickBar() {
  const pb = $('#g-pick');
  if (!pb || !UI.trick || !RUN.round) return;
  const sel = UI.trick.sel;
  // The two long one-word names may break, with a hyphen, when three tricks share a narrow phone.
  const pickName = s => esc(s).replace('Sledgehammer', 'Sledge&shy;hammer').replace('Hedgeslammer', 'Hedge&shy;slammer');
  const list = RUN.tricks.map(t => {
    const d = TRICK[t.id];
    return `<button type="button" class="tb-item${t.uid === sel ? ' on' : ''}" data-act="tricksel" data-uid="${t.uid}" aria-pressed="${t.uid === sel}">${sprImg(d.spr, 'trick', 24)}<b>${pickName(d.name)}</b></button>`;
  }).join('');
  let prev = 'Pick a trick: it does all its moves for one twist.', can = false, after = '', off = '', how = '';
  const picked = RUN.tricks.find(t => t.uid === sel);
  if (picked) { const d = TRICK[picked.id]; how = `<p class="tb-how">${esc(`${HOLDS[d.hold].name}: ${d.moves}`)}</p>`; }
  if (sel != null) {
    const why = trickBlocked(RUN, sel);
    if (why) prev = why;
    else {
      can = true;
      const ev = trickPreview(RUN, sel);
      prev = `After it: ${evWords(ev)} · now ${evWords(previewFace(RUN))}${trickFree(RUN) ? ' · free' : ''}`;
      if (ev && ev.face) after = afterFace(ev.face);
      else if (ev) off = `<span class="tb-off">Face preview off at ${esc(TIERS[RUN.tier || 0].name)}</span>`;
    }
  }
  pb.innerHTML = `<div class="trick-bar panel"><div class="tb-top"><div class="tb-list${RUN.tricks.length > 1 ? ' many' : ''}" style="--k:${RUN.tricks.length}" role="group" aria-label="Your finger tricks">${list}</div><button type="button" class="btn b-grey sm tb-x" data-act="trickcancel" aria-label="Close">×</button></div>
    <div class="tb-row">${after}<div class="tb-info">${how}<p class="tb-prev" aria-live="polite">${esc(prev)}${off}</p></div><button type="button" class="btn b-green sm" data-act="trickdo" ${can ? '' : 'disabled'}>Do it</button></div></div>`;
  fitSoon(true);
}
// Do the trick: the rules move the stickers at once, then the screen plays the moves one by one.
async function trickNow() {
  const uid = UI.trick && UI.trick.sel;
  if (uid == null || UI.busy || !RUN || RUN.phase !== 'round') return;
  const rd = RUN.round;
  const orient = rd.orient.slice();
  const res = doTrick(RUN, uid);
  if (!res.ok) { toast(esc(res.why)); sfx('nope'); return; }
  UI.busy = true; UI.skip = false;
  closeTricks();
  if (!META.tips.includes('tricks')) META.tips.push('tricks');
  sfx('trick');
  updateHud();
  const st = $('#stage');
  if (st && !UI.skip) { const b = st.getBoundingClientRect(); fxFloat(b.left + b.width / 2, b.top + 18, TRICK[res.id].name, 'p'); }
  let cube = res.before;
  try {
    for (const m of res.moves) {
      if (!$('#game') || !RUN || RUN.round !== rd) break;
      cube = applyTrick(cube, orient, [m]);
      UI.frozen = Object.assign({}, HOST.live(), { cube, pop: null, hl: new Set() });
      const dur = UI.skip ? 0 : (SET.fast ? 90 : 150) * (m.twice ? 1.6 : 1);
      if (UI.view && dur) { UI.view.animate('twist', m.axis, m.layer, 0, -m.dir * QUARTER * (m.twice ? 2 : 1), { dur, springy: false }); sfx('twist'); }
      await wait(dur);
    }
  } finally { UI.frozen = null; UI.busy = false; }
  if (!$('#game') || !RUN || RUN.round !== rd) return;
  if (UI.view) UI.view.anim = null;
  afterChange();
  if (res.wind) toast(`${esc(CHARM.secondwind.name)}: +4 twists.`);
  if (res.popped) popped();
}

/* ---------- a cubie popping out ---------- */
function popped() {
  UI.popNew = true;
  setTimeout(() => { UI.popNew = false; }, 450);
  if (UI.trick) closeTricks();
  sfx('pop');
  const c = $('#cube');
  if (c) { const b = c.getBoundingClientRect(); fxBurst(b.left + b.width / 2, b.top + b.height / 2, ['#FFFFFF', '#FFD400', '#FF6A13'], 14, 90); }
  fxShake($('#stage'), 0.6);
  popBar();
  updateHud();
  updatePreview();
  if (flagsOf(RUN).has('popper')) toast(`${esc(CHARM.popper.name)}: +$2`);
  coachLater('pop', '#g-pick', 'Pop!', 'Cubes do that. Turn the cubie in your fingers to move its stickers round, then put it back. You get a twist back too.');
}
function popBar() {
  const pb = $('#g-pick');
  const p = RUN.round && RUN.round.pop;
  if (!pb || !p) return;
  const g = $('#game');
  if (g) g.classList.add('picking');
  pb.innerHTML = `<div class="pick-bar panel pop-bar"><div class="pb-top">${sprImg('boom', 'gold', 30)}<p><b>Pop!</b> ${p.slots.length === 3 ? 'A corner' : 'An edge'} popped out. Turn it if you like, then put it back: +1 twist.</p></div>
    <div class="pb-btns"><button type="button" class="btn b-grey sm" data-act="popturn">Turn it</button><button type="button" class="btn b-green sm" data-act="popplace">Put it back</button></div></div>`;
  fitSoon(true);
}
function popTurnNow() {
  if (UI.busy || !RUN || !popTurn(RUN)) return;
  sfx('tap');
  if (UI.view) UI.view.popSpin(RUN.round.pop.slots.length);
  saveSoon();
}
function popPlaceNow() {
  if (UI.busy || !RUN || !popPlace(RUN)) return;
  sfx('snap');
  const pb = $('#g-pick');
  if (pb) pb.innerHTML = '';
  const g = $('#game');
  if (g) g.classList.remove('picking');
  afterChange();
  fitSoon(true);
  toast('Back in: +1 twist.');
}

/* ---------- cashing out ---------- */
function scrCash() {
  const c = RUN.cash, rd = RUN.round;
  const crit = rd.critic ? CRITIC[rd.critic] : null;
  const gone = (c.gone || []).map(id => `<p class="muted center small">${esc(CHARM[id].name)} has worn off and is gone.</p>`).join('')
    + (c.rollover ? `<p class="muted center small">${esc(CHARM.rollover.name)}: ${plural(c.rollover, 'twist')} carry into your next round.</p>` : '');
  return `${topBar(exLabel(RUN.ex), crit ? 'Boss beaten' : `${STAGES[rd.stage].name} cleared`)}
    <div class="result"><div class="stamp good">${crit ? 'Boss beaten!' : 'Cleared!'}</div><p>You scored <b class="num">${fmt(rd.score)}</b> of ${fmt(rd.target)}${crit ? ` against ${esc(crit.name)}` : ''}.</p></div>
    <div class="panel cash" style="--p:1">${c.lines.map((l, i) => `<div class="cash-line" style="--i:${i}"><span>${esc(l.label)}</span><span class="v num">+$${l.v}</span></div>`).join('')}
      <div class="cash-total"><span class="big">Total</span><span class="big num" id="cash-total">$${c.total}</span></div></div>${gone}
    <div class="spacer"></div>
    <div class="bottom-bar"><button type="button" class="btn b-green big wide" data-act="collect">Collect $${c.total}</button></div>`;
}
function mountCash() {
  if (!FX.on()) return;
  RUN.cash.lines.forEach((l, i) => setTimeout(() => sfx('coin'), 260 + i * 180));
}

/* ---------- the shop ---------- */
function scrShop() {
  const S = RUN.shop;
  const next = RUN.stage < 2 ? roundInfo(RUN, RUN.stage + 1) : null;
  const nextLabel = next ? (next.critic ? `Boss · ${CRITIC[next.critic].name}` : next.name) : exLabel(RUN.ex + 1);
  const cost = rerollCost(RUN);
  const items = S.items.map((it, i) => (it.sold ? '<span class="slot lg" aria-hidden="true"></span>'
    : cardHtml(cardLook(it.type, it.id), { size: 'lg', act: 'pick', data: { zone: 'item', i }, price: it.price, poor: RUN.coins < it.price, i, lift: isPick('item', i) }))).join('');
  const u = RUN.upgradeOffer;
  const up = u ? cardHtml(cardLook('upgrade', u), { size: 'lg', act: 'pick', data: { zone: 'upgrade', i: 0 }, price: UPGRADE_COST, poor: RUN.coins < UPGRADE_COST, i: 3, lift: isPick('upgrade', 0) })
    : '<span class="slot lg" role="img" aria-label="This stage’s upgrade is bought"></span>';
  const packs = S.packs.map((p, i) => (p.sold ? '<span class="slot lg" aria-hidden="true"></span>'
    : cardHtml(cardLook('pack', p.id), { size: 'lg', act: 'pick', data: { zone: 'pack', i }, price: p.price, poor: RUN.coins < p.price, i: 4 + i, lift: isPick('pack', i) }))).join('');
  return `${topBar('Shop', `Next: ${nextLabel}${next ? ` · ${fmt(next.target)}` : ''}`)}
    ${trayHtml()}
    <section class="panel shop" aria-label="For sale" style="--p:1">
      <h2 class="big shop-title">Shop</h2>
      <div class="shop-row"><div class="shop-btns">
        <button type="button" class="btn b-red" data-act="leave">Next<br>${RUN.stage < 2 ? 'round' : 'stage'}</button>
        <button type="button" class="btn b-green" data-act="reroll" ${RUN.coins < cost ? 'aria-disabled="true"' : ''}>Reroll<br>${cost ? '$' + cost : 'free'}</button>
      </div><div class="items${S.items.length > 2 ? ' many' : ''}${S.items.length > 3 ? ' many4' : ''}">${items}</div></div>
      <div class="panel in detail" id="detail" aria-live="polite">${detailHtml()}</div>
    </section>
    <section class="panel in low" aria-label="Upgrade and packs" style="--p:2">
      <div class="low-row">${up}${packs}</div>
      <div class="low-labels"><span>Upgrade</span>${S.packs.map(p => `<span>${esc(PACK[p.id].name)}</span>`).join('')}</div>
    </section>
    <p class="hint">Tap a card to lift it · Buy to take it</p>`;
}
// The counter under the shop: what you've lifted, and what you can do with it.
function detailHtml() {
  const p = UI.pick;
  const hint = '<p class="d-hint">Tap a card to see what it does.</p>';
  if (!p || !RUN || RUN.phase !== 'shop') return hint;
  let look, btns = '', note = '';
  if (p.zone === 'item') {
    const it = RUN.shop.items[p.i];
    if (!it || it.sold) return hint;
    look = cardLook(it.type, it.id);
    const full = !roomFor(RUN, it.type);
    if (full) note = it.type === 'trick' ? 'Your finger trick slots are full. Tap the trick card to sell one.' : `Your ${it.type} slots are full. Sell one first.`;
    else if (RUN.coins < it.price) note = `You need $${it.price}.`;
    else if (it.gift) note = 'Free, for skipping a round.';
    btns = `<button type="button" class="btn b-green" data-act="buy"${full || RUN.coins < it.price ? ' aria-disabled="true"' : ''}>${it.price ? `Buy<small>$${it.price}</small>` : 'Take<small>Free</small>'}</button>`;
  } else if (p.zone === 'upgrade') {
    if (!RUN.upgradeOffer) return hint;
    look = cardLook('upgrade', RUN.upgradeOffer);
    if (RUN.coins < UPGRADE_COST) note = `You need $${UPGRADE_COST}.`;
    btns = `<button type="button" class="btn b-green" data-act="buy"${RUN.coins < UPGRADE_COST ? ' aria-disabled="true"' : ''}>Buy<small>$${UPGRADE_COST}</small></button>`;
  } else if (p.zone === 'pack') {
    const pk = RUN.shop.packs[p.i];
    if (!pk || pk.sold) return hint;
    look = cardLook('pack', pk.id);
    const need = PACK_NEEDS[pk.id], full = !!need && !roomFor(RUN, need);
    if (full) note = need === 'trick' ? 'Your finger trick slots are full. Tap the trick card to sell one.' : `Your ${need} slots are full. ${need === 'tool' ? 'Use or sell' : 'Sell'} one first.`;
    else if (RUN.coins < pk.price) note = `You need $${pk.price}.`;
    else if (pk.gift) note = 'Free, for skipping a round.';
    btns = `<button type="button" class="btn b-green" data-act="buy"${full || RUN.coins < pk.price ? ' aria-disabled="true"' : ''}>Open<small>${pk.price ? '$' + pk.price : 'Free'}</small></button>`;
  } else if (p.zone === 'charm') {
    const i = RUN.charms.findIndex(c => c.uid === p.uid);
    if (i < 0) return hint;
    const inst = RUN.charms[i], d = CHARM[inst.id];
    look = cardLook('charm', inst.id);
    const v = d.val ? d.val(inst) : '';
    const copy = d.copy ? (() => { const r = resolveCharms(RUN.charms)[i]; return r.def ? `Copying ${CHARM[r.st.id].name}.` : 'Nothing to copy right now.'; })() : '';
    note = [v ? `Now ${v}.` : '', copy, `Charm ${i + 1} of ${RUN.charms.length}: they work left to right.`].filter(Boolean).join(' ');
    btns = `<span class="mv-btns"><button type="button" class="btn b-grey sm" data-act="mvl" aria-label="Move left" ${i === 0 ? 'disabled' : ''}>${icon('left')}</button><button type="button" class="btn b-grey sm" data-act="mvr" aria-label="Move right" ${i === RUN.charms.length - 1 ? 'disabled' : ''}>${icon('right')}</button></span>
      <button type="button" class="btn b-orange" data-act="sell">Sell<small>$${sellValue(RUN, inst)}</small></button>`;
  } else if (p.zone === 'tool') {
    const inst = RUN.tools.find(t => t.uid === p.uid);
    if (!inst) return hint;
    const t = TOOL[inst.id];
    look = cardLook('tool', inst.id);
    if (t.pick > 0) note = 'Use it during a round, on stickers on the front face.';
    btns = `${t.pick === 0 ? '<button type="button" class="btn b-green" data-act="usetool">Use</button>' : ''}<button type="button" class="btn b-orange" data-act="sell">Sell<small>$1</small></button>`;
  }
  if (!look) return hint;
  return `<div class="d-main"><b class="big">${esc(look.name)}</b><p>${esc(look.text)}</p>${note ? `<p class="d-note">${esc(note)}</p>` : ''}<span class="rar" style="background:${look.badge}">${esc(look.kind)}</span></div><div class="d-act">${btns}</div>`;
}
function pickEl(p) {
  if (!p) return null;
  if (p.zone === 'charm' || p.zone === 'tool') return $(`#tray .card[data-uid="${p.uid}"]`);
  return $(`.card[data-zone="${p.zone}"][data-i="${p.i}"]`);
}
function setPick(p) {
  const same = UI.pick && p && UI.pick.zone === p.zone && UI.pick.i === p.i && UI.pick.uid === p.uid;
  UI.pick = same ? null : p;
  $$('.card.lift').forEach(el => el.classList.remove('lift'));
  const el = pickEl(UI.pick);
  if (el) { el.classList.add('lift'); sfx('lift'); } else sfx('tap');
  const d = $('#detail');
  if (d) {
    d.innerHTML = detailHtml();
    fitScreen(true);
    const r = d.getBoundingClientRect();
    if (UI.pick && (r.bottom > window.innerHeight || r.top < 0)) d.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
}
// After buying, the card flies from the shop to where it lands in your tray.
function flyTo(html, from, sel) {
  const to = sel && $(sel);
  if (!to) return;
  to.style.visibility = 'hidden';
  fxFly(html, from, to.getBoundingClientRect(), () => { to.style.visibility = ''; fxPulse(to); });
}
function shopBuy() {
  const p = UI.pick;
  if (!p) return;
  const el = pickEl(p);
  const from = el && el.getBoundingClientRect(), html = el ? el.outerHTML.replace(/ lift/g, '') : '';
  if (p.zone === 'item') {
    const r = buyItem(RUN, p.i);
    if (!r.ok) { toast(esc(r.why || 'Can’t buy that.')); sfx('nope'); return; }
    sfx('buy');
    UI.pick = null;
    render();
    if (r.it.type === 'charm') flyTo(html, from, `#tray .card[data-uid="${RUN.charms[RUN.charms.length - 1].uid}"]`);
    else if (r.it.type === 'tool') flyTo(html, from, `#tray .card[data-uid="${RUN.tools[RUN.tools.length - 1].uid}"]`);
    else if (r.it.type === 'trick') { flyTo(html, from, '#tray .card.deck'); coachLater('trickdeck', '#tray .card.deck', 'Finger tricks', 'Your tricks live here. In a round, tap this card to do one: all its moves for just one twist.'); }
    else { const pid = STUDY[r.it.id].pid; toast(esc(`${STUDY[r.it.id].name}: ${PAT[pid].name} is now level ${lvl(pid)}.`)); if (from) fxBurst(from.left + from.width / 2, from.top + from.height / 2, ['#2EB35A', '#FFD400', '#FFFFFF']); }
  } else if (p.zone === 'upgrade') {
    const r = buyUpgrade(RUN);
    if (!r.ok) { toast(esc(r.why || '')); sfx('nope'); return; }
    sfx('buy');
    UI.pick = null;
    render();
    toast(esc(`${UPGRADE[r.id].name}: ${UPGRADE[r.id].text}`));
    if (from) fxBurst(from.left + from.width / 2, from.top + from.height / 2, ['#FFC93D', '#FFF0B8', '#B07A00'], 14);
  } else if (p.zone === 'pack') {
    const r = buyPack(RUN, p.i);
    if (!r.ok) { if (r.why) toast(esc(r.why)); sfx('nope'); return; }
    sfx('open');
    noteRun(RUN);
    UI.pick = null; UI.packPick = null; UI.packFresh = true;
    render();
  }
}
function shopSell() {
  const p = UI.pick;
  if (!p) return;
  const el = pickEl(p);
  const r = p.zone === 'charm' ? sellCharm(RUN, p.uid) : sellTool(RUN, p.uid);
  if (!r.ok) { sfx('nope'); return; }
  if (el) { const b = el.getBoundingClientRect(); fxFloat(b.left + b.width / 2, b.top, `+$${r.v}`, 'cash'); fxBurst(b.left + b.width / 2, b.top + b.height / 2, ['#FFC93D', '#8C99A6', '#FFFFFF']); }
  sfx('sell');
  UI.pick = null;
  render();
}

/* ---------- packs ---------- */
const optLook = o => (o.type === 'sticker' ? cardLook('sticker', null, o) : cardLook(o.type, o.id));
function packDetail() {
  const o = RUN.pack && UI.packPick != null ? RUN.pack.options[UI.packPick] : null;
  if (!o) return '<p class="d-hint">Tap a card to see what it does.</p>';
  const look = optLook(o);
  return `<div class="d-main"><b class="big">${esc(look.name)}</b><p>${esc(look.text)}</p><span class="rar" style="background:${look.badge}">${esc(look.kind)}</span></div><div class="d-act"><button type="button" class="btn b-green" data-act="packtake">Take</button></div>`;
}
function mountPack() {
  const old = $('.pack-view');
  if (old) old.remove();
  if (!RUN.pack) return;
  const p = RUN.pack, d = PACK[p.id];
  const fresh = UI.packFresh && FX.on();
  UI.packFresh = false;
  // A freshly opened pack deals its cards face down, then turns them over one by one.
  const back = fresh ? '<span class="cback" aria-hidden="true"></span>' : '';
  const opts = p.options.map((o, i) => cardHtml(optLook(o), { size: 'lg', act: 'packpick', data: { i }, i, lift: UI.packPick === i, extra: back })).join('');
  const el = document.createElement('div');
  el.className = `pack-view back-${SET.back}` + (fresh ? ' opening' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', d.name);
  el.innerHTML = `<div class="pv-inner"><div class="pv-head"><h2 class="big">${esc(d.name)}</h2><p>Choose 1${p.id === 'sticker' ? ' to add to your collection for good' : ''}.</p></div>
    ${fresh ? `<div class="pv-pack">${cardHtml(cardLook('pack', p.id), { size: 'lg', act: 'noop' })}</div>` : ''}
    <div class="pv-cards">${opts}</div>
    <div class="panel in detail" id="pdetail" aria-live="polite">${packDetail()}</div>
    <div class="spacer"></div>
    <button type="button" class="btn b-grey wide" data-act="packskip">Skip</button></div>`;
  $('#app').appendChild(el);
  if (fresh) {
    setTimeout(() => {
      const pk = $('.pv-pack', el);
      if (pk) { const r = pk.getBoundingClientRect(); fxBurst(r.left + r.width / 2, r.top + r.height / 2, COLOURS.map(c => c.hex), 18, 110); pk.remove(); }
      el.classList.remove('opening');
      el.classList.add('dealt');
      sfx('deal');
      p.options.forEach((o, i) => setTimeout(() => { if (el.isConnected) sfx('lift'); }, 700 + i * 230 + 200));
    }, 650);
  }
}
function setPackPick(i) {
  UI.packPick = UI.packPick === i ? null : i;
  $$('.pv-cards .card').forEach((c, k) => c.classList.toggle('lift', k === UI.packPick));
  $('#pdetail').innerHTML = packDetail();
  fitScreen(true);
  sfx(UI.packPick == null ? 'tap' : 'lift');
}
function packTake() {
  const i = UI.packPick;
  if (i == null) return;
  const el = $(`.pv-cards .card[data-i="${i}"]`);
  const from = el && el.getBoundingClientRect(), html = el ? el.outerHTML.replace(/ lift/g, '') : '';
  const r = pickFromPack(RUN, i);
  if (!r.ok) { toast(esc(r.why)); sfx('nope'); return; }
  sfx('buy');
  UI.packPick = null;
  render();
  if (r.o.type === 'charm') flyTo(html, from, `#tray .card[data-uid="${RUN.charms[RUN.charms.length - 1].uid}"]`);
  else if (r.o.type === 'tool') flyTo(html, from, `#tray .card[data-uid="${RUN.tools[RUN.tools.length - 1].uid}"]`);
  else if (r.o.type === 'trick') flyTo(html, from, '#tray .card.deck');
  else if (r.o.type === 'study') { const pid = STUDY[r.o.id].pid; toast(esc(`${STUDY[r.o.id].name}: ${PAT[pid].name} is now level ${lvl(pid)}.`)); }
  else toast('Added to your collection.');
}

/* ---------- the end of a run ---------- */
function runStats() {
  const s = RUN.stats;
  return `<div class="panel stats" style="--p:2"><div class="counts">${cnt('Reached', exShort(RUN.ex).replace(` of ${EXHIBITIONS}`, ''))}${cnt('Best play', fmt(s.bestPlay))}</div>
    <div class="counts">${cnt('Rounds won', String(s.roundsWon))}${cnt('Points', fmt(s.points || 0))}</div>
    <p class="muted small center">${RUN.daily ? 'Daily Scramble · ' : ''}${RUN.blitz ? 'Blitz · ' : ''}${RUN.tier ? `${esc(TIERS[RUN.tier].name)} · ` : ''}${s.bestPid ? `Best pattern: ${esc(PAT[s.bestPid].name)} · ` : ''}Seed ${esc(RUN.seed)} · ${esc(CUBE[RUN.cubeType].name)} cube</p></div>`;
}
function scrOver() {
  if (!RUN.counted) { const fresh = noteRun(RUN) || []; finishRun(RUN, false); RUN.fresh = fresh; saveAll(); }
  const rd = RUN.round;
  const crit = rd && rd.critic ? CRITIC[rd.critic] : null;
  return `${topBar(exLabel(RUN.ex), 'Run over')}
    <div class="result"><div class="stamp bad" aria-hidden="true">DNF</div><h2 class="big">${rd && rd.timedOut ? 'Out of time' : RUN.endless ? 'The rescrambles are over' : 'Did not finish'}</h2><p>${rd ? `You scored <b class="num">${fmt(rd.score)}</b> of ${fmt(rd.target)}${crit ? ` against ${esc(crit.name)}` : ''}.` : ''}</p></div>
    ${runStats()}${unlockNote()}
    <div class="spacer"></div>
    <div class="bottom-bar stack"><button type="button" class="btn b-orange big wide" data-act="new">New run</button><button type="button" class="btn b-grey wide" data-act="endrun">Title screen</button></div>`;
}
function scrWon() {
  if (!RUN.winCounted) { RUN.fresh = noteRun(RUN) || []; META.wins++; RUN.winCounted = true; noteWin(RUN); saveAll(); }
  return `${topBar(exLabel(RUN.ex), 'Solved')}
    <div class="result"><div class="stamp good">Solved!</div><h2 class="big">You solved the cube!</h2><p>All eight stages, and ${esc(FINAL_CRITIC.name)} too.</p></div>
    ${runStats()}${unlockNote()}
    <div class="spacer"></div>
    <div class="bottom-bar stack"><button type="button" class="btn b-green big wide" data-act="keepgoing">Keep going: endless rescrambles</button><button type="button" class="btn b-grey wide" data-act="finish">Finish the run</button></div>`;
}
const unlockNote = () => ((RUN.fresh || []).length ? `<div class="panel unlock" style="--p:3">${RUN.fresh.map(id => `<span class="co-art">${ART.cube(id, 9)}</span>`).join('')}<p><b class="big">New cube unlocked</b>${RUN.fresh.map(id => esc(CUBE[id].name)).join(', ')}</p></div>` : '');

/* ---------- the collection book ---------- */
function scrBook() {
  const tabs = [['charms', 'Charms'], ['patterns', 'Patterns'], ['stickers', 'Stickers'], ['tricks', 'Tricks'], ['critics', 'Bosses'], ['medals', 'Medals'], ['style', 'Style'], ['stats', 'Stats']];
  const t = UI.bookTab;
  let body = '';
  if (t === 'charms') {
    const seenN = CHARMS.filter(c => META.seen.includes(c.id)).length;
    body = `<p class="muted small">${seenN} of ${CHARMS.length} found. Charms join the book when you see them in a shop or pack.</p>
      <div class="book-grid">${CHARMS.map((c, i) => (META.seen.includes(c.id) ? cardHtml(cardLook('charm', c.id), { size: 'md', act: 'bookcharm', data: { id: c.id }, i: i % 10 }) : `<span class="card md unseen" style="--i:${i % 10}" role="img" aria-label="Not found yet">?</span>`)).join('')}</div>`;
  } else if (t === 'patterns') {
    const plist = list => `<div class="list">${list.map(p => `<div class="panel row-item">${mini(p.id)}<div class="ri-main"><b class="big">${esc(p.name)}</b><small>${esc(p.text)}</small></div><div class="ri-side num">${p.pts} × ${p.mult}<small>played ${META.patterns[p.id] || 0}</small></div></div>`).join('')}</div>`;
    body = `<div class="label">The 3×3 cubes</div>${plist(PATTERNS)}
      <div class="label">Pretty patterns · the whole cube</div>
      <div class="list">${PRETTY.map(p => { const got = META.seen.includes('p:' + p.id); return `<div class="panel row-item">${prettyMini(p.id)}<div class="ri-main"><b class="big">${esc(p.name)}</b><small>${esc(p.text)}</small></div><div class="ri-side num">×${p.x}<small>${got ? 'found' : 'not yet'}</small></div></div>`; }).join('')}</div>
      <div class="label">The Pocket cube · 2×2</div>${plist(PATTERNS2)}
      <div class="label">The Big cube · 4×4</div>${plist(PATTERNS4)}`;
  } else if (t === 'stickers') {
    const symName = { leaf: 'a leaf', sun: 'a sun', heart: 'a heart', cloud: 'a cloud', wave: 'waves', citrus: 'a slice of orange' };
    body = `<div class="list">${['plain', ...SPECIAL_KINDS].map((k, i) => `<div class="panel row-item">${stickerSVG({ c: i % 6, k }, 40)}<div class="ri-main"><b class="big">${esc(KINDS[k].name)}</b><small>${esc(KINDS[k].text)}</small></div></div>`).join('')}</div>
      <div class="label">Finishes · on top of any sticker</div>
      <div class="list">${FINISH_IDS.map(f => `<div class="panel row-item">${stickerSVG({ c: FIN_COLOUR[f], k: 'plain', f }, 40)}<div class="ri-main"><b class="big">${esc(FINISHES[f].name)}</b><small>${esc(FINISHES[f].text)}</small></div></div>`).join('')}</div>
      <div class="label">Colours</div>
      <div class="list">${COLOURS.map((c, i) => `<div class="panel row-item">${stickerSVG({ c: i, k: 'plain' }, 40)}<div class="ri-main"><b class="big">${esc(c.name)}</b><small>Symbol, if you switch symbols on: ${esc(symName[c.sym] || c.sym)}</small></div></div>`).join('')}</div>`;
  } else if (t === 'tricks') {
    const seenN = TRICKS.filter(k => META.seen.includes('t:' + k.id)).length;
    body = `<p class="muted small">${seenN} of ${TRICKS.length} found. Each does all its moves for one twist.</p>
      <div class="list">${TRICKS.map(k => (META.seen.includes('t:' + k.id) ? `<div class="panel row-item">${sprImg(k.spr, 'trick', 36)}<div class="ri-main"><b class="big">${esc(k.name)}</b><small class="moves">${esc(k.moves)}</small><small>${esc(k.about)}</small></div><div class="ri-side num">$${k.cost}<small>${esc(RARITY[k.rarity])}</small></div></div>`
        : '<div class="panel row-item"><span class="tok md unknown" aria-hidden="true">?</span><div class="ri-main"><b class="big">Not found yet</b><small>Look in the shop and in Trick Packs.</small></div></div>')).join('')}</div>
      <div class="label">Skip tokens</div>
      <div class="list">${BYES.map(b => `<div class="panel row-item">${byeTok(b, 'md')}<div class="ri-main"><b class="big">${esc(b.name)}</b><small>${esc(b.text)}</small></div></div>`).join('')}</div>`;
  } else if (t === 'medals') {
    const got = MEDALS.filter(m => META.medals[m.id]).length;
    const when = id => new Date(META.medals[id]).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    body = `<p class="muted small">${got} of ${MEDALS.length} earned. Some unlock a new look for your cube, mat or cards (see Style).</p>
      <div class="list">${MEDALS.map(m => {
        const has = !!META.medals[m.id], u = medalUnlock(m.id);
        return `<div class="panel row-item${has ? '' : ' locked'}">${medalTok(m, 'md', has)}<div class="ri-main"><b class="big">${esc(m.name)}</b><small>${esc(m.text)}${u ? ` Unlocks ${esc(u)}.` : ''}</small></div><div class="ri-side">${esc(GRADE[m.grade].name)}<small>${has ? esc(when(m.id)) : 'not yet'}</small></div></div>`;
      }).join('')}</div>`;
  } else if (t === 'style') {
    const group = (k, title) => `<div class="label">${title}</div><div class="style-grid">${STYLES[k].map(s => {
      const open = styleOpen(s), on = SET[k] === s.id;
      return `<button type="button" class="panel style-opt${on ? ' on' : ''}${open ? '' : ' locked'}" data-act="style" data-k="${k}" data-id="${s.id}" aria-pressed="${on}" ${open ? '' : 'aria-disabled="true"'}>
        ${stylePreview(k, s)}<b class="big">${esc(s.name)}</b><small>${open ? (on ? 'In use' : 'Tap to use') : esc(s.lock || `Earn ${MEDAL[s.medal].name}`)}</small></button>`;
    }).join('')}</div>`;
    body = `${group('body', 'Cube')}${group('mat', 'Mat')}${group('back', 'Card backs · for packs, dealt face down')}`;
  } else if (t === 'critics') {
    body = `<div class="list">${CRITICS.concat([FINAL_CRITIC]).map(c => {
      const met = META.critics.includes(c.id);
      return `<div class="panel row-item">${met ? tokenHtml(c, 'md') : '<span class="tok md unknown" aria-hidden="true">?</span>'}<div class="ri-main"><b class="big">${esc(met ? c.name : 'Not beaten yet')}</b><small>${esc(met ? c.text : c.id === 'visionary' ? 'Waits at the end of the solve.' : 'Beat this boss to learn its rule.')}</small></div></div>`;
    }).join('')}</div>`;
  } else {
    body = `<div class="panel stats"><div class="counts">${cnt('Runs', String(META.runs))}${cnt('Wins', String(META.wins))}${cnt('Best stage', String(META.bestEx))}</div>
      <div class="counts">${cnt('Best play', fmt(META.bestPlay))}${cnt('Twists ever', fmt(META.twists))}${cnt('Charms found', String(CHARMS.filter(c => META.seen.includes(c.id)).length))}</div>
      <div class="counts">${cnt('Tricks done', fmt(META.tricks || 0))}${cnt('Rounds skipped', fmt(META.byes || 0))}${cnt('Pops', fmt(META.pops || 0))}</div>
      <div class="counts">${cnt('Medals', `${MEDALS.filter(m => META.medals[m.id]).length}/${MEDALS.length}`)}${cnt('Top tier', TIERS[META.tierWins.length ? Math.max(...META.tierWins) : 0].name + (META.tierWins.length ? '' : ' (no wins)'))}${cnt('Daily streak', String(dailyStreak(META.daily.days, dayKey())))}</div>
      ${META.bestPid ? `<p class="muted small center">Best play was a ${esc(PAT[META.bestPid].name)}</p>` : ''}</div>
      ${META.history.length ? `<div class="label">Recent runs</div><div class="list">${META.history.map(h => `<div class="panel row-item"><span class="hist${h.won ? ' won' : ''}" aria-hidden="true">${h.won ? 'WIN' : h.ex}</span><div class="ri-main"><b class="big">${esc(h.won ? 'Solved the cube' : `Reached stage ${h.ex}`)}</b><small>${esc([h.daily ? 'Daily Scramble' : '', h.blitz ? 'Blitz' : '', CUBE[h.cube] ? CUBE[h.cube].name : '', h.tier ? TIERS[h.tier].name : '', `seed ${h.seed}`, `best play ${fmt(h.best)}`].filter(Boolean).join(' · '))}</small></div></div>`).join('')}</div>` : ''}`;
  }
  return `<div class="page-head"><button type="button" class="icon-btn" data-act="home" aria-label="Back">${icon('left')}</button><h1 class="big">Collection</h1></div>
    <div class="tabs" role="tablist">${tabs.map(([id, l]) => `<button type="button" role="tab" aria-selected="${t === id}" data-act="booktab" data-id="${id}">${l}</button>`).join('')}</div>
    <div class="book-body">${body}</div>`;
}
// A little picture of a style: a cube face in that plastic, a patch of that mat, or a card back.
function stylePreview(k, s) {
  if (k === 'body') {
    const cols = [2, 3, 0, 4, 1, 5, 0, 2, 3];
    const gap = s.id === 'stickerless' ? 0.5 : 2.4, size = 12 - gap;
    const cells = cols.map((c, i) => `<rect x="${1 + (i % 3) * 12 + gap / 2}" y="${1 + Math.floor(i / 3) * 12 + gap / 2}" width="${size}" height="${size}" rx="1.4" fill="${COLOURS[c].hex}"/>`).join('');
    return `<svg class="sp-cube" width="44" height="44" viewBox="0 0 38 38" aria-hidden="true"><rect width="38" height="38" rx="4" fill="${s.c}"/>${cells}</svg>`;
  }
  if (k === 'mat') return `<span class="sp-mat mat-${s.id}" style="--c:${s.c}" aria-hidden="true"></span>`;
  return `<span class="sp-back back-${s.id}" aria-hidden="true"><span class="cback"></span></span>`;
}
// A little flat cube for a pretty pattern: its six faces, lit where the pattern is.
function prettyMini(id) {
  const lit = {
    sixspot: () => [[4], [4], [4], [4], [4], [4]],
    wire: () => [[], [3, 4, 5], [3, 4, 5], [3, 4, 5], [3, 4, 5], []],
    plusminus: () => [[1, 3, 4, 5, 7], [], [1, 3, 4, 5, 7], [1, 3, 4, 5, 7], [], []],
    superflip: () => [[0, 2, 4, 6, 8], [], [0, 2, 4, 6, 8], [0, 2, 4, 6, 8], [], []],
    checkered: () => [[0, 2, 4, 6, 8], [], [0, 2, 4, 6, 8], [0, 2, 4, 6, 8], [], []],
    solved: () => [0, 1, 2, 3, 4, 5].map(() => [0, 1, 2, 3, 4, 5, 6, 7, 8]),
  }[id]();
  const pos = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]];
  const cols = ['#F7F7F2', '#FF6A13', '#00A35C', '#C8102E', '#0A5FD6', '#FFD400'];
  let cells = '';
  pos.forEach(([fx, fy], f) => {
    for (let i = 0; i < 9; i++) {
      const on = lit[f].includes(i), two = id === 'checkered' && lit[f].length && !on;
      cells += `<rect x="${fx * 12 + (i % 3) * 4}" y="${fy * 12 + Math.floor(i / 3) * 4}" width="3.4" height="3.4" fill="${on ? cols[f] : two ? '#2B7FFF' : '#2E3640'}"/>`;
    }
  });
  return `<svg class="pmini" width="56" height="42" viewBox="-1 -1 50 38" aria-hidden="true"><rect x="-1" y="-1" width="50" height="38" rx="3" fill="#0B0D10"/>${cells}</svg>`;
}

/* ---------- sheets ---------- */
function charmSheet(uid) {
  const i = RUN.charms.findIndex(c => c.uid === uid);
  if (i < 0) return;
  const inst = RUN.charms[i];
  const d = CHARM[inst.id];
  const v = d.val ? d.val(inst) : '';
  const canSell = !UI.busy && ['shop', 'round', 'intro'].includes(RUN.phase) && !RUN.pack;
  const copyNote = d.copy ? (() => { const r = resolveCharms(RUN.charms)[i]; return r.def ? `Copying ${CHARM[r.st.id].name}.` : 'Nothing to copy right now.'; })() : '';
  openSheet(`${sheetHead(sprImg(d.spr, d.rarity, 48), d.name, `${RARITY[d.rarity]} charm · ${i + 1} of ${RUN.charms.length}`)}
    <p>${esc(d.text)}</p>${v ? `<span class="value">Now ${esc(v)}</span>` : ''}${copyNote ? `<p class="muted">${esc(copyNote)}</p>` : ''}
    <div class="btn-row"><button type="button" class="btn b-grey" data-act="mvl" ${i === 0 ? 'disabled' : ''}>${icon('left')}Left</button><button type="button" class="btn b-grey" data-act="mvr" ${i === RUN.charms.length - 1 ? 'disabled' : ''}>Right${icon('right')}</button></div>
    <div class="btn-row"><button type="button" class="btn b-orange" data-act="sell" ${canSell ? '' : 'disabled'}>Sell for $${sellValue(RUN, inst)}</button></div>`, {
    label: d.name,
    act: {
      mvl: () => { moveCharm(RUN, uid, -1); refreshTray(); charmSheet(uid); },
      mvr: () => { moveCharm(RUN, uid, 1); refreshTray(); charmSheet(uid); },
      sell: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = `Tap again to sell for $${sellValue(RUN, inst)}`; return; }
        const r = sellCharm(RUN, uid);
        if (r.ok) { sfx('sell'); toast(`Sold ${esc(d.name)} for $${r.v}.`); }
        sh.close(); refreshTray();
      },
    },
  });
}
function refreshTray() {
  if (UI.screen !== 'run') return;
  if (RUN.phase === 'round' && $('#game')) { swapTray(); afterChange(); return; }
  render();
}
function toolSheet(uid) {
  const inst = RUN.tools.find(t => t.uid === uid);
  if (!inst) return;
  const t = TOOL[inst.id];
  const inRound = RUN.phase === 'round' && !UI.busy;
  const usable = t.pick > 0 ? inRound : !UI.busy;
  openSheet(`${sheetHead(sprImg(t.spr, 'tool', 48), t.name, 'Tool · used once')}<p>${esc(t.text)}</p>${t.pick > 0 && !inRound ? '<p class="muted">Use it during a round, on stickers on the front face.</p>' : ''}
    <div class="btn-row"><button type="button" class="btn b-green" data-act="use" ${usable ? '' : 'disabled'}>${t.pick > 0 ? 'Pick stickers' : 'Use it'}</button><button type="button" class="btn b-orange" data-act="sell" ${UI.busy ? 'disabled' : ''}>Sell for $1</button></div>`, {
    label: t.name,
    act: {
      use: (a, e, sh) => { sh.close(); if (t.pick > 0) armTool(uid); else useNow(uid, []); },
      sell: (a, e, sh) => { sellTool(RUN, uid); sfx('sell'); sh.close(); if (UI.tool === uid) cancelTool(); refreshTray(); },
    },
  });
}
function stickerSheet(s, where, snobbed) {
  const colour = snobbed ? `${COLOURS[RUN.round.snob[0]].name.toLowerCase()} or ${COLOURS[RUN.round.snob[1]].name.toLowerCase()}` : null;
  const name = stickerName(s, colour);
  openSheet(`${sheetHead(stickerSVG(s, 48), name, esc(where))}<p>${esc(stickerText(s))}</p>${snobbed ? `<p class="muted">${esc(CRITIC.coloursnob.name)}: these two colours look the same this round.</p>` : ''}`, { label: name });
}
function tricksSheet() {
  const canSell = () => !UI.busy && ['shop', 'round', 'intro'].includes(RUN.phase) && !RUN.pack;
  const html = () => `${sheetHead(sprImg('clubs', 'trick', 48), 'Finger tricks', `${RUN.tricks.length} of ${trickSlots(RUN)} · all its moves for one twist`)}
    <div class="list">${RUN.tricks.map(t => {
      const d = TRICK[t.id];
      return `<div class="panel row-item">${sprImg(d.spr, 'trick', 36)}<div class="ri-main"><b class="big">${esc(d.name)}</b><small class="moves">${esc(d.moves)}</small><small>${esc(d.about)}</small></div><button type="button" class="btn b-orange sm" data-act="sell" data-uid="${t.uid}" ${canSell() ? '' : 'disabled'}>Sell $${TRICK_SELL}</button></div>`;
    }).join('') || '<p class="muted">No finger tricks yet. Look for them in the shop and in Trick Packs.</p>'}</div>
    <p class="muted small">${RUN.phase === 'round' ? 'Tap the trick card by your tools to do one.' : 'Do them during a round: tap the trick card by your tools.'} Each trick says how a cuber holds the cube for it: Face down puts your face on the bottom, its top edge nearest you; Face up puts it on top, its bottom edge nearest you. Then R is the right face, U the top, F the front; a ’ turns it the other way, a 2 turns it twice.</p>`;
  openSheet(html(), {
    label: 'Finger tricks',
    act: {
      sell: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = `Sure? +$${TRICK_SELL}`; return; }
        const r = sellTrick(RUN, +a.dataset.uid);
        if (r.ok) { sfx('sell'); toast(`Sold for $${r.v}.`); }
        if (RUN.tricks.length) sh.set(html()); else sh.close();
        refreshTray();
      },
    },
  });
}
function menuSheet() {
  const inRun = UI.screen === 'run' && RUN;
  const pz = inRun && RUN.puzzle;
  openSheet(`${sheetHead('', 'Menu')}
    <div class="menu-list">
      <button type="button" class="btn b-grey wide" data-act="howto">${icon('help')}How to play</button>
      <button type="button" class="btn b-grey wide" data-act="pats">${icon('map')}Patterns and scores</button>
      ${inRun && !pz ? `<button type="button" class="btn b-grey wide" data-act="coll">${icon('book')}Your sticker collection</button>` : ''}
      ${pz ? `<button type="button" class="btn b-grey wide" data-act="restart">${icon('undo')}Start this puzzle again</button><button type="button" class="btn b-grey wide" data-act="list">${icon('puzzle')}All puzzles</button>` : ''}
      <button type="button" class="btn b-grey wide" data-act="settings">${icon('gear')}Settings</button>
      <button type="button" class="btn b-grey wide" data-act="home">Title screen</button>
      ${inRun && !pz && !['over', 'won'].includes(RUN.phase) ? `<button type="button" class="btn b-red wide" data-act="abandon">${icon('flag')}Give up this run</button>` : ''}
    </div>`, {
    label: 'Menu',
    act: {
      howto: () => howtoSheet(), pats: () => patternsSheet(), coll: () => bagSheet(true), settings: () => settingsSheet(),
      home: (a, e, sh) => { sh.close(); cancelTool(); go('home'); },
      restart: (a, e, sh) => { sh.close(); startPuzzle(RUN.puzzle.n); },
      list: (a, e, sh) => { sh.close(); go('puzzles'); },
      abandon: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = 'Tap again to give up the run'; return; }
        sh.close(); finishRun(RUN, false); RUN = null; saveAll(); go('home');
      },
    },
  });
}
function patternsSheet() {
  const N = RUN ? runN(RUN) : 3;
  const pretty = N === 3 ? PRETTY : PRETTY.filter(p => p.id === 'solved');
  openSheet(`${sheetHead('', 'Patterns', `${N === 3 ? 'Points' : N === 2 ? 'Pocket cube · points' : 'Big cube · points'} × mult, at your level`)}<div class="list">${runPatterns().slice().reverse().map(p => {
    const L = lvl(p.id);
    return `<div class="panel row-item">${mini(p.id)}<div class="ri-main"><b class="big">${esc(p.name)}${L > 1 ? ` · level ${L}` : ''}</b><small>${esc(p.text)}</small></div><div class="ri-side num">${p.pts + (L - 1) * p.lp} × ${p.mult + (L - 1) * p.lm}</div></div>`;
  }).join('')}</div><p class="muted small">Each sticker that scores adds 5 points. The best pattern on the front face is the one that plays.</p>
    <div class="label">Pretty patterns · the whole cube, when you play</div>
    <div class="list">${pretty.map(p => `<div class="panel row-item">${prettyMini(p.id)}<div class="ri-main"><b class="big">${esc(p.name)}</b><small>${esc(p.text)}</small></div><div class="ri-side num">×${p.x}</div></div>`).join('')}</div>`, { label: 'Patterns' });
}
function bagSheet(all) {
  const rd = RUN.round;
  const ids = all || !rd ? Object.keys(RUN.coll).map(Number) : rd.bag;
  const list = ids.map(id => RUN.coll[id]).filter(Boolean).sort((a, b) => a.c - b.c || a.k.localeCompare(b.k));
  const counts = COLOURS.map((c, i) => `${c.name} ${list.filter(s => s.c === i && s.k !== 'stone' && s.k !== 'wild').length}`).join(' · ');
  const special = SPECIAL_KINDS.map(k => [k, list.filter(s => s.k === k).length]).filter(x => x[1]).map(([k, n]) => `${KINDS[k].name} ${n}`).join(' · ');
  const fins = FINISH_IDS.map(f => [f, list.filter(s => s.f === f).length]).filter(x => x[1]).map(([f, n]) => `${FINISHES[f].name} ${n}`).join(' · ');
  openSheet(`${sheetHead('', all ? 'Your collection' : 'Your bag', all ? `${list.length} stickers` : `${list.length} waiting to drop in when stickers peel off`)}
    <p class="muted small">${esc(counts)}${special ? `<br>${esc(special)}` : ''}${fins ? `<br>${esc(fins)}` : ''}</p>
    <div class="bag">${list.map(s => stickerSVG(s, 34)).join('')}</div>`, { label: all ? 'Your collection' : 'Your bag' });
}
function mapSheet() {
  const st = HOST.state();
  if (!st) return;
  const rd = RUN && RUN.round, scr = rd && !RUN.puzzle && rd.scramble && rd.scramble.length ? scrambleText(rd.scramble, rd.N || 3) : '';
  openSheet(`${sheetHead('', 'The whole cube', 'Laid flat, as you’re holding it')}<canvas class="net-big" id="netbig" width="380" height="285"></canvas>
    <p class="muted small">The front face is outlined. Drag a row to twist it; drag beside the cube to turn it.</p>
    ${scr ? `<div class="scramble"><div class="label">This round’s scramble</div><p class="scr-moves">${esc(scr)}</p><p class="muted small">A real scramble, from a solved cube held white on top, green in front${(rd.N || 3) === 4 ? ' (2R is the layer next to R)' : ''}. So you can solve it: a Solved cube is the best pretty pattern, ×${PRETTY_BY.solved.x}.</p></div>` : ''}`, { label: 'The whole cube' });
  const c = $('#netbig');
  const w = Math.min(380, c.getBoundingClientRect().width || 380);
  drawNet(c, st, w, w * 0.75, { symbols: true, labels: true });
}
function howtoSheet() {
  openSheet(`${sheetHead('', 'How to play')}<div class="howto">
    <p>Cubist is a roguelike played on a twisting cube. A run has eight stages, named after the steps of a beginner’s solve, from White Cross to Final Solve. Each stage has Round 1, Round 2 and a Boss.</p>
    <h3 class="big">Twist</h3><p>Drag a row or column to twist it: it follows your finger and snaps into place. A round starts with ${BASE.twists} twists, and every play after that brings ${BASE.refill} more (the Pocket and Triad cubes have their own numbers). Twists you don’t use carry over to your next play, and undo is free until you play. Drag beside the cube, or tap the arrows, to turn the whole cube. Turning is always free.</p>
    <h3 class="big">A real cube</h3><p>Every round starts as a real scramble: each colour’s stickers start on their own face, white on top and green in front, and then the cube is scrambled. So you could solve it, and a Solved cube is the best pretty pattern of all. The map shows the round’s scramble. When stickers peel off, new ones from your bag drop in where they were.</p>
    <h3 class="big">The title cube</h3><p>The cube on the title screen is a real one too: twist it and solve it. Your first is only a few twists from solved. Scramble gives it a proper 25-twist scramble, and the clock starts when you first twist; your best time is kept. It stays as you left it, so you can come back to a solve.</p>
    <h3 class="big">Play the front face</h3><p>The face pointing at you is your hand. Its best pattern scores: points × mult. Then those stickers peel off and new ones drop in from your bag. You get 4 plays to reach the round’s target.</p>
    <ul>${PATTERNS.slice().reverse().map(p => `<li><b>${esc(p.name)}</b> (${p.pts} × ${p.mult}): ${esc(p.text)}</li>`).join('')}</ul>
    <h3 class="big">Pocket and Big cubes</h3><p>Beat stage 2 to open the Pocket cube (2×2) and reach stage 5 for the Big cube (4×4). Each has patterns of its own: open Patterns and scores during a run to see them. Charms and bosses that need a middle layer or a centre don’t turn up on the Pocket cube.</p>
    <h3 class="big">Stickers</h3><p>Plain stickers score 5 points. Special stickers do more:</p>
    <ul>${SPECIAL_KINDS.map(k => `<li><b>${esc(KINDS[k].name)}</b>: ${esc(KINDS[k].text)}</li>`).join('')}</ul>
    <p>A sticker can also have a finish, on top of its kind. Find them in sticker packs, or put them on with tools:</p>
    <ul>${FINISH_IDS.map(f => `<li><b>${esc(FINISHES[f].name)}</b>: ${esc(FINISHES[f].text)}</li>`).join('')}</ul>
    <h3 class="big">Finger tricks</h3><p>A finger trick is a few moves you know by heart, like R U R’ U’. Buy them in the shop or find them in Trick Packs, and keep them all run (you have room for ${BASE.trickSlots}). In a round, tap the trick card by your tools, pick a trick and see what the front face would play after it, then Do it: all its moves happen for just one twist. Beside the score, After shows the face the trick leaves (not from Continental up). Tricks are done the way cubers do them, so each says how it’s held: Face down puts your face on the bottom with its top edge nearest you, where the triggers work one corner of it; Face up puts it on top with its bottom edge nearest you, where the last-layer tricks move its pieces round. Then R is the right face, L the left, U the top, D the bottom, F the front, B the back; a ’ turns it the other way and a 2 turns it twice.</p>
    <h3 class="big">Pretty patterns</h3><p>When you play, the whole cube counts too. Make one of these and the play is multiplied (if you make more than one, the best one counts):</p>
    <ul>${PRETTY.map(p => `<li><b>${esc(p.name)}</b> (×${p.x}): ${esc(p.text)}</li>`).join('')}</ul>
    <h3 class="big">Pop!</h3><p>Now and then a twist pops a cubie out, like a real cube. Turn it in your fingers if you like (the only way to turn a corner or flip an edge on its own), then put it back, and you get a twist back. It happens once a round at most.</p>
    <h3 class="big">The shop</h3><p>Win a round to earn money: a reward, $1 for each spare play, and $1 interest for every $5 you’ve saved (up to $5). Tap a card to lift it and read it, then buy it. Charms change the rules (they work left to right), tools change stickers on the front face, Algorithms level up a pattern, finger tricks stay with you, packs let you choose one of a few, and each stage has one upgrade that lasts all run.</p>
    <h3 class="big">Skipping a round</h3><p>Round 1 and Round 2 of every stage can be skipped. You miss the round’s reward and the shop after it, but you get its token: a free pack, money, free rerolls, a level up and more. The token shows on the round before you choose.</p>
    <h3 class="big">Bosses and events</h3><p>The third round of every stage is a boss with a rule of its own. ${esc(FINAL_CRITIC.name)} waits at the end. Solve the cube and you can keep going in endless rescrambles. From stage 2, some stages start with something on offer, like a lube sale or a cube meetup: take it or leave it.</p>
    <h3 class="big">The Daily Scramble</h3><p>One run a day, on a cube picked by the date: the same cubes, shops and bosses all day, and a new one at midnight (Sydney time). Your best run of the day is kept, and playing day after day builds a streak.</p>
    <h3 class="big">Competition tiers</h3><p>Win a run to open the next tier, from Club to Worlds. Each is harder than the last:</p>
    <ul>${TIERS.map(t => `<li><b>${esc(t.name)}</b>: ${esc(t.text)}</li>`).join('')}</ul>
    <h3 class="big">Medals and styles</h3><p>There are ${MEDALS.length} medals to earn, bronze, silver and gold. Some unlock a new look: a white, stickerless, carbon, gold or holly cube, a new mat, or new backs for pack cards. Pick them in Collection, under Style.</p>
    <h3 class="big">Puzzles</h3><p>${PUZZLE_COUNT} puzzles, from the title screen. Each cube is a few twists away from a pattern: make it on the front face, then tap Check. Do it in par (the fewest twists) for 3 stars. Solve one to open the next. Your run waits while you play.</p>
    <h3 class="big">Blitz</h3><p>Pick Blitz on the New run screen to play every round against the clock: ${blitzTime(0)} seconds a round, ${blitzTime(2)} for a boss. The clock stops while a play scores. Run out of time and the run is over; win with seconds to spare and you get $1 for every 10.</p>
  </div>`, { label: 'How to play' });
}
function settingsSheet() {
  const sw = (id, label, sub, on) => `<label class="setting"><span class="st-main">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="switch"><input type="checkbox" name="${id}" ${on ? 'checked' : ''}><span></span></span></label>`;
  const seg = (id, label, opts) => `<div class="setting"><span class="st-main">${label}</span><span class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" data-act="seg" data-id="${id}" data-v="${v}" aria-pressed="${SET[id] === v}">${l}</button>`).join('')}</span></div>`;
  const html = () => `${sheetHead('', 'Settings')}
    ${sw('sound', 'Sound', 'Arcade blips and chimes. Follows your silent switch.', SET.sound)}
    ${sw('fast', 'Quick scoring', 'Shorter scoring animations', SET.fast)}
    ${sw('map', 'Cube map', 'A small flat map of every face, beside the cube', SET.map)}
    ${sw('symbols', 'Colour symbols', 'A small symbol on every sticker, so colour is never the only clue', SET.symbols)}
    ${sw('retro', 'Retro screen', 'Scanlines and darker corners, like an old arcade screen', SET.retro)}
    ${sw('pixelText', 'Pixel text', 'Turn off for an easier-to-read font in longer text', SET.pixelText)}
    ${fullOK() ? sw('fullscreen', 'Full screen', 'Hide the phone’s status and navigation bars, and the browser’s, while you play. Back leaves full screen.', SET.fullscreen) : ''}
    ${seg('motion', 'Motion', [['auto', 'Auto'], ['reduced', 'Less']])}
    <div class="btn-row"><button type="button" class="btn b-grey" data-act="reset">Reset progress</button></div>
    <div class="about"><p>Cubist ${APP_VERSION}. Everything is saved on this phone only. Works offline.</p>
    <p>Icons: game-icons.net, by Lorc, Delapouite, Skoll, Caro Asercion, DarkZaitzev, Sbed, Priorblue and Carl Olsen (CC BY 3.0), redrawn as pixel art. Fonts: Jersey 10 and DotGothic16 (SIL Open Font License).</p></div>`;
  openSheet(html(), {
    label: 'Settings',
    change: (e, sh) => {
      const el = e.target;
      if (!['sound', 'fast', 'map', 'symbols', 'retro', 'pixelText', 'fullscreen'].includes(el.name)) return;
      SET[el.name] = el.checked;
      saveAll();
      if (el.name === 'fullscreen') goFull(el.checked);
      applyTheme();
      if (el.name === 'map' && UI.screen === 'run' && RUN && RUN.phase === 'round') render();
      if (UI.view) UI.view.draw();
    },
    act: {
      seg: (a, e, sh) => { SET[a.dataset.id] = a.dataset.v; saveAll(); applyTheme(); sh.set(html()); if (UI.view) UI.view.draw(); },
      reset: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = 'Tap again: erase runs, collection and stats'; return; }
        NO_SAVE = true;
        try { localStorage.removeItem(STORE); } catch (err) { /* fine */ }
        location.reload();
      },
    },
  });
}

/* ---------- first-run tips: one goal at a time ---------- */
function coach(id, sel, title, text) {
  if (META.tips.includes(id) || UI.coach) return;
  const anchor = $(sel);
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'coach';
  el.setAttribute('role', 'note');
  el.innerHTML = `<b>${esc(title)}</b>${esc(text)}<br><button type="button">Got it</button>`;
  document.body.appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const left = clamp(r.left + r.width / 2 - w / 2, 10, window.innerWidth - w - 10);
  const below = id === 'swipe';
  const top = !below && r.top > h + 20 ? r.top - h - 10 : Math.min(window.innerHeight - h - 10, r.bottom + 10);
  el.style.left = left + 'px'; el.style.top = top + 'px';
  UI.coach = { id, el };
  $('button', el).addEventListener('click', () => { if (!META.tips.includes(id)) META.tips.push(id); saveSoon(); closeCoach(); });
}
function closeCoach() { if (UI.coach) { UI.coach.el.remove(); UI.coach = null; } }
function coachLater(id, sel, title, text) {
  if (META.tips.includes(id)) return;
  if (UI.coach && UI.coach.id !== id) { if (!META.tips.includes(UI.coach.id)) META.tips.push(UI.coach.id); closeCoach(); }
  setTimeout(() => coach(id, sel, title, text), 250);
}

/* ---------- taps ---------- */
const inShop = () => UI.screen === 'run' && RUN && RUN.phase === 'shop' && !RUN.pack;
const ACT = {
  continue: () => { UI.screen = 'run'; render(); },
  new: () => { UI.newCube = META.unlocked.includes(UI.newCube) ? UI.newCube : 'classic'; go('new'); },
  home: () => { cancelTool(); go('home'); },
  howto: () => howtoSheet(), book: () => go('book'), settings: () => settingsSheet(), menu: () => menuSheet(),
  pickcube: a => { if (!META.unlocked.includes(a.dataset.id)) { toast(esc(CUBE[a.dataset.id].unlock.text)); sfx('nope'); return; } UI.newCube = a.dataset.id; sfx('tap'); render(); },
  picktier: a => {
    const i = +a.dataset.i;
    if (i > META.tier) { toast(esc(`Win at ${TIERS[i - 1].name} to open ${TIERS[i].name}.`)); sfx('nope'); return; }
    UI.newTier = i; sfx('tap'); render();
  },
  pickmode: a => { UI.newBlitz = a.dataset.v === '1'; sfx('tap'); render(); },
  puzzles: () => go('puzzles'),
  puzzle: a => { const n = +a.dataset.n; if (!puzzleOpen(n)) { toast(esc(`Solve puzzle ${n - 1} to open this one.`)); sfx('nope'); return; } startPuzzle(n); },
  startrun: () => {
    if (RUN && !RUN.counted) finishRun(RUN, false);
    const seed = ($('#seed') && $('#seed').value.trim()) || '';
    const tier = Math.min(UI.newTier || 0, META.tier);
    META.lastTier = tier;
    RUN = newRun({ cube: UI.newCube, seed: seed || undefined, tier, blitz: !!UI.newBlitz });
    noteRun(RUN);
    UI.screen = 'run';
    sfx('buy');
    render();
  },
  daily: () => {
    const d = dailyInfo();
    if (d.going) { UI.screen = 'run'; render(); return; }
    if (RUN && !RUN.counted) finishRun(RUN, false);
    RUN = newRun(dailyOpts(d.key));
    noteRun(RUN);
    UI.screen = 'run';
    sfx('buy');
    render();
    toast(esc(`The Daily Scramble for ${d.label}: the ${CUBE[d.cube].name} cube.`));
  },
  style: a => {
    const k = a.dataset.k, s = STYLES[k] && STYLES[k].find(x => x.id === a.dataset.id);
    if (!s) return;
    if (!styleOpen(s)) { toast(esc(s.lock ? `${s.lock}, or from a gift link.` : `Earn the ${MEDAL[s.medal].name} medal to use this.`)); sfx('nope'); return; }
    SET[k] = s.id; saveAll(); applyTheme(); sfx('tap'); render();
  },
  start: () => {
    if (!startRound(RUN)) return;
    render();
    const crit = activeCritic(RUN);
    if (crit) { sfx('boss'); fxBanner(CRITIC[crit].name, CRITIC[crit].text, 'boss', 1700); }
    else { sfx('tap'); fxBanner(RUN.round.stage === 2 ? 'Boss' : STAGES[RUN.round.stage].name, `Score ${fmt(RUN.round.target)}`, '', 900); }
    // What your charms did as the round began (Rollover, Spotlight, Sticker Bomb).
    const notes = RUN.round.notes || [];
    if (notes.length) { setTimeout(() => toast(esc(notes.join(' ')), 3600), crit ? 1800 : 1000); RUN.round.notes = []; }
  },
  play: () => doPlay(),
  undo: () => { if (!UI.busy && undo(RUN)) { sfx('tap'); afterChange(); } },
  turn: a => { if (UI.view) UI.view.commitTurn(+a.dataset.axis, +a.dataset.dir); },
  patterns: () => patternsSheet(),
  map: () => mapSheet(),
  bag: () => bagSheet(false),
  charm: a => { if (inShop()) setPick({ zone: 'charm', uid: +a.dataset.uid }); else charmSheet(+a.dataset.uid); },
  tool: a => {
    if (inShop()) { setPick({ zone: 'tool', uid: +a.dataset.uid }); return; }
    if (UI.tool === +a.dataset.uid) { cancelTool(); return; }
    toolSheet(+a.dataset.uid);
  },
  toolcancel: () => cancelTool(),
  tooluse: () => useNow(UI.tool, UI.sel.slice()),
  tricks: () => {
    if (RUN.phase === 'round' && $('#game')) { if (UI.busy) return; if (UI.trick) { closeTricks(); sfx('tap'); } else openTricks(); return; }
    tricksSheet();
  },
  tricksel: a => { if (!UI.trick) return; const uid = +a.dataset.uid; UI.trick.sel = UI.trick.sel === uid ? null : uid; sfx('tap'); trickBar(); },
  trickdo: () => trickNow(),
  trickcancel: () => { closeTricks(); sfx('tap'); },
  popturn: () => popTurnNow(),
  popplace: () => popPlaceNow(),
  bye: a => {
    if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.innerHTML = '<span>Sure?</span>'; a.setAttribute('aria-label', 'Tap again to skip this round'); sfx('tap'); return; }
    const r = takeBye(RUN);
    if (!r.ok) { toast(esc(r.why)); sfx('nope'); return; }
    sfx('skip');
    noteRun(RUN);
    render();
    fxBanner('Skipped', BYE[r.id].name, 'good', 1000);
    if (r.msg) toast(esc(r.msg), 3400);
  },
  evyes: () => { const r = acceptEvent(RUN); if (!r.ok) { if (r.why) toast(esc(r.why)); sfx('nope'); return; } sfx('buy'); noteRun(RUN); render(); if (r.msg) toast(esc(r.msg), 3400); },
  evno: () => { if (declineEvent(RUN)) { sfx('tap'); render(); } },
  collect: () => { if (collect(RUN)) { sfx('coin'); render(); } },
  pick: a => { if (inShop()) setPick({ zone: a.dataset.zone, i: +a.dataset.i }); },
  buy: () => shopBuy(),
  sell: () => shopSell(),
  mvl: () => { if (UI.pick && moveCharm(RUN, UI.pick.uid, -1)) { sfx('tap'); render(); } },
  mvr: () => { if (UI.pick && moveCharm(RUN, UI.pick.uid, 1)) { sfx('tap'); render(); } },
  usetool: () => { if (UI.pick && UI.pick.zone === 'tool') useNow(UI.pick.uid, []); },
  reroll: () => { const r = reroll(RUN); if (!r.ok) { if (r.why) toast(esc(r.why)); sfx('nope'); return; } sfx('deal'); noteRun(RUN); render(); },
  leave: () => { if (leaveShop(RUN)) { sfx('tap'); render(); } },
  keepgoing: () => { if (keepGoing(RUN)) render(); },
  finish: () => { finishRun(RUN, true); RUN = null; saveAll(); go('home'); },
  endrun: () => { if (RUN && !RUN.counted) finishRun(RUN, false); RUN = null; saveAll(); go('home'); },
  booktab: a => { UI.bookTab = a.dataset.id; render(); },
  bookcharm: a => { const d = CHARM[a.dataset.id]; openSheet(`${sheetHead(sprImg(d.spr, d.rarity, 48), d.name, `${RARITY[d.rarity]} charm · $${d.cost}`)}<p>${esc(d.text)}</p>`, { label: d.name }); },
  packpick: a => setPackPick(+a.dataset.i),
  packtake: () => packTake(),
  packskip: () => { skipPack(RUN); UI.packPick = null; sfx('tap'); render(); },
  fullscreen: () => { const on = !isFull(); SET.fullscreen = on; saveSoon(); goFull(on); },
  pundo: () => practiceUndo(),
  pscramble: a => {
    // mid-solve, a second tap to be sure
    if (practice().going && practice().moves > 0 && a.dataset.sure !== '1') {
      a.dataset.sure = '1'; a.querySelector('span').textContent = 'Sure?'; sfx('tap');
      clearTimeout(UI.pSureT);
      UI.pSureT = setTimeout(() => { if (a.isConnected) { a.dataset.sure = ''; a.querySelector('span').textContent = 'Scramble'; } }, 2600);
      return;
    }
    clearTimeout(UI.pSureT);
    a.dataset.sure = ''; a.querySelector('span').textContent = 'Scramble';
    practiceScramble();
  },
  noop: () => {},
};
// With Full screen on, starting or carrying on a run on a phone hides the browser's bars again.
const FULL_ACTS = new Set(['continue', 'new', 'startrun', 'daily', 'start', 'play', 'collect', 'leave', 'keepgoing', 'puzzles', 'puzzle', 'pscramble']);
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a || a.closest('#sheet-root')) return;
  const f = ACT[a.dataset.act];
  if (!f) return;
  audio();
  if (SET.fullscreen && FULL_ACTS.has(a.dataset.act) && touchy()) goFull(true);
  f(a, e);
});
const onFull = () => {
  const b = $('#fullbtn');
  if (b) b.innerHTML = `${icon(isFull() ? 'shrink' : 'expand')}<span>${isFull() ? 'Exit full screen' : 'Full screen'}</span>`;
  fitSoon(false);
};
document.addEventListener('fullscreenchange', onFull);
document.addEventListener('webkitfullscreenchange', onFull);
// Keys, for playing on a computer: arrows turn the cube, R U F L D B M E S twist (Shift for the other way), Enter plays, Z undoes.
// On the title screen the same keys work the title cube.
document.addEventListener('keydown', e => {
  if (SHEET || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
  const arrows = { ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const k = e.key.toUpperCase();
  if (UI.screen === 'home' && UI.show && UI.show.opts.practice) {
    if (arrows[e.key]) { e.preventDefault(); UI.show.settleSpin(true); UI.show.spinning = false; UI.show.commitTurn(...arrows[e.key]); return; }
    if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); practiceUndo(); return; }
    if (NOTATION[k] && /^[RLUDFBMES]$/.test(k)) { e.preventDefault(); UI.show.settleSpin(true); UI.show.spinning = false; const [axis, layer, dir] = NOTATION[k]; UI.show.commitTwist(axis, layer, e.shiftKey ? -dir : dir); }
    return;
  }
  if (UI.screen !== 'run' || !RUN || RUN.phase !== 'round') return;
  if (arrows[e.key]) { e.preventDefault(); if (UI.view) UI.view.commitTurn(...arrows[e.key]); return; }
  if (e.key === 'Enter' && !e.repeat && document.activeElement && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); doPlay(); return; }
  if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); ACT.undo(); return; }
  if (NOTATION[k] && /^[RLUDFBMES]$/.test(k) && UI.view) {
    e.preventDefault();
    const [axis, layer, dir] = NOTATION[k];
    const L = keyLayer(layer, runN(RUN));
    if (L != null) UI.view.commitTwist(axis, L, e.shiftKey ? -dir : dir);
  }
});
