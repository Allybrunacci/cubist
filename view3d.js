/* Cubist — the cube on screen, drawn on a canvas. Drag a row or column and it follows your finger, then springs
   into place; drag beside the cube and the whole cube turns with you and snaps to the nearest face. Idle, it sways a
   little, like a real cube in your hand. The rules move the stickers the moment a twist counts: the view then starts
   the moving layer where your finger left it and springs it home, so what you see always ends on the real state. */
'use strict';

// The cubies you can see on a cube of size N (the ones hidden inside are left out), each with its sticker places.
const CUBIES_BY = {};
function cubiesFor(N = 3) {
  if (CUBIES_BY[N]) return CUBIES_BY[N];
  const g = geom(N), L = g.layers, h = g.h, out = [];
  for (const x of L) for (const y of L) for (const z of L) {
    if (Math.abs(x) < h && Math.abs(y) < h && Math.abs(z) < h) continue;
    out.push({ ph: [x, y, z], slots: g.SLOTS.filter(s => s.p[0] === x && s.p[1] === y && s.p[2] === z).map(s => s.i) });
  }
  return (CUBIES_BY[N] = out);
}
const CUBIES = cubiesFor(3);
const stateN = st => st.N || sizeOf(st.cube);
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
// A turn about any axis k (a unit vector), for a popped cubie spinning in your fingers.
function rotAxis(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), d = (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) * (1 - c);
  const x = cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
}
const ease = t => 1 - Math.pow(1 - t, 3);
// A twist settles like a real cube: it swings a little past the turn and springs back.
const spring = t => (t >= 1 ? 1 : 1 - Math.exp(-8 * t) * Math.cos(10 * t));
const QUARTER = Math.PI / 2;
// Light from the upper left, a little in front.
const LIGHT = (() => { const v = [-0.45, 0.6, 0.66], l = Math.hypot(v[0], v[1], v[2]); return v.map(x => x / l); })();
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
  // opts.idle: sway gently while nobody's touching it. opts.practice: the title screen's cube, a real one to twist and
  // solve; it spins on its own (opts.spinning) until you touch it.
  constructor(canvas, host, opts = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.host = host;
    this.opts = opts;
    this.shadow = 'rgba(0,0,0,.34)';
    this.anim = null;
    this.live = null;
    this.peel = null;
    this.raf = 0;
    this.yaw = -26 * Math.PI / 180;
    this.pitch = 20 * Math.PI / 180;
    this.tilt = [0, 0];
    this.spin = 0;
    this.boost = 0;
    this.spinning = !!opts.practice && !!opts.spinning;
    this.camera();
    this.bind();
    this.resize();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); }
    if (opts.idle || opts.practice) this.startIdle();
  }
  destroy() { if (this.ro) this.ro.disconnect(); cancelAnimationFrame(this.raf); cancelAnimationFrame(this.idleRaf); this.dead = true; }
  // The camera: a three-quarter view, plus a small sway when idle and (on the title) a slow spin.
  camera() {
    const yw = this.yaw + this.tilt[0] + this.spin, pt = this.pitch + this.tilt[1];
    const cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
    this.C = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy];
  }
  setTilt(yw, pt) { this.tilt = [yw, pt]; this.camera(); this.draw(); }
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
    const pad = (this.opts.practice ? 6 : clamp(r.height * 0.12, 20, 46)) * this.dpr;
    // s3: pixels per cubie on a 3×3. A cube of another size fits the same space, so its cubies are 3/N as big.
    this.s3 = Math.max(10, Math.min(this.w / 4.75, (this.h - pad * 2) / 4.3));
    this.s = this.s3 * 3 / (this.N || 3);
    this.cx = this.w / 2;
    this.cy = this.h / 2 - this.s * 0.06;
    this.draw();
  }
  // Sway (and spin, on the title) at about 30 frames a second; nothing at all with less motion or when hidden.
  startIdle() {
    const t0 = performance.now();
    let last = t0;
    const step = now => {
      if (this.dead) return;
      this.idleRaf = requestAnimationFrame(step);
      if (document.hidden || reducedMotion()) {
        if (this.tilt[0] || this.tilt[1] || (this.opts.practice && this.spin)) { this.tilt = [0, 0]; if (this.opts.practice) this.settleSpin(true); this.camera(); this.draw(); }
        last = now;
        return;
      }
      if (now - last < 32) return;
      const dt = Math.min(64, now - last);
      last = now;
      const t = (now - t0) / 1000;
      this.tilt = [Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.63 + 1) * 0.03];
      if (this.opts.practice) {
        if (this.spinning && !this.ptr) { this.spin += dt * (0.00045 + this.boost); this.boost *= Math.pow(0.95, dt / 16); }
        else if (this.spin) { this.spin *= Math.pow(0.6, dt / 16); if (Math.abs(this.spin) < 0.002) this.spin = 0; }
      }
      this.camera();
      if (!this.raf) this.draw(now);
    };
    this.idleRaf = requestAnimationFrame(step);
  }
  // The practice cube's spin, folded into the way the cube faces you in whole quarter turns, so the picture doesn't
  // move. What's left eases away (all: goes at once), so a drag twists the way your finger goes.
  settleSpin(all) {
    const k = Math.round(this.spin / QUARTER);
    if (k && this.host.fold) this.host.fold(k);
    this.spin -= k * QUARTER;
    if (all) this.spin = 0;
    this.camera();
  }
  // Solved: a quick spin that slows to the gentle one.
  victorySpin() {
    if (!this.opts.practice || reducedMotion()) return;
    this.spinning = true;
    this.boost = 0.02;
  }
  // from: where the moving part starts, as an angle away from where it ends (the real state). Default: a quarter back.
  // o.dur and o.springy: a quicker, plainer move, for the moves of a finger trick.
  animate(type, axis, layer, dir, from, o = {}) {
    if (from == null) from = -dir * QUARTER;
    if (Math.abs(from) < 1e-4) { this.anim = null; this.draw(); return; }
    const rm = reducedMotion();
    const base = rm ? 60 : (SET.fast ? 120 : 170) * 2.4 + (type === 'turn' ? 90 : 0);
    const k = rm ? 1 : clamp(0.5 + 0.5 * Math.abs(from) / QUARTER, 0.5, 1.7);
    const dur = rm ? 60 : o.dur != null ? o.dur : base * k;
    this.anim = { type, axis, layer, from, t0: performance.now(), dur, springy: !rm && o.springy !== false };
    this.loop();
  }
  // A popped cubie turning in your fingers: n is how many stickers it has (3 for a corner, 2 for an edge).
  popSpin(n) {
    if (reducedMotion()) { this.draw(); return; }
    this.spinAnim = { t0: performance.now(), dur: 300, from: n === 3 ? -Math.PI * 2 / 3 : -Math.PI };
    this.loop();
  }
  // Twist a layer: with a finger it starts from where the finger let go (phi), and can be more than one quarter.
  // The host hears which quarter of the gesture each one is (k), and can stop the rest by refusing one.
  commitTwist(axis, layer, dir, phi = 0, n = 1) {
    let turned = 0;
    for (let k = 0; k < n; k++) {
      const res = this.host.onTwist && this.host.onTwist(axis, layer, dir, k);
      if (!res || !res.ok) break;
      turned += res.dir;
    }
    this.animate('twist', axis, layer, 0, phi - turned * QUARTER);
    return turned;
  }
  commitTurn(axis, q, phi = 0) {
    let n = 0;
    const s = Math.sign(q);
    for (let k = 0; k < Math.abs(q); k++) { if (this.host.onTurn && this.host.onTurn(axis, s)) n += s; else break; }
    if (n) sfx('turn');
    this.animate('turn', axis, 'all', 0, phi - n * QUARTER);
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
      if (this.anim || this.peel || this.spinAnim) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  // A cube of another size: same space on screen, so smaller or bigger cubies.
  sizeTo(N) {
    if (this.N === N) return;
    this.N = N;
    if (this.s3) this.s = this.s3 * 3 / N;
  }
  draw(now = performance.now()) {
    const st = this.host.state();
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!st) return;
    const N = stateN(st);
    this.sizeTo(N);
    // a soft shadow on the mat
    if (this.shadow) {
      ctx.save();
      ctx.fillStyle = this.shadow;
      const s3 = this.s3 || this.s;
      ctx.beginPath(); ctx.ellipse(this.cx, this.cy + s3 * 2.25, s3 * 1.8, s3 * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // What's moving: a finger dragging, or a twist or turn springing home.
    let mov = this.live;
    if (!mov && this.anim) {
      const a = this.anim;
      const t = clamp((now - a.t0) / a.dur, 0, 1);
      if (t >= 1) this.anim = null;
      else mov = { type: a.type, axis: a.axis, layer: a.layer, ang: a.from * (1 - (a.springy ? spring(t) : ease(t))) };
    }
    const M = st.orient;
    // A popped cubie floats out from its place, bobbing a little, and spins when you turn it.
    const pop = st.pop || null;
    const popSet = pop ? new Set(pop.slots) : null;
    const popAt = pop ? popPlaced(pop) : null;
    let spinAng = 0;
    if (this.spinAnim) {
      const t = clamp((now - this.spinAnim.t0) / this.spinAnim.dur, 0, 1);
      spinAng = this.spinAnim.from * (1 - ease(t));
      if (t >= 1) this.spinAnim = null;
    }
    const bob = pop && !reducedMotion() ? Math.sin(now / 420) * 0.06 : 0;
    const items = cubiesFor(N).map(cub => {
      const pv = matVec(M, cub.ph);
      if (popSet && cub.slots.some(s => popSet.has(s))) {
        // out from its place, and towards you, so it's never hidden behind the cube
        const len = Math.hypot(pv[0], pv[1], pv[2]) || 1;
        const k = pv.map(v => v / len);
        const C = this.C, fl = Math.hypot(C[6], C[7], C[8]) || 1;
        const fw = [C[6] / fl, C[7] / fl, C[8] / fl];
        const pf = pv.map((v, i) => v + k[i] * (0.55 + bob) + fw[i] * 0.55);
        const turning = mov && mov.type === 'turn' ? [mov.axis, mov.ang] : null;
        const pc = turning ? rotF(pf, turning[0], turning[1]) : pf;
        return { cub, pv: pf, rot: turning, spin: { k, ang: spinAng }, ids: popAt, depth: this.cam(pc)[2], slab: 0 };
      }
      const moving = mov && (mov.type === 'turn' || pv[mov.axis] === mov.layer);
      const rot = moving ? [mov.axis, mov.ang] : null;
      const c = rot ? rotF(pv, rot[0], rot[1]) : pv;
      return { cub, pv, rot, depth: this.cam(c)[2], slab: mov && mov.type === 'twist' ? pv[mov.axis] : 0 };
    });
    if (mov && mov.type === 'twist') {
      const zAxis = this.C[6 + mov.axis];
      items.sort((p, q) => (p.slab * zAxis - q.slab * zAxis) || p.depth - q.depth);
    } else items.sort((p, q) => p.depth - q.depth);
    const frontList = viewFace(M, 'F', N);
    const front = new Set(frontList);
    this.G = geom(N);
    this.body = typeof bodyStyle === 'function' ? bodyStyle() : { id: 'black', c: '#111111' };
    this.peelT = this.peel ? clamp((now - this.peel.t0) / this.peel.dur, 0, 1) : null;
    for (const it of items) this.drawCubie(it, st, M, front, frontList);
    if (this.peel && this.peelT >= 1) { this.peel = null; if (this.host.peelDone) this.host.peelDone(); }
  }
  drawCubie(it, st, M, front, frontList) {
    const ctx = this.ctx;
    const rSpin = it.spin && it.spin.ang ? v => rotAxis(v, it.spin.k, it.spin.ang) : v => v;
    const rTurn = it.rot ? v => rotF(v, it.rot[0], it.rot[1]) : v => v;
    for (const n0 of AXES) {
      const n = rTurn(rSpin(n0));
      if (this.cam(n)[2] <= 0.002) continue;
      const SL = this.G.SLOTS;
      const slot = it.cub.slots.find(si => veq(matVec(M, SL[si].n), n0));
      // the face's own right and down, so symbols sit upright as on a real cube
      let right, up;
      if (slot != null) { const d = FACE_DEF[SL[slot].f]; right = matVec(M, d.r); up = matVec(M, d.u); }
      else { const others = [0, 1, 2].filter(k => n0[k] === 0); right = [0, 0, 0]; right[others[0]] = 1; up = cross(n0, right); }
      right = rTurn(rSpin(right)); up = rTurn(rSpin(up));
      const h = rSpin([n0[0] * 0.5, n0[1] * 0.5, n0[2] * 0.5]);
      const c = rTurn([it.pv[0] + h[0], it.pv[1] + h[1], it.pv[2] + h[2]]);
      const o = this.pt(c), R2 = this.dirv(right), D2 = this.dirv(up).map(v => -v);
      ctx.setTransform(R2[0], R2[1], D2[0], D2[1], o[0], o[1]);
      // Light from the upper left, in front: faces turned away are darker, like a real cube on a table.
      const nc = this.cam(n);
      const lit = Math.max(0, nc[0] * LIGHT[0] + nc[1] * LIGHT[1] + nc[2] * LIGHT[2]);
      const shade = 0.42 * (1 - lit);
      // the cubie's plastic body (black unless you've picked another style), with a faint sheen on its edge
      const body = this.body || { id: 'black', c: '#111111' };
      ctx.fillStyle = body.c;
      roundRect(ctx, -0.5, -0.5, 1, 1, 0.09);
      ctx.fill();
      if (body.id === 'carbon') {
        ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.06)';
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) ctx.fillRect(-0.5 + i / 6, -0.5 + j / 6, 1 / 6, 1 / 6);
        ctx.restore();
      }
      if (body.id !== 'black' && shade > 0.01) { ctx.fillStyle = `rgba(0,0,0,${(shade * 0.9).toFixed(3)})`; roundRect(ctx, -0.5, -0.5, 1, 1, 0.09); ctx.fill(); }
      ctx.strokeStyle = `rgba(255,255,255,${(0.05 + (body.id === 'gold' ? 0.2 : 0.07) * lit).toFixed(3)})`;
      ctx.lineWidth = 0.025;
      roundRect(ctx, -0.475, -0.475, 0.95, 0.95, 0.08);
      ctx.stroke();
      if (slot == null) continue;
      const id = it.ids ? it.ids[slot] : st.cube[slot];
      const s = id == null ? null : st.coll[id];
      const cell = it.ids ? -1 : frontList.indexOf(slot);
      let scale = 1, alpha = 1, shown = s;
      if (this.peel && cell >= 0 && this.peel.old.has(cell)) {
        const t = this.peelT;
        if (t < 0.5) { shown = this.peel.old.get(cell); scale = 1 - t * 0.9; alpha = 1 - t * 2; }
        else { const u = (t - 0.5) * 2; scale = 0.55 + 0.45 * spring(u); alpha = u; }
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      if (scale !== 1) ctx.scale(scale, scale);
      const hlOn = cell >= 0 && st.hl && st.hl.size > 0;
      this.drawSticker(shown, {
        hidden: st.mystic && !front.has(slot),
        hl: hlOn && st.hl.has(cell),
        dim: hlOn && !st.hl.has(cell) ? 0.3 : 0,
        sel: cell >= 0 && st.sel ? st.sel.indexOf(cell) : -1,
        snob: st.snob,
        shade,
      });
      ctx.restore();
    }
  }
  drawSticker(s, o) {
    const ctx = this.ctx;
    const bodyId = (this.body && this.body.id) || 'black';
    // a stickerless cube is all coloured plastic: its "stickers" fill the face
    const r = bodyId === 'stickerless' ? 0.1 : 0.09, w = bodyId === 'stickerless' ? 0.97 : 0.86;
    if (!s) {
      ctx.setLineDash([0.08, 0.07]);
      ctx.strokeStyle = bodyId === 'white' || bodyId === 'gold' ? 'rgba(0,0,0,.4)' : 'rgba(255,255,255,.32)';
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
      ctx.fillStyle = k === 'hidden' ? '#4A4A48' : k === 'stone' ? STONE.hex : col.hex;
      ctx.fillRect(-0.5, -0.5, 1, 1);
    }
    const fin = k === 'hidden' ? null : s.f;
    if (fin === 'carbon') {
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2 === 0) ctx.fillRect(-0.48 + i * 0.12, -0.48 + j * 0.12, 0.12, 0.12);
    }
    // a glossy sticker: a soft sheen across the top (matte ones have none)
    if (fin !== 'matte') {
      const g = ctx.createLinearGradient(-0.43, -0.43, 0.2, 0.43);
      g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(0.42, 'rgba(255,255,255,.06)'); g.addColorStop(0.43, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.06)');
      ctx.fillStyle = g;
      ctx.fillRect(-0.5, -0.5, 1, 1);
    }
    if (fin === 'glitter') {
      for (const [x, y, c] of [[-0.26, -0.22, '#FFFFFF'], [-0.04, -0.32, '#FFE58A'], [0.2, -0.16, '#FFFFFF'], [-0.18, 0.04, '#FFE58A'], [0.08, 0.12, '#FFFFFF'], [0.24, 0.26, '#FFE58A'], [-0.26, 0.28, '#FFFFFF'], [0.0, -0.1, '#FFFFFF']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 0.032, 0, 7); ctx.fill();
      }
    }
    if (o.shade) { ctx.fillStyle = `rgba(0,0,0,${o.shade.toFixed(3)})`; ctx.fillRect(-0.5, -0.5, 1, 1); }
    if (k === 'stone') {
      ctx.fillStyle = '#77746E';
      for (const [x, y, rr] of [[-0.2, -0.16, 0.05], [0.16, 0.16, 0.06], [-0.22, 0.2, 0.03], [0.24, -0.06, 0.03]]) { ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); }
    }
    if (k === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.moveTo(-0.42, -0.1); ctx.lineTo(-0.1, -0.42); ctx.lineTo(0.12, -0.42); ctx.lineTo(-0.42, 0.12); ctx.closePath(); ctx.fill();
    }
    if (o.dim) { ctx.fillStyle = `rgba(0,0,0,${o.dim})`; ctx.fillRect(-0.5, -0.5, 1, 1); }
    ctx.restore();
    // the colour's symbol, if you've switched symbols on (a wild sticker always shows its star)
    if (k !== 'hidden' && k !== 'stone' && (k === 'wild' || SET.symbols)) {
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
    if (fin === 'neon') {
      ctx.save();
      ctx.strokeStyle = '#5CF9FF'; ctx.lineWidth = 0.05;
      ctx.shadowColor = 'rgba(92,249,255,.95)'; ctx.shadowBlur = 8 * this.dpr;
      roundRect(ctx, -w / 2 + 0.03, -w / 2 + 0.03, w - 0.06, w - 0.06, r); ctx.stroke();
      ctx.restore();
    }
    if (fin === 'matte') {
      ctx.fillStyle = '#1A1A1A'; ctx.beginPath(); ctx.arc(-0.27, 0.27, 0.085, 0, 7); ctx.fill();
      ctx.fillStyle = '#9A9A9A'; ctx.beginPath(); ctx.arc(-0.295, 0.245, 0.028, 0, 7); ctx.fill();
    }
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
      ctx.fillStyle = '#FFC93D'; ctx.beginPath(); ctx.arc(-0.3, -0.3, 0.14, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0B0D10'; ctx.lineWidth = 0.03; ctx.stroke();
      ctx.save(); ctx.translate(-0.3, -0.29); ctx.scale(0.01, 0.01);
      ctx.fillStyle = '#1A1200'; ctx.font = '700 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
    this.sizeTo(stateN(st));
    for (const s of geom(stateN(st)).SLOTS) {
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
    const N = stateN(st);
    this.sizeTo(N);
    const slot = viewFace(st.orient, 'F', N)[cell];
    const s = geom(N).SLOTS[slot], M = st.orient;
    if (!s) return null;
    const pv = matVec(M, s.p), n = matVec(M, s.n);
    const p = this.pt([0, 1, 2].map(k => pv[k] + 0.5 * n[k]));
    const r = this.cv.getBoundingClientRect();
    return [r.left + p[0] / this.dpr, r.top + p[1] / this.dpr];
  }
  /* ---------- fingers ---------- */
  bind() {
    const cv = this.cv;
    cv.addEventListener('pointerdown', e => {
      if (this.ptr) return;
      if (this.opts.practice) { this.spinning = false; this.boost = 0; this.settleSpin(false); }
      const r = cv.getBoundingClientRect();
      const now = performance.now();
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, hit: this.hitAt(e.clientX - r.left, e.clientY - r.top), mode: null, hist: [[now, e.clientX, e.clientY]] };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      audio();
    });
    cv.addEventListener('pointermove', e => {
      const p = this.ptr;
      if (!p || p.id !== e.pointerId) return;
      p.hist.push([performance.now(), e.clientX, e.clientY]);
      if (p.hist.length > 10) p.hist.shift();
      const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
      if (!p.mode) {
        if (Math.hypot(dx, dy) < 10) return;
        if (this.host.dragOk && !this.host.dragOk()) { p.mode = 'none'; if (this.host.refuse) this.host.refuse(); return; }
        if (this.spin) { this.spin = 0; this.camera(); }
        p.mode = p.hit ? this.grabLayer(p, dx, dy) : this.grabCube(p, dx, dy);
        this.anim = null;
      }
      if (p.mode !== 'none') this.follow(p, dx, dy);
    });
    const end = e => {
      const p = this.ptr;
      if (!p || p.id !== e.pointerId) return;
      this.ptr = null;
      if (!p.mode) { if (e.type === 'pointerup' && performance.now() - p.t0 < 700 && p.hit && this.host.onTap) this.host.onTap(p.hit); return; }
      if (p.mode !== 'none') this.letGo(p, e.type === 'pointercancel');
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }
  // A finger on a sticker: the row or column across the way it's moving.
  grabLayer(p, dx, dy) {
    const hit = p.hit;
    let best = null;
    for (let ax = 0; ax < 3; ax++) {
      if (hit.n[ax] !== 0) continue;
      for (const sg of [1, -1]) {
        const d = [0, 0, 0];
        d[ax] = sg;
        const s2 = this.dirv(d);
        const len = Math.hypot(s2[0], s2[1]) || 1;
        const score = (dx * s2[0] + dy * s2[1]) / len;
        if (!best || score > best.score) best = { d, score, u: [s2[0] / len, s2[1] / len], len };
      }
    }
    const a = cross(hit.n, best.d);
    p.axis = a.findIndex(v => v !== 0);
    p.layer = hit.pv[p.axis];
    p.sign = a[p.axis];
    p.u = best.u;
    // a quarter turn is about two stickers' travel under your finger
    p.lq = (best.len / this.dpr) * 2.1;
    p.block = this.host.blocked ? this.host.blocked(p.axis, p.layer) : '';
    return 'layer';
  }
  // A finger beside the cube: the whole cube, left and right or up and down.
  grabCube(p, dx, dy) {
    const across = Math.abs(dx) > Math.abs(dy);
    p.axis = across ? 1 : 0;
    p.u = across ? [1, 0] : [0, 1];
    p.sign = 1;
    p.lq = ((this.s3 || this.s) / this.dpr) * 3;
    return 'cube';
  }
  follow(p, dx, dy) {
    const L = dx * p.u[0] + dy * p.u[1];
    let ang = (L / p.lq) * QUARTER * p.sign;
    if (p.mode === 'layer') {
      // a layer that can't turn only gives a little
      if (p.block) ang = 0.14 * Math.tanh(ang / 0.14);
      ang = clamp(ang, -Math.PI, Math.PI);
      this.live = { type: 'twist', axis: p.axis, layer: p.layer, ang };
    } else this.live = { type: 'turn', axis: p.axis, layer: 'all', ang: clamp(ang, -Math.PI, Math.PI) };
    if (!this.raf) this.draw();
  }
  letGo(p, cancelled) {
    const live = this.live;
    this.live = null;
    if (!live) return;
    // how fast the finger was going along its line, over the last tenth of a second or so
    const h = p.hist, last = h[h.length - 1];
    let first = h[0];
    for (const q of h) if (last[0] - q[0] <= 100) { first = q; break; }
    const dt = Math.max(1, last[0] - first[0]);
    const v = (((last[1] - first[1]) * p.u[0] + (last[2] - first[2]) * p.u[1]) / dt) / p.lq * QUARTER * p.sign;
    let q = Math.round(live.ang / QUARTER);
    if (!q && (Math.abs(live.ang) > QUARTER * 0.28 || (Math.abs(v) > 0.004 && Math.sign(v) === Math.sign(live.ang) && Math.abs(live.ang) > 0.05))) q = Math.sign(live.ang);
    if (cancelled) q = 0;
    q = clamp(q, -2, 2);
    if (p.mode === 'layer') {
      if (p.block || !q) {
        if (p.block && Math.abs(live.ang) > 0.05 && !cancelled && this.host.onTwist) this.host.onTwist(p.axis, p.layer, Math.sign(live.ang));
        this.animate('twist', p.axis, p.layer, 0, live.ang);
        return;
      }
      this.commitTwist(p.axis, p.layer, Math.sign(q), live.ang, Math.abs(q));
    } else this.commitTurn(p.axis, q, live.ang);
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
  const N = stateN(st);
  const cs = Math.max(1, Math.floor(Math.min(cssW / (4 * N), cssH / (3 * N))));
  const ox = (cssW - cs * 4 * N) / 2, oy = (cssH - cs * 3 * N) / 2;
  for (const f of FACES) {
    const [fx, fy] = NET_POS[f];
    const slots = viewFace(st.orient, f, N);
    const hidden = st.mystic && f !== 'F';
    slots.forEach((slot, i) => {
      const id = st.cube[slot];
      const s = id == null ? null : st.coll[id];
      const x = ox + (fx * N + (i % N)) * cs, y = oy + (fy * N + Math.floor(i / N)) * cs;
      ctx.fillStyle = '#0B0D10';
      ctx.fillRect(x, y, cs, cs);
      let ci = s ? s.c : 0;
      if (s && st.snob && ci === st.snob[1]) ci = st.snob[0];
      ctx.fillStyle = !s ? '#0B0D10' : hidden ? '#4A525C' : s.k === 'stone' ? STONE.hex : s.k === 'wild' ? '#FFFFFF' : COLOURS[ci].hex;
      const pad = Math.max(0.5, cs * 0.08);
      ctx.fillRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2);
      if (s && !hidden && s.k === 'wild') { ctx.fillStyle = COLOURS[5].hex; ctx.fillRect(x + cs / 2, y + pad, cs / 2 - pad, cs - pad * 2); }
      if (opts.symbols && s && !hidden && s.k !== 'stone' && cs >= 18) {
        const sym = symPath(s.k === 'wild' ? 'star' : COLOURS[ci].sym);
        ctx.save(); ctx.translate(x + cs * 0.2, y + cs * 0.2); ctx.scale(cs * 0.006, cs * 0.006);
        const ink = s.k === 'wild' ? '#0B0D10' : COLOURS[ci].ink;
        if (sym.f) { ctx.fillStyle = ink; ctx.globalAlpha = 0.75; ctx.fill(sym.f); }
        if (sym.s) { const cut = sym.f && !sym.ink; ctx.strokeStyle = cut ? COLOURS[ci].hex : ink; ctx.lineWidth = cut ? 5 : sym.f ? 6 : 9; ctx.lineCap = 'round'; ctx.stroke(sym.s); }
        ctx.restore();
        if (s.k !== 'plain') { ctx.fillStyle = s.k === 'gold' ? '#E7B43A' : s.k === 'glass' ? '#FFFFFF' : s.k === 'lucky' ? '#2F7A4F' : '#3D3550'; ctx.beginPath(); ctx.arc(x + cs * 0.78, y + cs * 0.78, cs * 0.13, 0, 7); ctx.fill(); }
      }
    });
    if (f === 'F') { ctx.strokeStyle = '#FFD400'; ctx.lineWidth = Math.max(1.5, cs * 0.12); ctx.strokeRect(ox + fx * N * cs, oy + fy * N * cs, cs * N, cs * N); }
    if (opts.labels) {
      const label = { U: 'Top', L: 'Left', F: 'Front', R: 'Right', B: 'Back', D: 'Bottom' }[f];
      const fs = Math.max(10, Math.round(cs * N * 0.13));
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      const tw = ctx.measureText(label).width;
      const lx = ox + fx * N * cs + 3, ly = oy + fy * N * cs + 3;
      ctx.fillStyle = 'rgba(11,13,16,.78)';
      roundRect(ctx, lx, ly, tw + 10, fs + 6, 5); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(label, lx + 5, ly + 3);
    }
  }
}
