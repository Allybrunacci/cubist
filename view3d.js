/* Cubist — the cube on screen: drawn on a canvas, twisted with a swipe, turned by dragging beside it.
   The rules have already moved the stickers by the time a twist animates: the view starts the moving layer a
   quarter turn back and eases it home, so what you see always ends on the real state. */
'use strict';

const CUBIES = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
  if (!x && !y && !z) continue;
  CUBIES.push({ ph: [x, y, z], slots: SLOTS.filter(s => s.p[0] === x && s.p[1] === y && s.p[2] === z).map(s => s.i) });
}
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const veq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
function rotF(v, axis, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}
const ease = t => 1 - Math.pow(1 - t, 3);
const SYM_PATHS = {};
function symPath(name) {
  if (!SYM_PATHS[name]) {
    const s = SYM[name];
    SYM_PATHS[name] = { f: s.f ? new Path2D(s.f) : null, s: s.s ? new Path2D(s.s) : null, hole: s.hole, ink: !!s.ink };
  }
  return SYM_PATHS[name];
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

class CubeView {
  constructor(canvas, host) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.host = host;
    this.anim = null;
    this.peel = null;
    this.raf = 0;
    this.yaw = -26 * Math.PI / 180;
    this.pitch = 20 * Math.PI / 180;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.C = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
    this.bind();
    this.resize();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); }
  }
  destroy() { if (this.ro) this.ro.disconnect(); cancelAnimationFrame(this.raf); this.dead = true; }
  cam(v) { const C = this.C; return [C[0] * v[0] + C[1] * v[1] + C[2] * v[2], C[3] * v[0] + C[4] * v[1] + C[5] * v[2], C[6] * v[0] + C[7] * v[1] + C[8] * v[2]]; }
  // Screen position (device pixels) of a point, and screen vector of a direction.
  pt(v) { const c = this.cam(v); return [this.cx + c[0] * this.s, this.cy - c[1] * this.s]; }
  dirv(v) { const c = this.cam(v); return [c[0] * this.s, -c[1] * this.s]; }
  resize() {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
    this.w = this.cv.width; this.h = this.cv.height;
    // Leave room for the turn arrows above and below.
    const pad = clamp(r.height * 0.12, 20, 46) * this.dpr;
    this.s = Math.max(10, Math.min(this.w / 4.75, (this.h - pad * 2) / 4.3));
    this.cx = this.w / 2;
    this.cy = this.h / 2 - this.s * 0.06;
    this.draw();
  }
  animate(type, axis, layer, dir) {
    const fast = reducedMotion() ? 60 : (SET.fast ? 120 : 170);
    this.anim = { type, axis, layer, dir, t0: performance.now(), dur: type === 'turn' ? fast + 50 : fast };
    this.loop();
  }
  startPeel(old, dur) {
    this.peel = { old, t0: performance.now(), dur: reducedMotion() ? 80 : dur || 520 };
    this.loop();
  }
  loop() {
    if (this.raf || this.dead) return;
    const tick = now => {
      this.raf = 0;
      this.draw(now);
      if (this.anim || this.peel) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  draw(now = performance.now()) {
    const st = this.host.state();
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!st) return;
    // a soft shadow on the table
    ctx.save();
    ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? 'rgba(0,0,0,.35)' : 'rgba(45,82,65,.14)';
    ctx.beginPath(); ctx.ellipse(this.cx, this.cy + this.s * 2.25, this.s * 1.8, this.s * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    let ang = 0;
    const a = this.anim;
    if (a) {
      const t = clamp((now - a.t0) / a.dur, 0, 1);
      ang = -a.dir * (Math.PI / 2) * (1 - ease(t));
      if (t >= 1) { this.anim = null; ang = 0; }
    }
    const anim = this.anim;
    const M = st.orient;
    const items = CUBIES.map(cub => {
      const pv = matVec(M, cub.ph);
      const moving = anim && (anim.type === 'turn' || pv[anim.axis] === anim.layer);
      const rot = moving ? [anim.axis, ang] : null;
      const c = rot ? rotF(pv, rot[0], rot[1]) : pv;
      return { cub, pv, rot, depth: this.cam(c)[2], slab: anim && anim.type === 'twist' ? pv[anim.axis] : 0 };
    });
    if (anim && anim.type === 'twist') {
      const zAxis = this.C[6 + anim.axis];
      items.sort((p, q) => (p.slab * zAxis - q.slab * zAxis) || p.depth - q.depth);
    } else items.sort((p, q) => p.depth - q.depth);
    const front = new Set(viewFace(M, 'F'));
    const frontList = viewFace(M, 'F');
    this.peelT = this.peel ? clamp((now - this.peel.t0) / this.peel.dur, 0, 1) : null;
    for (const it of items) this.drawCubie(it, st, M, front, frontList);
    if (this.peel && this.peelT >= 1) { this.peel = null; if (this.host.peelDone) this.host.peelDone(); }
  }
  drawCubie(it, st, M, front, frontList) {
    const ctx = this.ctx;
    for (const n0 of AXES) {
      const n = it.rot ? rotF(n0, it.rot[0], it.rot[1]) : n0;
      if (this.cam(n)[2] <= 0.002) continue;
      const slot = it.cub.slots.find(si => veq(matVec(M, SLOTS[si].n), n0));
      // the face's own right and down, so symbols sit upright as on a real cube
      let right, up;
      if (slot != null) { const d = FACE_DEF[SLOTS[slot].f]; right = matVec(M, d.r); up = matVec(M, d.u); }
      else { const others = [0, 1, 2].filter(k => n0[k] === 0); right = [0, 0, 0]; right[others[0]] = 1; up = cross(n0, right); }
      if (it.rot) { right = rotF(right, it.rot[0], it.rot[1]); up = rotF(up, it.rot[0], it.rot[1]); }
      const centre = [0, 1, 2].map(k => it.pv[k] + 0.5 * n0[k]);
      const c = it.rot ? rotF(centre, it.rot[0], it.rot[1]) : centre;
      const o = this.pt(c), R2 = this.dirv(right), D2 = this.dirv(up).map(v => -v);
      ctx.setTransform(R2[0], R2[1], D2[0], D2[1], o[0], o[1]);
      // the cubie's body
      ctx.fillStyle = '#2A2420';
      roundRect(ctx, -0.5, -0.5, 1, 1, 0.1);
      ctx.fill();
      if (slot == null) continue;
      const id = st.cube[slot];
      const s = id == null ? null : st.coll[id];
      const cell = frontList.indexOf(slot);
      let scale = 1, alpha = 1, shown = s;
      if (this.peel && cell >= 0 && this.peel.old.has(cell)) {
        const t = this.peelT;
        if (t < 0.5) { shown = this.peel.old.get(cell); scale = 1 - t * 0.9; alpha = 1 - t * 2; }
        else { scale = 0.55 + (t - 0.5) * 0.9; alpha = (t - 0.5) * 2; }
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      if (scale !== 1) ctx.scale(scale, scale);
      this.drawSticker(shown, {
        hidden: st.mystic && !front.has(slot),
        hl: cell >= 0 && st.hl && st.hl.has(cell),
        sel: cell >= 0 && st.sel ? st.sel.indexOf(cell) : -1,
        snob: st.snob,
      });
      ctx.restore();
    }
  }
  drawSticker(s, o) {
    const ctx = this.ctx;
    const r = 0.13, w = 0.82;
    if (!s) {
      ctx.setLineDash([0.08, 0.07]);
      ctx.strokeStyle = 'rgba(236,237,232,.35)';
      ctx.lineWidth = 0.035;
      roundRect(ctx, -w / 2, -w / 2, w, w, r);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    let ci = s.c;
    if (o.snob && ci === o.snob[1]) ci = o.snob[0];
    const col = COLOURS[ci] || COLOURS[0];
    const k = o.hidden ? 'hidden' : s.k;
    roundRect(ctx, -w / 2, -w / 2, w, w, r);
    ctx.save();
    ctx.clip();
    if (k === 'wild') {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = COLOURS[i].hex;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 0.8, (i / 6) * Math.PI * 2 - Math.PI / 2, ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2); ctx.closePath(); ctx.fill();
      }
    } else {
      ctx.fillStyle = k === 'hidden' ? '#6E675F' : k === 'stone' ? STONE.hex : col.hex;
      ctx.fillRect(-0.5, -0.5, 1, 1);
    }
    const g = ctx.createLinearGradient(-0.4, -0.4, 0.3, 0.4);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.08)');
    ctx.fillStyle = g;
    ctx.fillRect(-0.5, -0.5, 1, 1);
    if (k === 'stone') {
      ctx.fillStyle = '#7E786F';
      for (const [x, y, rr] of [[-0.2, -0.16, 0.05], [0.16, 0.16, 0.06], [-0.22, 0.2, 0.03], [0.24, -0.06, 0.03]]) { ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); }
    }
    if (k === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.moveTo(-0.42, -0.1); ctx.lineTo(-0.1, -0.42); ctx.lineTo(0.12, -0.42); ctx.lineTo(-0.42, 0.12); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // the colour's symbol
    if (k !== 'hidden' && k !== 'stone') {
      const sym = symPath(k === 'wild' ? 'star' : col.sym);
      ctx.save();
      ctx.translate(-0.29, -0.29);
      ctx.scale(0.0058, 0.0058);
      ctx.globalAlpha *= k === 'wild' ? 1 : 0.8;
      const ink = k === 'wild' ? '#FFFFFF' : col.ink;
      if (sym.f) { ctx.fillStyle = ink; ctx.fill(sym.f); }
      if (sym.hole) { ctx.fillStyle = col.hex; ctx.beginPath(); ctx.arc(sym.hole[0], sym.hole[1], sym.hole[2], 0, 7); ctx.fill(); }
      if (sym.s) { const cut = sym.f && !sym.ink; ctx.strokeStyle = cut ? col.hex : ink; ctx.lineWidth = cut ? 5 : sym.f ? 6 : 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(sym.s); }
      ctx.restore();
    }
    if (k === 'gold') {
      ctx.strokeStyle = '#E7B43A'; ctx.lineWidth = 0.075;
      roundRect(ctx, -w / 2 + 0.04, -w / 2 + 0.04, w - 0.08, w - 0.08, r - 0.03); ctx.stroke();
      ctx.save(); ctx.translate(0.12, -0.42); ctx.scale(0.0032, 0.0032); ctx.fillStyle = '#FFF3C4'; ctx.fill(symPath('sparkle').f); ctx.restore();
    }
    if (k === 'glass') { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.035; roundRect(ctx, -w / 2 + 0.02, -w / 2 + 0.02, w - 0.04, w - 0.04, r); ctx.stroke(); }
    if (k === 'lucky' || k === 'echo') {
      ctx.save(); ctx.translate(0.2, 0.2);
      ctx.fillStyle = k === 'lucky' ? '#2F7A4F' : '#3D3550';
      ctx.beginPath(); ctx.arc(0, 0, 0.15, 0, 7); ctx.fill();
      ctx.scale(0.0028, 0.0028); ctx.translate(-50, -50);
      const sym = symPath(k === 'lucky' ? 'clover' : 'echo');
      const inkc = k === 'lucky' ? '#BFE8C8' : '#E6DDF7';
      if (sym.f) { ctx.fillStyle = inkc; ctx.fill(sym.f); }
      if (sym.s) { ctx.strokeStyle = inkc; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.stroke(sym.s); }
      ctx.restore();
    }
    if (o.hl) {
      ctx.strokeStyle = '#FFC94D'; ctx.lineWidth = 0.075;
      ctx.shadowColor = 'rgba(255,190,60,.9)'; ctx.shadowBlur = 10 * this.dpr;
      roundRect(ctx, -w / 2 - 0.02, -w / 2 - 0.02, w + 0.04, w + 0.04, r + 0.02); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (o.sel >= 0) {
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.08; ctx.setLineDash([0.1, 0.07]);
      roundRect(ctx, -w / 2 - 0.03, -w / 2 - 0.03, w + 0.06, w + 0.06, r + 0.03); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#E28F01'; ctx.beginPath(); ctx.arc(-0.3, -0.3, 0.14, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(-0.3, -0.29); ctx.scale(0.01, 0.01);
      ctx.fillStyle = '#2B1800'; ctx.font = '700 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(o.sel + 1), 0, 0);
      ctx.restore();
    }
  }
  // The stickers you can see, front-most first, for working out what a finger is on.
  hits() {
    const st = this.host.state();
    if (!st) return [];
    const M = st.orient;
    const out = [];
    for (const s of SLOTS) {
      const n = matVec(M, s.n);
      if (this.cam(n)[2] <= 0.05) continue;
      const pv = matVec(M, s.p);
      const d = FACE_DEF[s.f];
      const right = matVec(M, d.r), up = matVec(M, d.u);
      const centre = [0, 1, 2].map(k => pv[k] + 0.5 * n[k]);
      const o = this.pt(centre), R2 = this.dirv(right), D2 = this.dirv(up).map(v => -v);
      out.push({ slot: s.i, n, pv, o, R2, D2, depth: this.cam(centre)[2] });
    }
    return out.sort((a, b) => b.depth - a.depth);
  }
  hitAt(x, y) {
    const X = x * this.dpr, Y = y * this.dpr;
    for (const h of this.hits()) {
      const det = h.R2[0] * h.D2[1] - h.R2[1] * h.D2[0];
      const dx = X - h.o[0], dy = Y - h.o[1];
      const u = (dx * h.D2[1] - dy * h.D2[0]) / det, v = (h.R2[0] * dy - h.R2[1] * dx) / det;
      if (Math.abs(u) <= 0.5 && Math.abs(v) <= 0.5) return h;
    }
    return null;
  }
  // Centre of a front cell in page coordinates, for the score pop-ups.
  cellPoint(cell) {
    const st = this.host.state();
    if (!st) return null;
    const slot = viewFace(st.orient, 'F')[cell];
    const s = SLOTS[slot], M = st.orient;
    const pv = matVec(M, s.p), n = matVec(M, s.n);
    const p = this.pt([0, 1, 2].map(k => pv[k] + 0.5 * n[k]));
    const r = this.cv.getBoundingClientRect();
    return [r.left + p[0] / this.dpr, r.top + p[1] / this.dpr];
  }
  bind() {
    const cv = this.cv;
    cv.addEventListener('pointerdown', e => {
      if (this.ptr) return;
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), hit: this.hitAt(x, y), done: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      audio();
    });
    cv.addEventListener('pointermove', e => {
      const p = this.ptr;
      if (!p || p.id !== e.pointerId || p.done) return;
      const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
      if (Math.hypot(dx, dy) < 14) return;
      p.done = true;
      if (p.hit) this.swipe(p.hit, dx, dy); else this.drag(dx, dy);
    });
    const end = e => {
      const p = this.ptr;
      if (!p || p.id !== e.pointerId) return;
      this.ptr = null;
      if (!p.done && e.type === 'pointerup' && performance.now() - p.t0 < 700 && p.hit && this.host.onTap) this.host.onTap(p.hit);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }
  swipe(hit, dx, dy) {
    let best = null;
    for (let ax = 0; ax < 3; ax++) {
      if (hit.n[ax] !== 0) continue;
      for (const sg of [1, -1]) {
        const d = [0, 0, 0];
        d[ax] = sg;
        const s2 = this.dirv(d);
        const len = Math.hypot(s2[0], s2[1]) || 1;
        const score = (dx * s2[0] + dy * s2[1]) / len;
        if (!best || score > best.score) best = { d, score };
      }
    }
    const a = cross(hit.n, best.d);
    const axis = a.findIndex(v => v !== 0);
    this.host.onTwist(axis, hit.pv[axis], a[axis]);
  }
  drag(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) this.host.onTurn(1, dx > 0 ? 1 : -1);
    else this.host.onTurn(0, dy > 0 ? 1 : -1);
  }
}

// The cube laid flat, as you're holding it: top above the front, left, front, right and back across, bottom below.
const NET_POS = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
function drawNet(canvas, st, cssW, cssH, opts = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const cs = Math.floor(Math.min(cssW / 12, cssH / 9));
  const ox = (cssW - cs * 12) / 2, oy = (cssH - cs * 9) / 2;
  for (const f of FACES) {
    const [fx, fy] = NET_POS[f];
    const slots = viewFace(st.orient, f);
    const hidden = st.mystic && f !== 'F';
    slots.forEach((slot, i) => {
      const id = st.cube[slot];
      const s = id == null ? null : st.coll[id];
      const x = ox + (fx * 3 + (i % 3)) * cs, y = oy + (fy * 3 + Math.floor(i / 3)) * cs;
      ctx.fillStyle = '#2A2420';
      ctx.fillRect(x, y, cs, cs);
      let ci = s ? s.c : 0;
      if (s && st.snob && ci === st.snob[1]) ci = st.snob[0];
      ctx.fillStyle = !s ? '#2A2420' : hidden ? '#6E675F' : s.k === 'stone' ? STONE.hex : s.k === 'wild' ? '#FFFFFF' : COLOURS[ci].hex;
      const pad = Math.max(0.5, cs * 0.08);
      ctx.fillRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2);
      if (s && !hidden && s.k === 'wild') { ctx.fillStyle = COLOURS[5].hex; ctx.fillRect(x + cs / 2, y + pad, cs / 2 - pad, cs - pad * 2); }
      if (opts.symbols && s && !hidden && s.k !== 'stone' && cs >= 18) {
        const sym = symPath(s.k === 'wild' ? 'star' : COLOURS[ci].sym);
        ctx.save(); ctx.translate(x + cs * 0.2, y + cs * 0.2); ctx.scale(cs * 0.006, cs * 0.006);
        const ink = s.k === 'wild' ? '#2A2420' : COLOURS[ci].ink;
        if (sym.f) { ctx.fillStyle = ink; ctx.globalAlpha = 0.75; ctx.fill(sym.f); }
        if (sym.s) { const cut = sym.f && !sym.ink; ctx.strokeStyle = cut ? COLOURS[ci].hex : ink; ctx.lineWidth = cut ? 5 : sym.f ? 6 : 9; ctx.lineCap = 'round'; ctx.stroke(sym.s); }
        ctx.restore();
        if (s.k !== 'plain') { ctx.fillStyle = s.k === 'gold' ? '#E7B43A' : s.k === 'glass' ? '#FFFFFF' : s.k === 'lucky' ? '#2F7A4F' : '#3D3550'; ctx.beginPath(); ctx.arc(x + cs * 0.78, y + cs * 0.78, cs * 0.13, 0, 7); ctx.fill(); }
      }
    });
    if (f === 'F') { ctx.strokeStyle = '#E28F01'; ctx.lineWidth = Math.max(1.5, cs * 0.12); ctx.strokeRect(ox + fx * 3 * cs, oy + fy * 3 * cs, cs * 3, cs * 3); }
    if (opts.labels) {
      const label = { U: 'Top', L: 'Left', F: 'Front', R: 'Right', B: 'Back', D: 'Bottom' }[f];
      const fs = Math.max(10, Math.round(cs * 0.4));
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      const tw = ctx.measureText(label).width;
      const lx = ox + fx * 3 * cs + 3, ly = oy + fy * 3 * cs + 3;
      ctx.fillStyle = 'rgba(20,20,18,.72)';
      roundRect(ctx, lx, ly, tw + 10, fs + 6, 5); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(label, lx + 5, ly + 3);
    }
  }
}
