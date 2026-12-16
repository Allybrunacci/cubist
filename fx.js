/* Cubist — the moving parts: cards dealt and flown, pixel bursts, squash and shake, banners, confetti and counting up.
   Everything here is decoration: with less motion it does nothing (or jumps straight to the end). */
'use strict';

const FX = {
  layer() {
    let el = document.getElementById('fx-layer');
    if (!el) { el = document.createElement('div'); el.id = 'fx-layer'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    return el;
  },
  on: () => !reducedMotion() && typeof Element !== 'undefined' && !!Element.prototype.animate,
};

// A burst of square pixels, in the colours of a sticker that just scored or peeled off.
function fxBurst(x, y, colours, n = 10, spread = 70) {
  if (!FX.on()) return;
  const L = FX.layer();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'pxl';
    const s = 4 + Math.round(Math.random() * 4);
    p.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${colours[i % colours.length]}`;
    L.appendChild(p);
    const a = Math.random() * Math.PI * 2, d = spread * (0.45 + Math.random() * 0.7);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 26;
    p.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) rotate(${Math.random() * 180}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 40}px)) rotate(${Math.random() * 360}deg) scale(.6)`, opacity: 0 },
    ], { duration: 560 + Math.random() * 260, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
  }
}
// A score chip that floats up from where it came from.
function fxFloat(x, y, text, kind) {
  const L = FX.layer();
  const f = document.createElement('div');
  f.className = 'float ' + kind;
  f.textContent = text;
  f.style.left = x + 'px'; f.style.top = y + 'px';
  L.appendChild(f);
  if (!FX.on()) { setTimeout(() => f.remove(), 500); return; }
  f.animate([
    { transform: 'translate(-50%,-30%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-70%) scale(1.15)', opacity: 1, offset: 0.18 },
    { transform: 'translate(-50%,-80%) scale(1)', opacity: 1, offset: 0.5 },
    { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 },
  ], { duration: 900, easing: 'ease-out' }).onfinish = () => f.remove();
}
function fxPulse(el, big) {
  if (!el || !FX.on()) return;
  el.animate([{ transform: 'scale(1)' }, { transform: `scale(${big ? 1.28 : 1.14}) rotate(${(Math.random() - 0.5) * 6}deg)` }, { transform: 'scale(1)' }], { duration: big ? 260 : 180, easing: 'ease-out' });
}
function fxShake(el, k = 1) {
  if (!el || !FX.on()) return;
  const a = 5 * k;
  el.animate([
    { transform: 'translate(0,0)' }, { transform: `translate(${-a}px,${a * 0.4}px)` }, { transform: `translate(${a}px,${-a * 0.3}px)` },
    { transform: `translate(${-a * 0.6}px,${-a * 0.4}px)` }, { transform: `translate(${a * 0.4}px,${a * 0.2}px)` }, { transform: 'translate(0,0)' },
  ], { duration: 320, easing: 'ease-out' });
}
// The cube squashes as you play it, then springs back.
function fxSquash(el) {
  if (!el || !FX.on()) return;
  el.animate([
    { transform: 'scale(1,1)' }, { transform: 'scale(1.07,.9) translateY(4%)', offset: 0.25 }, { transform: 'scale(.97,1.05)', offset: 0.55 },
    { transform: 'scale(1.01,.99)', offset: 0.8 }, { transform: 'scale(1,1)' },
  ], { duration: 460, easing: 'ease-out' });
}
// A card flies from where it was to where it lands (both screen rectangles), e.g. from the shop into your tray.
function fxFly(html, from, to, done) {
  if (!FX.on() || !from || !to) { if (done) done(); return; }
  const L = FX.layer();
  const w = document.createElement('div');
  w.className = 'fly';
  w.innerHTML = html;
  w.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
  L.appendChild(w);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const s = to.width / from.width;
  w.animate([
    { transform: 'translate(0,0) scale(1) rotate(0)' },
    { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 60}px) scale(${(1 + s) / 2 * 1.08}) rotate(-8deg)`, offset: 0.5 },
    { transform: `translate(${dx}px,${dy}px) scale(${s}) rotate(0)` },
  ], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { w.remove(); if (done) done(); };
}
// A big arcade banner across the middle of the screen. Tap to hurry it along. eat: that tap does nothing else (for the
// banners that end on a new screen, so the tap can't press a button that appears under the finger).
function fxBanner(text, sub, cls = '', ms = 1100, eat = false) {
  return new Promise(resolve => {
    const L = FX.layer();
    const b = document.createElement('div');
    b.className = 'banner ' + cls;
    b.innerHTML = `<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    L.appendChild(b);
    say(text + (sub ? '. ' + sub : ''));
    let gone = false;
    // A tap that hurries the banner along does only that: the click it makes doesn't reach the screen underneath.
    const end = e => {
      if (gone) return;
      gone = true;
      document.removeEventListener('pointerdown', end, true);
      if (eat && e && e.type === 'pointerdown') {
        const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
        document.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => document.removeEventListener('click', eat, true), 600);
      }
      b.remove();
      resolve();
    };
    document.addEventListener('pointerdown', end, true);
    if (!FX.on()) { setTimeout(end, Math.min(ms, 700)); return; }
    b.animate([
      { transform: 'translate(-50%,-50%) scale(2.4) rotate(-4deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(.94) rotate(-2deg)', opacity: 1, offset: 0.16 },
      { transform: 'translate(-50%,-50%) scale(1.04) rotate(-2deg)', opacity: 1, offset: 0.24 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(-2deg)', opacity: 1, offset: 0.82 },
      { transform: 'translate(-50%,-50%) scale(.9) rotate(-2deg)', opacity: 0 },
    ], { duration: ms, easing: 'ease-out' }).onfinish = end;
  });
}
function fxConfetti(n = 70) {
  if (!FX.on()) return;
  const L = FX.layer();
  const W = window.innerWidth, H = window.innerHeight;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'pxl';
    const s = 6 + Math.round(Math.random() * 5);
    p.style.cssText = `left:${Math.random() * W}px;top:-14px;width:${s}px;height:${s}px;background:${COLOURS[i % 6].hex}`;
    L.appendChild(p);
    const drift = (Math.random() - 0.5) * 160;
    p.animate([
      { transform: 'translate(0,0) rotate(0)' },
      { transform: `translate(${drift}px,${H + 30}px) rotate(${Math.random() * 720 - 360}deg)` },
    ], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.1,.6,1)' }).onfinish = () => p.remove();
  }
}
function fxCount(el, from, to, ms, sound) {
  if (!el) return;
  if (!ms || !FX.on()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  let last = -1;
  const step = now => {
    const t = clamp((now - t0) / ms, 0, 1);
    const v = from + (to - from) * (1 - Math.pow(1 - t, 3));
    el.textContent = fmt(v);
    const tick = Math.floor(t * 10);
    if (sound && tick !== last) { last = tick; sfx(sound, tick); }
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
