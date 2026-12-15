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
let NO_SAVE = false;
function freshMeta() {
  return { runs: 0, wins: 0, bestEx: 0, bestPlay: 0, bestPid: '', seen: [], critics: [], patterns: {}, unlocked: ['classic'], tips: [], history: [], twists: 0 };
}
function freshSettings() { return { sound: true, fast: false, map: true, theme: 'auto', motion: 'auto' }; }
function loadAll() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { d = null; }
  META = Object.assign(freshMeta(), d && typeof d.meta === 'object' ? d.meta : {});
  for (const k of ['seen', 'critics', 'unlocked', 'tips', 'history']) if (!Array.isArray(META[k])) META[k] = freshMeta()[k];
  if (!META.unlocked.includes('classic')) META.unlocked.unshift('classic');
  if (!META.patterns || typeof META.patterns !== 'object') META.patterns = {};
  SET = Object.assign(freshSettings(), d && typeof d.settings === 'object' ? d.settings : {});
  RUN = d && d.run && d.run.v === 1 && validRun(d.run) ? d.run : null;
}
function validRun(r) {
  try {
    if (!r.coll || !Array.isArray(r.charms) || !Array.isArray(r.rng) || r.rng.length !== 4) return false;
    if (r.charms.some(c => !CHARM[c.id]) || r.tools.some(t => !TOOL[t.id])) return false;
    if (r.round && (!Array.isArray(r.round.cube) || r.round.cube.length !== 54 || !Array.isArray(r.round.orient))) return false;
    return ['intro', 'round', 'cashout', 'shop', 'over', 'won'].includes(r.phase);
  } catch (e) { return false; }
}
function saveAll() {
  if (NO_SAVE) return;
  try { localStorage.setItem(STORE, JSON.stringify({ meta: META, settings: SET, run: RUN })); } catch (e) { /* storage full or blocked */ }
}
let SAVE_T = 0;
function saveSoon() { clearTimeout(SAVE_T); SAVE_T = setTimeout(saveAll, 120); }
// What a run teaches the collection book, and unlocks.
function noteRun(r) {
  if (!r) return;
  for (const id of r.seen) if (!META.seen.includes(id)) META.seen.push(id);
  for (const c of r.stats.critics) if (!META.critics.includes(c)) META.critics.push(c);
  META.bestEx = Math.max(META.bestEx, r.ex);
  if (r.stats.bestPlay > META.bestPlay) { META.bestPlay = r.stats.bestPlay; META.bestPid = r.stats.bestPid; }
  const unlock = id => { if (!META.unlocked.includes(id)) { META.unlocked.push(id); return true; } return false; };
  const fresh = [];
  if (r.ex >= 3 && unlock('gilded')) fresh.push('gilded');
  if (r.ex >= 5 && unlock('triad')) fresh.push('triad');
  if ((r.phase === 'won' || r.endless) && unlock('abstract')) fresh.push('abstract');
  return fresh;
}
function finishRun(r, won) {
  if (r.counted) return;
  r.counted = true;
  noteRun(r);
  META.runs++;
  if (won && !r.winCounted) { META.wins++; r.winCounted = true; }
  for (const [pid, n] of Object.entries(r.played)) META.patterns[pid] = (META.patterns[pid] || 0) + n;
  META.twists += r.stats.twists;
  META.history.unshift({ seed: r.seed, cube: r.cubeType, ex: r.ex, won: !!(won || r.winCounted), best: r.stats.bestPlay, at: Date.now() });
  META.history = META.history.slice(0, 12);
}

/* ---------- look and feel ---------- */
const reducedMotion = () => SET.motion === 'reduced' || (SET.motion === 'auto' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
function applyTheme() {
  const dark = SET.theme === 'dark' || (SET.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { /* old Safari */ } }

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
const sheetHead = (iconText, title, sub) => `<div class="sheet-head">${iconText ? `<div class="sh-icon" aria-hidden="true">${iconText}</div>` : ''}<div><h2>${esc(title)}</h2>${sub ? `<small>${sub}</small>` : ''}</div><button type="button" class="icon-btn" data-act="close" aria-label="Close">${icon('close')}</button></div>`;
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

/* ---------- sound: small synthesised blips, quiet, and they mix with your music ---------- */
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
  switch (name) {
    case 'twist': noise(0.07, 0.09, 2400); tone(330, 0.06, 'triangle', 0.05, 0, 250); break;
    case 'turn': noise(0.14, 0.05, 900); break;
    case 'p': tone(520 * Math.pow(2, Math.min(k, 18) / 12), 0.08, 'sine', 0.08); break;
    case 'm': tone(700 * Math.pow(2, Math.min(k, 18) / 12), 0.09, 'triangle', 0.07); break;
    case 'x': tone(660, 0.07, 'square', 0.035); tone(990, 0.12, 'square', 0.035, 0.06); break;
    case '$': case 'coin': tone(1320, 0.07, 'sine', 0.07); tone(1760, 0.12, 'sine', 0.07, 0.06); break;
    case 'score': tone(392, 0.12, 'triangle', 0.08); tone(523, 0.12, 'triangle', 0.08, 0.08); tone(784, 0.22, 'triangle', 0.08, 0.16); break;
    case 'peel': noise(0.16, 0.06, 3200); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.09, i * 0.1)); break;
    case 'lose': [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.08, i * 0.14)); break;
    case 'buy': tone(880, 0.06, 'triangle', 0.07); tone(1320, 0.1, 'sine', 0.06, 0.05); break;
    case 'nope': tone(150, 0.12, 'sawtooth', 0.04); break;
    case 'tap': tone(660, 0.04, 'sine', 0.04); break;
  }
}
