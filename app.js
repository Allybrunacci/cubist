/* Cubist — start-up: load the saved game, show home, keep it offline, and pick up new versions between rounds. */
'use strict';
const APP_VERSION = '2.5.1';

/* ---------- a gift link: ?for=Sam&from=Patrick greets them and opens the Festive styles ---------- */
const GIFT_KEY = 'cubist-gift';
let GIFT = null;
// The Festive styles open from 1 December to 6 January too, because a Home Screen app on iPhone keeps its own
// storage and may start without the link's ?for=.
const inSeason = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
const giftName = v => String(v || '').normalize('NFC').replace(/[^\p{L}\p{M} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24).trim();
const saveGift = () => { try { localStorage.setItem(GIFT_KEY, JSON.stringify(GIFT)); } catch (e) { /* private browsing */ } };
const asApp = () => navigator.standalone === true || (!!window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
// Reads the link, keeps who it's for, and says whether it came with this visit.
function noteGift() {
  try { GIFT = JSON.parse(localStorage.getItem(GIFT_KEY) || 'null'); } catch (e) { GIFT = null; }
  if (GIFT && !giftName(GIFT.to)) GIFT = null;
  const q = new URLSearchParams(location.search), to = giftName(q.get('for'));
  if (to && !(GIFT && GIFT.to === to)) { GIFT = { to, from: giftName(q.get('from')), seen: false }; saveGift(); }
  if (GIFT || inSeason()) META.festive = true;
  return !!to;
}
function giftSteps() {
  if (asApp()) return '';
  const ua = navigator.userAgent || '';
  const list = a => `<ol class="gift-steps">${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return '<p class="gift-how">Keep it on your Home Screen:</p>' + list(['In Safari, tap <b>Share</b> (the square with an arrow).', 'Tap <b>Add to Home Screen</b>, then <b>Add</b>.', 'Open Cubist from your Home Screen.']);
  }
  if (/Android/.test(ua)) {
    return '<p class="gift-how">Keep it on your Home screen:</p>' + list(['In Chrome, tap <b>⋮</b> at the top right.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Open Cubist from your Home screen.']);
  }
  return '<p class="gift-how">Open this link on your phone, then add it to your Home Screen.</p>';
}
function showGift() {
  if (!GIFT) return;
  const hi = inSeason() ? `Merry Christmas, ${esc(GIFT.to)}!` : `A gift for ${esc(GIFT.to)}!`;
  openSheet(`<div class="gift"><div class="gift-art">${sprImg('present', 'gold', 64)}</div><h2>${hi}</h2>
    <p>${GIFT.from ? `From ${esc(GIFT.from)}: ` : ''}Cubist, a roguelike you play by twisting a cube.</p>${giftSteps()}
    <p class="gift-note">Works offline · no ads · free.<br>Your Festive cube, mat and card backs are in Collection, under Style.</p>
    <button type="button" class="btn b-orange big wide" data-act="close">Play</button></div>`, {
    cls: 'gift-sheet', label: 'A gift',
    onClose: () => { GIFT.seen = true; saveGift(); try { history.replaceState(null, '', location.pathname); } catch (e) { /* not allowed */ } },
  });
}

let UPDATE_READY = false, lastUpdateCheck = 0;
const busyNow = () => UI.busy || !!SHEET || (UI.screen === 'run' && RUN && RUN.phase === 'round');
async function checkForUpdate() {
  if (UPDATE_READY || !/^https?:$/.test(location.protocol) || /[?&]nosw/.test(location.search) || Date.now() - lastUpdateCheck < 60000) return;
  lastUpdateCheck = Date.now();
  try {
    const r = await fetch('app.js', { cache: 'no-store' });
    const m = /APP_VERSION = '([^']+)'/.exec(r.ok ? await r.text() : '');
    if (m && m[1] !== APP_VERSION) { UPDATE_READY = true; if (!busyNow()) { saveAll(); location.reload(); } }
  } catch (e) { /* offline */ }
}
function boot() {
  loadAll();
  applyTheme();
  const linked = noteGift();
  UI.screen = 'home';
  render();
  if (linked && !(asApp() && GIFT.seen)) showGift();
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveAll(); else checkForUpdate(); });
  window.addEventListener('pagehide', saveAll);
  // Between rounds is a safe moment to move to a new version.
  document.addEventListener('click', () => { if (UPDATE_READY && !busyNow()) setTimeout(() => { if (!busyNow()) { saveAll(); location.reload(); } }, 400); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('sw.js').catch(() => {});
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch (e) { /* not supported */ }
}
boot();
