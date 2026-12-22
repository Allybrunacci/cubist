/* Cubist — saving, settings, sheets, toasts and sound. */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = (id, cls) => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fmt(n) {
  n = Math.floor(n);
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (Math.abs(n) >= 1e7) return (n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'M';
  return n.toLocaleString('en-AU');
}
const fmtMult = m => (Number.isInteger(m) ? fmt(m) : (Math.round(m * 100) / 100).toLocaleString('en-AU'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- saved game ---------- */
const STORE = 'cubist:v1';
let META = null, RUN = null, SET = null;
// While you play a puzzle, the run you have going waits here (and is what gets saved).
let PARKED;
const realRun = () => (PARKED !== undefined ? PARKED : RUN);
let NO_SAVE = false;
function freshMeta() {
  return { runs: 0, wins: 0, bestEx: 0, bestPlay: 0, bestPid: '', seen: [], critics: [], patterns: {}, unlocked: ['classic'], tips: [], history: [], twists: 0, tricks: 0, byes: 0, pops: 0,
    medals: {}, cubeWins: {}, tierWins: [], tier: 0, daily: { days: [], best: {} }, puzzles: {}, blitzWins: 0, practice: null };
}
function freshSettings() { return { sound: true, fast: false, map: true, theme: 'dark', motion: 'auto', symbols: false, retro: true, pixelText: true, fullscreen: true, body: 'black', mat: 'navy', back: 'speed' }; }
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
function loadAll() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { d = null; }
  const saved = d && isObj(d.meta) ? d.meta : {};
  META = Object.assign(freshMeta(), saved);
  for (const k of ['seen', 'critics', 'unlocked', 'tips', 'history', 'tierWins']) if (!Array.isArray(META[k])) META[k] = freshMeta()[k];
  if (!META.unlocked.includes('classic')) META.unlocked.unshift('classic');
  // Cubes added since: open the ones your best stage has already earned.
  for (const c of CUBES) if (c.unlock && c.unlock.ex && (META.bestEx || 0) >= c.unlock.ex && !META.unlocked.includes(c.id)) META.unlocked.push(c.id);
  for (const k of ['patterns', 'medals', 'cubeWins', 'puzzles']) if (!isObj(META[k])) META[k] = {};
  if (typeof META.blitzWins !== 'number') META.blitzWins = 0;
  if (!isObj(META.daily) || !Array.isArray(META.daily.days) || !isObj(META.daily.best)) META.daily = { days: [], best: {} };
  META.tier = clamp01(META.tier, TIERS.length - 1);
  // Wins from before tiers were all at Club, so they open State; wins per cube come from the run history.
  if (!Array.isArray(saved.tierWins) && META.wins > 0) { META.tierWins = [0]; META.tier = Math.max(META.tier, 1); }
  if (!isObj(saved.cubeWins)) for (const h of META.history) if (h && h.won && CUBE[h.cube]) META.cubeWins[h.cube] = (META.cubeWins[h.cube] || 0) + 1;
  // Progress from before medals: the ones already earned are given quietly, with one note.
  if (!isObj(saved.medals) && (saved.runs || 0) > 0) META.medalsQuiet = true;
  SET = Object.assign(freshSettings(), d && isObj(d.settings) ? d.settings : {});
  for (const k of ['body', 'mat', 'back']) if (!STYLES[k].some(s => s.id === SET[k])) SET[k] = STYLES[k][0].id;
  RUN = d && d.run && d.run.v === 1 && validRun(d.run) ? migrateRun(d.run) : null;
  // A run won before 2.2 and still going (on the won screen, or endless) counts for its cube too.
  if (!isObj(saved.cubeWins) && RUN && RUN.winCounted && !RUN.counted && CUBE[RUN.cubeType]) META.cubeWins[RUN.cubeType] = (META.cubeWins[RUN.cubeType] || 0) + 1;
}
function validRun(r) {
  try {
    if (!r.coll || !Array.isArray(r.charms) || !Array.isArray(r.rng) || r.rng.length !== 4) return false;
    if (r.charms.some(c => !CHARM[c.id]) || r.tools.some(t => !TOOL[t.id])) return false;
    if (r.tricks != null && (!Array.isArray(r.tricks) || r.tricks.some(t => !TRICK[t.id]))) return false;
    if (r.round && (!Array.isArray(r.round.cube) || r.round.cube.length !== geom(cubeN(r.cubeType)).size || !Array.isArray(r.round.orient))) return false;
    return ['intro', 'round', 'cashout', 'shop', 'over', 'won'].includes(r.phase);
  } catch (e) { return false; }
}
function saveAll() {
  if (NO_SAVE) return;
  try { localStorage.setItem(STORE, JSON.stringify({ meta: META, settings: SET, run: realRun() })); } catch (e) { /* storage full or blocked */ }
}
let SAVE_T = 0;
function saveSoon() { clearTimeout(SAVE_T); SAVE_T = setTimeout(saveAll, 120); }
// What a run teaches the collection book, and unlocks.
function noteRun(r) {
  if (!r || r.puzzle) return;
  for (const id of r.seen) if (!META.seen.includes(id)) META.seen.push(id);
  for (const c of r.stats.critics) if (!META.critics.includes(c)) META.critics.push(c);
  META.bestEx = Math.max(META.bestEx, r.ex);
  if (r.stats.bestPlay > META.bestPlay) { META.bestPlay = r.stats.bestPlay; META.bestPid = r.stats.bestPid; }
  const unlock = id => { if (!META.unlocked.includes(id)) { META.unlocked.push(id); return true; } return false; };
  const fresh = [];
  for (const c of CUBES) if (c.unlock && c.unlock.ex && r.ex >= c.unlock.ex && unlock(c.id)) fresh.push(c.id);
  if ((r.phase === 'won' || r.endless) && unlock('abstract')) fresh.push('abstract');
  return fresh;
}
function finishRun(r, won) {
  if (r.counted || r.puzzle) return;
  r.counted = true;
  noteRun(r);
  META.runs++;
  if (won && !r.winCounted) { META.wins++; r.winCounted = true; noteWin(r); }
  for (const [pid, n] of Object.entries(r.played)) META.patterns[pid] = (META.patterns[pid] || 0) + n;
  META.twists += r.stats.twists;
  for (const k of ['tricks', 'byes', 'pops']) META[k] = (META[k] || 0) + (r.stats[k] || 0);
  noteDaily(r);
  META.history.unshift({ seed: r.seed, cube: r.cubeType, ex: r.ex, won: !!(won || r.winCounted), best: r.stats.bestPlay, at: Date.now(), tier: r.tier || 0, daily: r.daily || null, points: r.stats.points || 0, blitz: !!r.blitz });
  META.history = META.history.slice(0, 12);
}
// A win: count it for its cube and tier, and open the next tier.
function noteWin(r) {
  META.cubeWins[r.cubeType] = (META.cubeWins[r.cubeType] || 0) + 1;
  const t = r.tier || 0;
  if (!META.tierWins.includes(t)) META.tierWins.push(t);
  META.tier = Math.max(META.tier || 0, Math.min(TIERS.length - 1, t + 1));
  if (r.blitz) META.blitzWins = (META.blitzWins || 0) + 1;
  noteDaily(r);
}
// A Daily Scramble played: the day counts for your streak, and your best run of the day is kept.
function noteDaily(r) {
  if (!r || !r.daily) return;
  const D = META.daily;
  if (!D.days.includes(r.daily)) { D.days.push(r.daily); D.days.sort(); if (D.days.length > 120) D.days = D.days.slice(-120); }
  const mine = { ex: r.ex, points: r.stats.points || 0, won: !!r.winCounted };
  const cur = D.best[r.daily];
  if (!cur || (mine.won && !cur.won) || (mine.won === cur.won && (mine.ex > cur.ex || (mine.ex === cur.ex && mine.points > cur.points)))) D.best[r.daily] = mine;
  const keep = Object.keys(D.best).sort().slice(-60);
  for (const k of Object.keys(D.best)) if (!keep.includes(k)) delete D.best[k];
}
// Medals earned since we last looked: kept for good, and handed back to show.
function awardMedals(e) {
  const r = realRun();
  const due = medalsDue(META, r && !r.puzzle ? r : null, e || {});
  for (const id of due) META.medals[id] = Date.now();
  if (META.medalsQuiet) { delete META.medalsQuiet; return due.length ? [{ quiet: due.length }] : []; }
  return due;
}

/* ---------- look and feel ---------- */
const reducedMotion = () => SET.motion === 'reduced' || (SET.motion === 'auto' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// One look: a dark speed mat. Settings switch the scanlines and the pixel font for body text.
function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = 'dark';
  root.classList.toggle('retro', !!SET.retro);
  root.classList.toggle('plain-text', !SET.pixelText);
  root.classList.toggle('calm', reducedMotion());
  const mat = STYLES.mat.find(s => s.id === SET.mat) || STYLES.mat[0];
  root.style.setProperty('--mat', mat.c);
  root.dataset.mat = mat.id;
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', mat.c);
}
const bodyStyle = () => STYLES.body.find(s => s.id === SET.body) || STYLES.body[0];
// Styles you can pick: the free one, and the ones whose medal you've earned.
const styleOpen = s => !s.medal || !!(META && META.medals && META.medals[s.medal]);
if (window.matchMedia) { try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', applyTheme); } catch (e) { /* old Safari */ } }

/* ---------- full screen: hides the browser's bars where a web page may (Android); on iPhone, add it to the Home Screen ---------- */
// Worked out once at start, because going full screen also changes the display-mode media query.
// Opened from the home screen as a full-screen app, there are no bars left to hide. Opened as a home-screen app that
// still shows the phone's bars (or in the browser), full screen hides the status and navigation bars.
const APP_FULL = !!window.matchMedia && matchMedia('(display-mode: fullscreen)').matches;
const fullOK = () => !APP_FULL && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const touchy = () => !!window.matchMedia && matchMedia('(pointer: coarse)').matches;
function goFull(on) {
  if (!fullOK() || on === isFull()) return;
  try {
    const el = document.documentElement;
    const p = on ? (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen())
      : (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* not allowed here */ }
}

/* ---------- sheets ---------- */
let SHEET = null;
function openSheet(html, opts = {}) {
  closeSheet(true);
  const root = $('#sheet-root');
  root.innerHTML = `<div class="scrim"></div><div class="sheet${opts.cls ? ' ' + opts.cls : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.label || 'Details')}" tabindex="-1"><div class="grab"></div>${html}</div>`;
  const el = $('.sheet', root);
  const sh = { el, closed: false, close: () => closeSheet(), set: h => { el.innerHTML = '<div class="grab"></div>' + h; } };
  SHEET = { sh, opts, prevFocus: document.activeElement };
  $('.scrim', root).addEventListener('click', () => closeSheet());
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a || !el.contains(a)) return;
    if (a.dataset.act === 'close') { closeSheet(); return; }
    const f = opts.act && opts.act[a.dataset.act];
    if (f) f(a, e, sh);
  });
  el.addEventListener('change', e => { if (opts.change) opts.change(e, sh); });
  setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }, 30);
  return sh;
}
function closeSheet(now) {
  if (!SHEET) return;
  const { sh, opts, prevFocus } = SHEET;
  SHEET = null;
  sh.closed = true;
  const root = $('#sheet-root');
  const done = () => { if (!SHEET) root.innerHTML = ''; if (opts.onClose) opts.onClose(); if (prevFocus && prevFocus.focus && document.contains(prevFocus)) try { prevFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ } };
  if (now || reducedMotion()) { root.innerHTML = ''; done(); return; }
  sh.el.classList.add('closing');
  const scrim = $('.scrim', root);
  if (scrim) scrim.style.opacity = '0';
  setTimeout(done, 170);
}
const sheetHead = (iconHtml, title, sub) => `<div class="sheet-head">${iconHtml ? `<div class="sh-icon" aria-hidden="true">${iconHtml}</div>` : ''}<div class="sh-main"><h2>${esc(title)}</h2>${sub ? `<small>${sub}</small>` : ''}</div><button type="button" class="icon-btn" data-act="close" aria-label="Close">${icon('close')}</button></div>`;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && SHEET) { e.preventDefault(); closeSheet(); } });

/* ---------- toasts ---------- */
let TOAST_T = 0;
function toast(msg, ms = 2600) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast" role="status">${msg}</div>`;
  clearTimeout(TOAST_T);
  TOAST_T = setTimeout(() => { root.innerHTML = ''; }, ms);
}
const say = msg => { const sr = $('#sr'); if (sr) { sr.textContent = ''; setTimeout(() => { sr.textContent = msg; }, 40); } };

/* ---------- sound: small synthesised arcade blips, quiet, and they mix with your music ---------- */
const AUD = { ctx: null };
function audio() {
  if (!SET.sound) return null;
  if (!AUD.ctx) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      AUD.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return null; }
  }
  if (AUD.ctx.state === 'suspended') AUD.ctx.resume().catch(() => {});
  return AUD.ctx;
}
function tone(f, d, type = 'sine', vol = 0.12, when = 0, slide) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}
function noise(d, vol = 0.06, freq = 1800, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * d)), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
function sfx(name, k = 0) {
  if (!SET || !SET.sound) return;
  const sq = (f, d, v = 0.035, w = 0, sl) => tone(f, d, 'square', v, w, sl);
  switch (name) {
    case 'twist': noise(0.06, 0.08, 2600); sq(260, 0.05, 0.025, 0, 200); break;
    case 'turn': noise(0.12, 0.045, 900); break;
    case 'p': sq(392 * Math.pow(2, Math.min(k, 20) / 12), 0.06, 0.03); break;
    case 'm': tone(587 * Math.pow(2, Math.min(k, 20) / 12), 0.08, 'triangle', 0.08); break;
    case 'x': sq(660, 0.06, 0.03); sq(990, 0.1, 0.03, 0.06); break;
    case '$': case 'coin': sq(988, 0.06, 0.03); sq(1319, 0.16, 0.03, 0.06); break;
    case 'score': [523, 659, 784, 1047].forEach((f, i) => sq(f, 0.09, 0.03, i * 0.06)); break;
    case 'peel': noise(0.12, 0.05, 3400); sq(880, 0.05, 0.02, 0.02, 1400); break;
    case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => sq(f, i === 5 ? 0.3 : 0.1, 0.035, i * 0.09)); break;
    case 'lose': [392, 370, 349, 262].forEach((f, i) => sq(f, i === 3 ? 0.4 : 0.16, 0.03, i * 0.16)); break;
    case 'buy': sq(784, 0.05, 0.03); sq(1175, 0.09, 0.03, 0.05); break;
    case 'sell': sq(1175, 0.05, 0.03); sq(784, 0.1, 0.03, 0.05); break;
    case 'nope': sq(140, 0.12, 0.03); break;
    case 'tap': sq(880, 0.025, 0.02); break;
    case 'lift': sq(660, 0.03, 0.018, 0, 990); break;
    case 'deal': noise(0.03, 0.03, 4200); break;
    case 'open': noise(0.25, 0.05, 1800); [784, 988, 1319].forEach((f, i) => sq(f, 0.08, 0.025, 0.12 + i * 0.06)); break;
    case 'boss': sq(196, 0.18, 0.035); sq(185, 0.3, 0.035, 0.2); break;
    case 'snap': noise(0.05, 0.07, 1500); break;
    case 'pop': tone(320, 0.14, 'square', 0.04, 0, 1250); noise(0.08, 0.06, 3000, 0.02); break;
    case 'trick': [659, 784, 988].forEach((f, i) => sq(f, 0.05, 0.025, i * 0.05)); break;
    case 'jackpot': [784, 988, 1175, 1568, 1175, 1568, 2093].forEach((f, i) => sq(f, i === 6 ? 0.32 : 0.08, 0.035, i * 0.07)); break;
    case 'skip': sq(523, 0.06, 0.03); sq(784, 0.06, 0.03, 0.07); sq(1047, 0.14, 0.03, 0.14); break;
    case 'medal': [1047, 1319, 1568, 2093].forEach((f, i) => sq(f, i === 3 ? 0.26 : 0.07, 0.03, i * 0.08)); break;
  }
}
