/* Cubist — the screens: home, a new run, each exhibition, the game, cashing out, the shop, packs, the end of a run,
   the collection book, how to play and settings. */
'use strict';

const UI = { screen: 'home', view: null, busy: false, skip: false, tool: null, sel: [], hl: new Set(), frozen: null, bookTab: 'charms', newCube: 'classic', coach: null };
const EX_NAMES = ['The Corner Café', 'The Library Wall', 'The Pop-up Studio', 'The Regional Gallery', 'The Harbour Biennale', 'The Retrospective', 'The National Museum', 'The Grand Salon'];
const exName = ex => (ex <= EXHIBITIONS ? EX_NAMES[ex - 1] : `Encore No. ${ex - EXHIBITIONS}`);
const exLabel = ex => (ex <= EXHIBITIONS ? `Exhibition ${ex} of ${EXHIBITIONS}` : `Encore exhibition ${ex - EXHIBITIONS}`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const money = v => `<span class="money" aria-label="$${v}">${icon('coin')}<span class="num">${v}</span></span>`;
const shortVal = v => String(v).replace(/ (mult|points)$/, '');
function mini(pid, cells) {
  const P = PAT[pid];
  const on = new Set(cells || P.cells);
  const two = pid === 'checker' ? new Set(EDGE_CELLS) : new Set();
  return `<span class="mini" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<i class="${two.has(i) ? 'two' : on.has(i) ? 'on' : ''}"></i>`).join('')}</span>`;
}
const lvl = pid => (RUN && RUN.levels[pid]) || 1;
function pinHtml(inst) {
  const d = CHARM[inst.id];
  const v = d.val ? d.val(inst) : '';
  return `<button type="button" class="pin r${d.rarity}" data-act="charm" data-uid="${inst.uid}" aria-label="${esc(d.name)}${v ? `, ${esc(v)}` : ''}"><span aria-hidden="true">${d.icon}</span>${v ? `<span class="val">${esc(shortVal(v))}</span>` : ''}</button>`;
}
const toolPin = inst => { const t = TOOL[inst.id]; return `<button type="button" class="pin tool${UI.tool === inst.uid ? ' armed' : ''}" data-act="tool" data-uid="${inst.uid}" aria-label="${esc(t.name)}"><span aria-hidden="true">${t.icon}</span></button>`; };
function trayHtml() {
  const cs = charmSlots(RUN), ts = toolSlots(RUN);
  const freeC = cs - RUN.charms.length, freeT = ts - RUN.tools.length;
  let h = RUN.charms.map(pinHtml).join('');
  if (freeC > 0) h += RUN.charms.length ? `<span class="pin empty" role="img" aria-label="${plural(freeC, 'free charm slot')}"><span aria-hidden="true">+${freeC}</span></span>` : `<span class="slot-note">${plural(cs, 'charm slot')}</span>`;
  h += '<span class="sep" aria-hidden="true"></span>';
  h += RUN.tools.map(toolPin).join('');
  if (freeT > 0) h += RUN.tools.length ? `<span class="pin empty tool" role="img" aria-label="${plural(freeT, 'free tool slot')}"><span aria-hidden="true">+${freeT}</span></span>` : `<span class="slot-note tool">${plural(ts, 'tool slot')}</span>`;
  return `<div class="tray" id="tray" aria-label="Your charms and tools">${h}</div>`;
}
const topBar = (title, sub) => `<div class="g-top"><button type="button" class="icon-btn" data-act="menu" aria-label="Menu">${icon('menu')}</button><div class="g-where"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${money(RUN ? RUN.coins : 0)}</div>`;

/* ---------- which screen ---------- */
function render() {
  closeCoach();
  if (UI.view && !$('#cube')) { UI.view.destroy(); UI.view = null; }
  const app = $('#app');
  if (UI.screen === 'run' && !RUN) UI.screen = 'home';
  let html = '';
  if (UI.screen === 'home') html = scrHome();
  else if (UI.screen === 'new') html = scrNew();
  else if (UI.screen === 'book') html = scrBook();
  else {
    const p = RUN.phase;
    html = p === 'intro' ? scrIntro() : p === 'round' ? scrGame() : p === 'cashout' ? scrCash() : p === 'shop' ? scrShop() : p === 'over' ? scrOver() : scrWon();
  }
  if (UI.view) { UI.view.destroy(); UI.view = null; }
  app.innerHTML = html;
  window.scrollTo(0, 0);
  if (UI.screen === 'run' && RUN.phase === 'round') mountGame();
  if (UI.screen === 'run' && RUN.phase === 'shop') { mountPack(); coachLater('shop', '.shelf', 'Charms change the rules', 'You can hold 5 at a time. Tap anything to read it before you buy.'); }
  saveSoon();
}
function go(screen) { UI.screen = screen; render(); }

/* ---------- home ---------- */
function scrHome() {
  const st = META.runs ? `Runs ${META.runs} · Wins ${META.wins} · Best exhibition ${Math.min(META.bestEx, 99)}${META.bestPlay ? ` · Best play ${fmt(META.bestPlay)}` : ''}` : 'Twist the cube. Paint patterns. Win over the critics.';
  return `<div class="home">
    <div class="art">${ART.hero()}</div>
    <h1>Cubist</h1>
    <p class="tag">A roguelike on a twisting cube. Make patterns on the front face and build a run the critics will love.</p>
    <div class="menu">
      ${RUN ? `<button type="button" class="btn primary big wide" data-act="continue">${icon('play')}Continue · ${esc(exLabel(RUN.ex))}</button>` : ''}
      <button type="button" class="btn ${RUN ? '' : 'primary '}big wide" data-act="new">New run</button>
      <div class="row3">
        <button type="button" class="btn" data-act="howto">${icon('help')}How to play</button>
        <button type="button" class="btn" data-act="book">${icon('book')}Collection</button>
        <button type="button" class="btn" data-act="settings">${icon('gear')}Settings</button>
      </div>
    </div>
    <p class="stats-line">${st}</p>
  </div>`;
}

/* ---------- a new run ---------- */
function scrNew() {
  const opts = CUBES.map(c => {
    const open = META.unlocked.includes(c.id);
    return `<button type="button" class="cube-opt${UI.newCube === c.id ? ' on' : ''}${open ? '' : ' locked'}" data-act="pickcube" data-id="${c.id}" aria-pressed="${UI.newCube === c.id}" ${open ? '' : 'aria-disabled="true"'}>
      <span class="co-icon" aria-hidden="true">${open ? c.icon : icon('lock')}</span><span class="co-main"><b>${esc(c.name)}</b><small>${esc(open ? c.text : `Locked. ${c.unlock.text}`)}</small></span>${UI.newCube === c.id ? icon('check') : ''}</button>`;
  }).join('');
  return `<div class="page-head"><button type="button" class="icon-btn" data-act="home" aria-label="Back">${icon('left')}</button><h1>New run</h1></div>
    <p class="muted">Choose your cube. Eight exhibitions, three rounds each: a Sketch, a Canvas and a Critic.</p>
    <div class="section-title">Starting cube</div>
    <div class="cube-pick">${opts}</div>
    <div class="section-title">Seed (optional)</div>
    <label class="field"><span class="vh">Seed</span><input id="seed" maxlength="24" autocomplete="off" autocapitalize="characters" placeholder="Leave empty for a random run"></label>
    <p class="muted" style="font-size:14px;margin-top:6px">The same seed gives the same cubes, shops and critics.</p>
    <div class="spacer"></div>
    <div class="bottom-bar">${RUN ? '<p class="muted" style="text-align:center;font-size:14px;margin-bottom:8px">This ends the run you have going.</p>' : ''}<button type="button" class="btn primary big wide" data-act="startrun">Start the run</button></div>`;
}

/* ---------- an exhibition, before each round ---------- */
function scrIntro() {
  const cards = [0, 1, 2].map(i => {
    const info = roundInfo(RUN, i);
    const cls = i < RUN.stage ? 'done' : i === RUN.stage ? 'now' : '';
    const crit = i === 2 ? CRITIC[RUN.critic] : null;
    return `<div class="round-card${crit ? ' critic' : ''} ${cls}">
      <span class="rc-icon" aria-hidden="true">${i < RUN.stage ? '✅' : crit ? crit.icon : i === 0 ? '✏️' : '🖼️'}</span>
      <span class="rc-main"><b>${esc(crit ? crit.name : info.name)}</b><small>${crit ? esc(info.disabled ? 'Thick Skin: their rule doesn’t apply' : crit.text) : `Reward $${info.reward}`}</small></span>
      <span class="rc-target num">${fmt(info.target)}<small>to score</small></span></div>`;
  }).join('');
  const info = roundInfo(RUN);
  return `${topBar(exLabel(RUN.ex), `${CUBE[RUN.cubeType].name} cube ? seed ${RUN.seed}`)}
    <div class="ex-title"><h1>${esc(exName(RUN.ex))}</h1></div>
    <div class="rounds">${cards}</div>
    <div class="section-title">Your charms and tools</div>
    ${trayHtml()}
    <div class="spacer"></div>
    <div class="bottom-bar"><button type="button" class="btn primary big wide" data-act="start">${icon('play')}Start the ${esc(info.critic ? 'critic round' : info.name)}</button></div>`;
}

/* ---------- the game ---------- */
function scrGame() {
  const rd = RUN.round;
  const crit = rd.critic ? CRITIC[rd.critic] : null;
  const off = crit && !activeCritic(RUN);
  return `<div class="game" id="game">
    ${topBar(crit ? crit.name : STAGES[rd.stage].name, `${exLabel(RUN.ex)} · ${exName(RUN.ex)}`)}
    <div class="goal">
      <div class="goal-row"><span class="score num" id="g-score">${fmt(rd.score)}</span><span class="target">of <b class="num">${fmt(rd.target)}</b></span></div>
      <div class="bar" role="progressbar" aria-label="Score towards the target" aria-valuemin="0" aria-valuemax="100" id="g-barwrap"><i id="g-bar"></i></div>
      <div class="counts"><span class="count" id="g-plays"></span><span class="count" id="g-twists"></span><button type="button" class="count" data-act="bag" id="g-bag"></button></div>
      ${crit ? `<div class="critic-chip${off ? ' off' : ''}"><span class="face" aria-hidden="true">${crit.icon}</span><span><b>${esc(crit.name)}</b>${esc(crit.text)}</span></div>` : ''}
    </div>
    <div class="stage" id="stage">
      <canvas id="cube" role="img" aria-label="The cube"></canvas>
      ${SET.map ? `<button type="button" class="mapbtn" data-act="map" aria-label="Map of the whole cube"><canvas id="net" width="84" height="63"></canvas></button>` : ''}
      <button type="button" class="turn l" data-act="turn" data-axis="1" data-dir="-1" aria-label="Turn the cube left">${icon('left')}</button>
      <button type="button" class="turn r" data-act="turn" data-axis="1" data-dir="1" aria-label="Turn the cube right">${icon('right')}</button>
      <button type="button" class="turn u" data-act="turn" data-axis="0" data-dir="-1" aria-label="Turn the cube up">${icon('up')}</button>
      <button type="button" class="turn d" data-act="turn" data-axis="0" data-dir="1" aria-label="Turn the cube down">${icon('down')}</button>
    </div>
    <div id="g-pick"></div>
    <div class="preview" id="g-preview" aria-live="polite"></div>
    <div class="actions">
      <button type="button" class="icon-btn" data-act="undo" id="g-undo" aria-label="Undo a twist">${icon('undo')}</button>
      <button type="button" class="btn primary big" data-act="play" id="g-play" aria-label="Play the front face">${icon('play')}Play<span class="wide-only">the front</span></button>
      <button type="button" class="icon-btn" data-act="patterns" aria-label="Patterns and their scores">${icon('help')}</button>
    </div>
    ${trayHtml()}
  </div>`;
}
const HOST = {
  state() {
    if (UI.frozen) return UI.frozen;
    if (!RUN || !RUN.round) return null;
    const crit = activeCritic(RUN);
    return { cube: RUN.round.cube, orient: RUN.round.orient, coll: RUN.coll, hl: UI.hl, sel: UI.tool ? UI.sel : null, snob: crit === 'coloursnob' ? RUN.round.snob : null, mystic: crit === 'mystic' };
  },
  onTwist(axis, layer, dir) {
    if (UI.busy || !RUN || RUN.phase !== 'round') return;
    if (UI.tool) { toast('Use or cancel the tool first.'); return; }
    const res = twist(RUN, axis, layer, dir);
    if (!res.ok) { toast(esc(res.why)); sfx('nope'); return; }
    UI.view.animate('twist', axis, layer, res.dir);
    sfx('twist');
    afterChange();
    if (META.tips.includes('front')) coachLater('play', '#g-play', 'Play it', 'Score the front face. Reach the target before your plays run out.');
    else if (META.tips.includes('swipe')) coachLater('front', '#g-preview', 'The front face is your hand', 'Its best pattern shows here, with points × mult. Bigger patterns score more.');
  },
  onTurn(axis, dir) {
    if (UI.busy || !RUN || RUN.phase !== 'round') return;
    turnCube(RUN, axis, dir);
    UI.view.animate('turn', axis, 'all', dir);
    sfx('turn');
    afterChange();
  },
  onTap(hit) {
    if (UI.busy) return;
    const cell = viewFace(RUN.round.orient, 'F').indexOf(hit.slot);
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
    if (crit === 'mystic' && cell < 0) { toast('The Mystic keeps that face hidden.'); return; }
    const snob = crit === 'coloursnob' ? RUN.round.snob : null;
    stickerSheet(snob && s.c === snob[1] ? Object.assign({}, s, { c: snob[0] }) : s, cell >= 0 ? 'On the front face' : 'On the cube', !!snob && (s.c === snob[0] || s.c === snob[1]));
  },
};
function mountGame() {
  UI.tool = null; UI.sel = [];
  UI.view = new CubeView($('#cube'), HOST);
  updateHud();
  updatePreview();
  drawMini();
  const g = $('#game');
  g.addEventListener('pointerdown', () => { if (UI.busy) UI.skip = true; }, true);
  if (!META.tips.includes('swipe')) setTimeout(() => coach('swipe', '.goal', 'Twist the cube', 'Swipe across a row or column to twist it. Drag beside the cube, or use the arrows, to turn the whole cube: that’s free.'), 350);
  else if (RUN.tools.length) coachLater('tools', '#tray', 'Tools', 'Tap a tool, then pick stickers on the front face to use it.');
}
function afterChange() {
  updateHud();
  updatePreview();
  drawMini();
  saveSoon();
}
function updateHud() {
  const rd = RUN && RUN.round;
  if (!rd || !$('#g-score')) return;
  $('#g-score').textContent = fmt(rd.score);
  const pct = clamp(rd.score / rd.target * 100, 0, 100);
  $('#g-bar').style.width = pct + '%';
  $('#g-barwrap').setAttribute('aria-valuenow', String(Math.round(pct)));
  const pl = $('#g-plays');
  pl.innerHTML = `${icon('play', 'sm')}Plays <b>${rd.playsLeft}</b>`;
  pl.classList.toggle('low', rd.playsLeft === 1);
  const free = flagsOf(RUN).has('perpetual');
  const tw = $('#g-twists');
  tw.innerHTML = `${icon('twist', 'sm')}Twists <b>${free ? '∞' : twistsLeft(RUN)}</b>`;
  tw.classList.toggle('low', !free && twistsLeft(RUN) <= 2);
  $('#g-bag').innerHTML = `Bag <b>${rd.bag.length}</b>`;
  $('#g-bag').setAttribute('aria-label', `${rd.bag.length} stickers left in your bag. Show them`);
  $$('.g-top .money .num').forEach(el => { el.textContent = RUN.coins; });
  $('#g-undo').disabled = UI.busy || !rd.undo.length;
  $('#g-play').disabled = UI.busy || RUN.phase !== 'round';
}
function drawMini() {
  const c = $('#net');
  if (c && HOST.state()) drawNet(c, HOST.state(), 84, 63);
}
function updatePreview() {
  const el = $('#g-preview');
  if (!el || !RUN.round) return;
  const ev = previewFace(RUN);
  UI.hl = new Set(ev && ev.passes.length ? ev.cells : []);
  if (UI.view) UI.view.draw();
  if (!ev || !ev.passes.length) { el.innerHTML = '<div class="pv-name"><b>Nothing to play</b><small>The front face is empty.</small></div>'; return; }
  const last = ev.passes[ev.passes.length - 1];
  const many = ev.passes.length > 1;
  const zero = ev.passes.every(p => p.zero);
  const name = many ? `Mosaic: ${ev.passes.length} patterns` : PAT[last.pid].name + (last.diagonal ? ' (diagonal)' : '');
  const sub = zero ? `Scores nothing: ${last.zero}` : many ? ev.passes.map(p => PAT[p.pid].name).join(' + ') : `Level ${lvl(last.pid)}${ev.lucky ? ' · plus lucky chances' : ''}`;
  el.classList.toggle('zero', zero);
  el.innerHTML = `${mini(last.pid, last.cells)}<div class="pv-name"><b>${esc(name)}</b><small>${esc(sub)}</small></div>
    <div class="tally num">${many ? `<span class="eq">=</span>` : `<span class="p">${fmt(last.points)}</span>×<span class="m">${fmtMult(last.mult)}</span><span class="eq">=</span>`}<span>${fmt(ev.total)}</span></div>`;
  const c = $('#cube');
  if (c) c.setAttribute('aria-label', `The cube. Front face, row by row: ${frontWords()}. Best pattern: ${name}, ${fmt(ev.total)}.`);
  say(`${name}, ${fmt(ev.total)}`);
}
function frontWords() {
  return faceStickers(RUN).map(s => (!s ? 'empty' : s.k === 'stone' ? 'stone' : s.k === 'wild' ? 'wild' : `${s.k === 'plain' ? '' : s.k + ' '}${COLOURS[s.c].name.toLowerCase()}`)).reduce((a, w, i) => a + (i % 3 ? ', ' : i ? '; ' : '') + w, '');
}

/* ---------- playing the front face ---------- */
const wait = ms => (UI.skip ? Promise.resolve() : sleep(ms));
async function doPlay() {
  if (UI.busy || !RUN || RUN.phase !== 'round') return;
  if (UI.tool) cancelTool();
  const rd = RUN.round;
  const frontSlots = viewFace(rd.orient, 'F');
  const snap = {};
  for (const id of rd.cube) if (id != null) snap[id] = Object.assign({}, RUN.coll[id]);
  const st = HOST.state();
  UI.frozen = Object.assign({}, st, { cube: rd.cube.slice(), orient: rd.orient.slice(), coll: snap, hl: new Set(), sel: null });
  const oldFront = new Map(frontSlots.map((slot, cell) => [cell, snap[rd.cube[slot]] || null]));
  const res = play(RUN);
  if (!res) { UI.frozen = null; return; }
  UI.busy = true; UI.skip = false;
  closeCoach();
  if (!META.tips.includes('play')) META.tips.push('play');
  $('#g-play').disabled = true;
  $('#g-undo').disabled = true;
  $('#g-plays').innerHTML = `${icon('play', 'sm')}Plays <b>${rd.playsLeft}</b>`;
  saveAll();
  await animateScoring(res);
  UI.frozen = null;
  UI.hl = new Set();
  if (!res.scrambled && res.peeled.length) {
    const map = new Map(res.peeled.map(p => [p.cell, oldFront.get(p.cell)]));
    UI.view.startPeel(map, SET.fast ? 300 : 520);
    sfx('peel');
    await wait(SET.fast ? 300 : 520);
  } else if (res.scrambled) { toast('The Visionary scrambled your cube.'); sfx('turn'); }
  if (UI.view) UI.view.draw();
  const notes = res.msgs.slice();
  if (res.shattered) notes.push(`${plural(res.shattered, 'glass sticker')} shattered.`);
  for (const c of res.gone) notes.push(`${CHARM[c.id].name} ${c.id === 'gelato' ? 'melted' : 'is used up'}.`);
  if (res.money) notes.push(`+$${res.money}`);
  if (notes.length) toast(esc(notes.join(' ')), 3600);
  UI.busy = false;
  if (res.won) { sfx('win'); await sleep(reducedMotion() ? 100 : 500); render(); }
  else if (res.lost) { sfx('lose'); await sleep(reducedMotion() ? 100 : 800); render(); }
  else { $('#tray').outerHTML = trayHtml(); afterChange(); }
}
async function animateScoring(res) {
  const el = $('#g-preview');
  const n = res.passes.reduce((t, p) => t + p.steps.length, 0);
  const per = SET.fast || reducedMotion() ? 40 : clamp(1900 / Math.max(1, n), 70, 210);
  let k = 0;
  for (const pass of res.passes) {
    UI.frozen.hl = new Set(pass.cells);
    UI.view.draw();
    const tally = (p, m, total) => `${mini(pass.pid, pass.cells)}<div class="pv-name"><b>${esc(PAT[pass.pid].name)}</b><small>${pass.zero ? `Scores nothing: ${esc(pass.zero)}` : `Level ${lvl(pass.pid)}`}</small></div><div class="tally num"><span class="p">${fmt(p)}</span>×<span class="m">${fmtMult(m)}</span>${total != null ? `<span class="eq">=</span><span>${fmt(total)}</span>` : ''}</div>`;
    el.innerHTML = tally(pass.base[0], pass.base[1]);
    await wait(per * 2);
    for (const s of pass.steps) {
      el.innerHTML = tally(s.points, s.mult);
      pop(s);
      sfx(s.k, k++);
      await wait(per);
    }
    el.innerHTML = tally(pass.points, pass.mult, pass.total);
    await wait(per * 3);
  }
  sfx('score');
  countUp($('#g-score'), res.before, res.before + res.total, UI.skip ? 0 : 600);
  const rd = RUN.round;
  $('#g-bar').style.width = clamp((res.before + res.total) / rd.target * 100, 0, 100) + '%';
  await wait(650);
}
function pop(s) {
  let pt = null;
  if (s.src && s.src.t === 'charm') {
    const pin = $(`#tray .pin[data-uid="${s.src.uid}"]`);
    if (pin) {
      const r = pin.getBoundingClientRect();
      pt = [r.left + r.width / 2, r.top - 6];
      pin.classList.remove('wiggle'); void pin.offsetWidth; pin.classList.add('wiggle');
    }
  } else if (s.cell != null && UI.view) pt = UI.view.cellPoint(s.cell);
  if (!pt || UI.skip) return;
  const txt = s.k === 'p' ? `+${fmt(s.v)}` : s.k === 'm' ? `+${fmtMult(s.v)} mult` : s.k === 'x' ? `×${fmtMult(s.v)}` : `+$${s.v}`;
  const f = document.createElement('div');
  f.className = 'float ' + s.k;
  f.textContent = txt;
  f.style.left = pt[0] + 'px'; f.style.top = pt[1] + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 950);
}
function countUp(el, from, to, ms) {
  if (!el) return;
  if (!ms) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => { const t = clamp((now - t0) / ms, 0, 1); el.textContent = fmt(from + (to - from) * ease(t)); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- tools ---------- */
function armTool(uid) {
  UI.tool = uid;
  UI.sel = [];
  pickBar();
  $('#tray').outerHTML = trayHtml();
  if (UI.view) UI.view.draw();
}
function cancelTool() {
  UI.tool = null; UI.sel = [];
  const pb = $('#g-pick');
  if (pb) pb.innerHTML = '';
  if ($('#tray')) $('#tray').outerHTML = trayHtml();
  if (UI.view) UI.view.draw();
}
function pickBar() {
  const pb = $('#g-pick');
  const inst = RUN.tools.find(t => t.uid === UI.tool);
  if (!pb || !inst) return;
  const t = TOOL[inst.id];
  const need = t.exact ? `exactly ${t.pick}` : t.pick === 1 ? 'one sticker' : `up to ${t.pick} stickers`;
  pb.innerHTML = `<div class="pick-bar"><span aria-hidden="true" style="font-size:24px">${t.icon}</span><p><b>${esc(t.name)}</b>: tap ${need} on the front face. ${UI.sel.length} picked.</p>
    <button type="button" class="btn ghost" data-act="toolcancel">Cancel</button><button type="button" class="btn gold" data-act="tooluse" ${UI.sel.length ? '' : 'disabled'}>Use</button></div>`;
}
function useNow(uid, cells) {
  const res = useTool(RUN, uid, cells);
  if (!res.ok) { toast(esc(res.why)); sfx('nope'); return false; }
  sfx('buy');
  toast(esc(res.msg));
  UI.tool = null; UI.sel = [];
  if ($('#g-pick')) $('#g-pick').innerHTML = '';
  if (RUN.phase === 'round' && $('#game')) { $('#tray').outerHTML = trayHtml(); afterChange(); }
  else render();
  return true;
}

/* ---------- cashing out ---------- */
function scrCash() {
  const c = RUN.cash;
  const rd = RUN.round;
  const crit = rd.critic ? CRITIC[rd.critic] : null;
  const gone = (c.gone || []).map(id => `<p class="muted" style="text-align:center">${esc(CHARM[id].name)} has dried up and is gone.</p>`).join('');
  return `${topBar('Round won', exLabel(RUN.ex))}
    <div class="big-result"><div class="emoji" aria-hidden="true">${crit ? '🏅' : '🎨'}</div><h1>${crit ? `${esc(crit.name)} is won over!` : `${esc(STAGES[rd.stage].name)} done!`}</h1><p>You scored <b class="num">${fmt(rd.score)}</b> of ${fmt(rd.target)}.</p></div>
    <div class="cash">${c.lines.map((l, i) => `<div class="cash-line" style="animation-delay:${i * 90}ms"><span>${esc(l.label)}</span><span class="v">+$${l.v}</span></div>`).join('')}</div>
    <div class="cash-total"><span>Total</span><span>$${c.total}</span></div>${gone}
    <div class="spacer"></div>
    <div class="bottom-bar"><button type="button" class="btn gold big wide" data-act="collect">${icon('coin')}Collect $${c.total}</button></div>`;
}

/* ---------- the shop ---------- */
function itemInfo(it) {
  if (it.type === 'charm') { const d = CHARM[it.id]; return { icon: d.icon, name: d.name, text: d.text, kind: RARITY[d.rarity] + ' charm', r: d.rarity }; }
  if (it.type === 'tool') { const t = TOOL[it.id]; return { icon: t.icon, name: t.name, text: t.text, kind: 'Tool', r: 1 }; }
  const s = STUDY[it.id];
  return { icon: s.icon, name: s.name, text: `${s.text} Now level ${lvl(s.pid)}.`, kind: 'Study', r: 1 };
}
function scrShop() {
  const items = RUN.shop.items.map((it, i) => {
    const inf = itemInfo(it);
    return `<button type="button" class="item r${inf.r}${it.sold ? ' sold' : ''}${!it.sold && RUN.coins < it.price ? ' poor' : ''}" data-act="item" data-i="${i}" ${it.sold ? 'aria-disabled="true"' : ''}>
      <span class="it-top"><span class="it-icon" aria-hidden="true">${inf.icon}</span><span class="price num">${it.sold ? 'Sold' : '$' + it.price}</span></span>
      <span class="kind">${esc(inf.kind)}</span><b>${esc(inf.name)}</b><span class="it-text">${esc(inf.text)}</span></button>`;
  }).join('');
  const packs = RUN.shop.packs.map((p, i) => {
    const d = PACK[p.id];
    return `<button type="button" class="item${p.sold ? ' sold' : ''}${!p.sold && RUN.coins < p.price ? ' poor' : ''}" data-act="pack" data-i="${i}" ${p.sold ? 'aria-disabled="true"' : ''}>
      <span class="it-top"><span class="it-icon" aria-hidden="true">${d.icon}</span><span class="price num">${p.sold ? 'Opened' : '$' + p.price}</span></span>
      <span class="kind">Pack</span><b>${esc(d.name)}</b><span class="it-text">${esc(d.text)}</span></button>`;
  }).join('');
  const u = RUN.upgradeOffer ? UPGRADE[RUN.upgradeOffer] : null;
  const up = u ? `<button type="button" class="item${RUN.coins < UPGRADE_COST ? ' poor' : ''}" data-act="upgrade" style="min-height:0">
      <span class="it-top"><span class="it-icon" aria-hidden="true">${u.icon}</span><span class="price num">$${UPGRADE_COST}</span></span>
      <span class="kind">Studio upgrade · lasts all run</span><b>${esc(u.name)}</b><span class="it-text">${esc(u.text)}</span></button>` : '<p class="muted">You’ve bought this exhibition’s upgrade. A new one comes with the next exhibition.</p>';
  const next = RUN.stage < 2 ? roundInfo(RUN, RUN.stage + 1) : null;
  const nextLabel = next ? (next.critic ? CRITIC[next.critic].name : next.name) : `${exLabel(RUN.ex + 1)}`;
  const cost = rerollCost(RUN);
  return `${topBar('The art shop', `Next: ${nextLabel}${next ? ` · ${fmt(next.target)}` : ''}`)}
    <div class="section-title">For sale</div><div class="shelf">${items}</div>
    <div class="shop-row" style="margin-top:10px"><button type="button" class="btn" data-act="reroll" ${RUN.coins < cost ? 'disabled' : ''}>${icon('reroll')}Reroll ${cost ? '$' + cost : 'free'}</button></div>
    <div class="section-title">Packs</div><div class="shelf">${packs}</div>
    <div class="section-title">Studio upgrade</div>${up}
    <div class="section-title">Your charms (${RUN.charms.length}/${charmSlots(RUN)}) and tools (${RUN.tools.length}/${toolSlots(RUN)})</div>
    ${trayHtml()}
    <p class="muted" style="font-size:14px;margin-top:6px">Tap a charm to sell it or move it. Charms work left to right, so × mult charms are best on the right.</p>
    <div class="spacer"></div>
    <div class="bottom-bar"><button type="button" class="btn primary big wide" data-act="leave">Next: ${esc(nextLabel)} ${icon('right')}</button></div>`;
}
function mountPack() {
  const old = $('.pack-view');
  if (old) old.remove();
  if (!RUN.pack) return;
  const p = RUN.pack;
  const d = PACK[p.id];
  const opts = p.options.map((o, i) => {
    let ic = '', name = '', text = '';
    if (o.type === 'sticker') { ic = stickerSVG(o, 44); name = `${o.k === 'stone' ? 'Stone' : o.k === 'wild' ? 'Wild' : `${KINDS[o.k].name} ${COLOURS[o.c].name.toLowerCase()}`} sticker`; text = KINDS[o.k].text; }
    else { const inf = itemInfo(o); ic = inf.icon; name = inf.name; text = (o.type === 'charm' ? RARITY[CHARM[o.id].rarity] + '. ' : '') + inf.text; }
    return `<button type="button" class="option" data-act="packpick" data-i="${i}"><span class="op-icon" aria-hidden="true">${ic}</span><span class="op-main"><b>${esc(name)}</b><small>${esc(text)}</small></span></button>`;
  }).join('');
  const el = document.createElement('div');
  el.className = 'pack-view';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', d.name);
  el.innerHTML = `<div class="inner"><div style="text-align:center;font-size:48px" aria-hidden="true">${d.icon}</div><h2>${esc(d.name)}</h2><p class="sub">Choose one${p.id === 'sticker' ? ' to add to your collection for good' : ''}.</p><div class="options">${opts}</div><div class="spacer"></div><button type="button" class="btn ghost wide" data-act="packskip">Skip</button></div>`;
  $('#app').appendChild(el);
}

/* ---------- the end of a run ---------- */
function runStats() {
  const s = RUN.stats;
  return `<div class="statgrid">
    <div class="stat"><small>Reached</small><b>${esc(exLabel(RUN.ex).replace(' of 8', ''))}</b></div>
    <div class="stat"><small>Best play</small><b class="num">${fmt(s.bestPlay)}</b>${s.bestPid ? `<small>${esc(PAT[s.bestPid].name)}</small>` : ''}</div>
    <div class="stat"><small>Rounds won</small><b class="num">${s.roundsWon}</b></div>
    <div class="stat"><small>Twists</small><b class="num">${fmt(s.twists)}</b></div>
  </div>
  <p class="muted" style="text-align:center;margin-top:10px;font-size:14px">Seed ${esc(RUN.seed)} · ${esc(CUBE[RUN.cubeType].name)} cube</p>`;
}
function scrOver() {
  if (!RUN.counted) { const fresh = noteRun(RUN) || []; finishRun(RUN, false); RUN.fresh = fresh; saveAll(); }
  const rd = RUN.round;
  const crit = rd && rd.critic ? CRITIC[rd.critic] : null;
  return `${topBar('Run over', exLabel(RUN.ex))}
    <div class="big-result"><div class="emoji" aria-hidden="true">${crit ? crit.icon : '🥀'}</div><h1>${RUN.endless ? 'The encore is over' : 'The critics weren’t impressed'}</h1><p>${rd ? `You scored <b class="num">${fmt(rd.score)}</b> of ${fmt(rd.target)}${crit ? ` against ${esc(crit.name)}` : ''}.` : ''}</p></div>
    ${runStats()}${unlockNote()}
    <div class="spacer"></div>
    <div class="bottom-bar" style="display:grid;gap:10px"><button type="button" class="btn primary big wide" data-act="new">New run</button><button type="button" class="btn wide" data-act="endrun">Home</button></div>`;
}
function scrWon() {
  if (!RUN.winCounted) { RUN.fresh = noteRun(RUN) || []; META.wins++; RUN.winCounted = true; saveAll(); }
  return `${topBar('Season won', exLabel(RUN.ex))}
    <div class="big-result"><div class="emoji" aria-hidden="true">🏆</div><h1>You won the season!</h1><p>All eight exhibitions, and The Visionary too.</p></div>
    ${runStats()}${unlockNote()}
    <div class="spacer"></div>
    <div class="bottom-bar" style="display:grid;gap:10px"><button type="button" class="btn gold big wide" data-act="keepgoing">Keep going: endless encores</button><button type="button" class="btn wide" data-act="finish">Finish the run</button></div>`;
}
const unlockNote = () => ((RUN.fresh || []).length ? `<div class="card" style="margin-top:12px;text-align:center"><b>New cube unlocked:</b> ${RUN.fresh.map(id => `${CUBE[id].icon} ${esc(CUBE[id].name)}`).join(', ')}</div>` : '');

/* ---------- the collection book ---------- */
function scrBook() {
  const tabs = [['charms', 'Charms'], ['patterns', 'Patterns'], ['stickers', 'Stickers'], ['critics', 'Critics'], ['stats', 'Stats']];
  let body = '';
  const t = UI.bookTab;
  if (t === 'charms') {
    const seenN = CHARMS.filter(c => META.seen.includes(c.id)).length;
    body = `<p class="muted" style="margin-bottom:10px">${seenN} of ${CHARMS.length} found. Charms join the book when you see them in a shop or pack.</p>
      <div class="book-grid">${CHARMS.map(c => META.seen.includes(c.id) ? `<button type="button" class="pin r${c.rarity}" data-act="bookcharm" data-id="${c.id}" aria-label="${esc(c.name)}">${c.icon}</button>` : '<span class="pin unseen" aria-label="Not found yet">?</span>').join('')}</div>`;
  } else if (t === 'patterns') body = `<div class="pat-list">${PATTERNS.map(p => `<div class="pat-row">${mini(p.id)}<div class="pr-main"><b>${esc(p.name)}</b><small>${esc(p.text)}</small></div><div class="pr-score">${p.pts} × ${p.mult}<br><span class="muted">played ${META.patterns[p.id] || 0}</span></div></div>`).join('')}</div>`;
  else if (t === 'stickers') body = `<div class="pat-list">${['plain', ...SPECIAL_KINDS].map((k, i) => `<div class="pat-row">${stickerSVG({ c: i % 6, k }, 40)}<div class="pr-main"><b>${esc(KINDS[k].name)}</b><small>${esc(KINDS[k].text)}</small></div></div>`).join('')}
      ${COLOURS.map((c, i) => `<div class="pat-row">${stickerSVG({ c: i, k: 'plain' }, 40)}<div class="pr-main"><b>${esc(c.name)}</b><small>Symbol: ${esc({ leaf: 'a leaf', sun: 'a sun', flower: 'a flower', cloud: 'a cloud', wave: 'waves', berry: 'berries' }[c.sym])}</small></div></div>`).join('')}</div>`;
  else if (t === 'critics') body = `<div class="pat-list">${CRITICS.concat([FINAL_CRITIC]).map(c => { const met = META.critics.includes(c.id); return `<div class="pat-row"><span style="font-size:30px;width:40px;text-align:center" aria-hidden="true">${met ? c.icon : '❔'}</span><div class="pr-main"><b>${esc(met ? c.name : 'Not beaten yet')}</b><small>${esc(met ? c.text : c.id === 'visionary' ? 'Waits at the end of the season.' : 'Beat this critic to learn their rule.')}</small></div></div>`; }).join('')}</div>`;
  else body = `<div class="statgrid">
      <div class="stat"><small>Runs</small><b class="num">${META.runs}</b></div><div class="stat"><small>Seasons won</small><b class="num">${META.wins}</b></div>
      <div class="stat"><small>Best exhibition</small><b class="num">${META.bestEx}</b></div><div class="stat"><small>Best play</small><b class="num">${fmt(META.bestPlay)}</b>${META.bestPid ? `<small>${esc(PAT[META.bestPid].name)}</small>` : ''}</div>
      <div class="stat"><small>Twists ever</small><b class="num">${fmt(META.twists)}</b></div><div class="stat"><small>Charms found</small><b class="num">${META.seen.length}</b></div></div>
      ${META.history.length ? `<div class="section-title">Recent runs</div><div class="pat-list">${META.history.map(h => `<div class="pat-row"><span style="font-size:24px" aria-hidden="true">${h.won ? '🏆' : '🎨'}</span><div class="pr-main"><b>${esc(h.won ? 'Won the season' : `Reached exhibition ${h.ex}`)}</b><small>${esc(CUBE[h.cube] ? CUBE[h.cube].name : '')} · seed ${esc(h.seed)} · best play ${fmt(h.best)}</small></div></div>`).join('')}</div>` : ''}`;
  return `<div class="page-head"><button type="button" class="icon-btn" data-act="home" aria-label="Back">${icon('left')}</button><h1>Collection</h1></div>
    <div class="tabs" role="tablist">${tabs.map(([id, l]) => `<button type="button" role="tab" aria-selected="${t === id}" data-act="booktab" data-id="${id}">${l}</button>`).join('')}</div>
    <div style="margin-top:12px">${body}</div>`;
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
  openSheet(`${sheetHead(d.icon, d.name, `${RARITY[d.rarity]} charm · ${i + 1} of ${RUN.charms.length}`)}
    <p>${esc(d.text)}</p>${v ? `<span class="value">Now ${esc(v)}</span>` : ''}${copyNote ? `<p class="muted" style="margin-top:8px">${esc(copyNote)}</p>` : ''}
    <div class="btn-row"><button type="button" class="btn" data-act="mvl" ${i === 0 ? 'disabled' : ''}>${icon('left')}Move left</button><button type="button" class="btn" data-act="mvr" ${i === RUN.charms.length - 1 ? 'disabled' : ''}>Move right${icon('right')}</button></div>
    <div class="btn-row"><button type="button" class="btn ghost" data-act="sell" ${canSell ? '' : 'disabled'}>${icon('coin')}Sell for $${sellValue(RUN, inst)}</button></div>`, {
    label: d.name,
    act: {
      mvl: () => { moveCharm(RUN, uid, -1); refreshTray(); charmSheet(uid); },
      mvr: () => { moveCharm(RUN, uid, 1); refreshTray(); charmSheet(uid); },
      sell: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.innerHTML = `${icon('coin')}Tap again to sell for $${sellValue(RUN, inst)}`; return; }
        const r = sellCharm(RUN, uid);
        if (r.ok) { sfx('coin'); toast(`Sold ${esc(d.name)} for $${r.v}.`); }
        sh.close(); refreshTray();
      },
    },
  });
}
function refreshTray() {
  if (UI.screen !== 'run') return;
  if (RUN.phase === 'round' && $('#game')) { $('#tray').outerHTML = trayHtml(); afterChange(); return; }
  render();
}
function toolSheet(uid) {
  const inst = RUN.tools.find(t => t.uid === uid);
  if (!inst) return;
  const t = TOOL[inst.id];
  const inRound = RUN.phase === 'round' && !UI.busy;
  const usable = t.pick > 0 ? inRound : !UI.busy;
  openSheet(`${sheetHead(t.icon, t.name, 'Tool · used once')}<p>${esc(t.text)}</p>${t.pick > 0 && !inRound ? '<p class="muted">Use it during a round, on stickers on the front face.</p>' : ''}
    <div class="btn-row"><button type="button" class="btn primary" data-act="use" ${usable ? '' : 'disabled'}>${t.pick > 0 ? 'Pick stickers' : 'Use it'}</button><button type="button" class="btn ghost" data-act="sell" ${UI.busy ? 'disabled' : ''}>Sell for $1</button></div>`, {
    label: t.name,
    act: {
      use: (a, e, sh) => { sh.close(); if (t.pick > 0) armTool(uid); else useNow(uid, []); },
      sell: (a, e, sh) => { sellTool(RUN, uid); sfx('coin'); sh.close(); if (UI.tool === uid) cancelTool(); refreshTray(); },
    },
  });
}
function stickerSheet(s, where, snobbed) {
  const colour = snobbed ? `${COLOURS[RUN.round.snob[0]].name.toLowerCase()} or ${COLOURS[RUN.round.snob[1]].name.toLowerCase()}` : COLOURS[s.c].name.toLowerCase();
  const name = s.k === 'stone' ? 'Stone sticker' : s.k === 'wild' ? 'Wild sticker' : `${s.k === 'plain' ? '' : KINDS[s.k].name + ' '}${colour} sticker`;
  openSheet(`${sheetHead(stickerSVG(s, 48), name.charAt(0).toUpperCase() + name.slice(1), esc(where))}<p>${esc(KINDS[s.k].text)}</p>${snobbed ? '<p class="muted">The Colour Snob makes these two colours look the same this round.</p>' : ''}`, { label: name });
}
function itemSheet(i) {
  const it = RUN.shop.items[i];
  if (!it || it.sold) return;
  const inf = itemInfo(it);
  const full = (it.type === 'charm' && RUN.charms.length >= charmSlots(RUN)) || (it.type === 'tool' && RUN.tools.length >= toolSlots(RUN));
  openSheet(`${sheetHead(inf.icon, inf.name, esc(inf.kind))}<p>${esc(inf.text)}</p>${full ? `<p class="muted" style="margin-top:8px">Your ${it.type} slots are full. Sell one first.</p>` : ''}
    <div class="btn-row"><button type="button" class="btn gold" data-act="buy" ${RUN.coins < it.price || full ? 'disabled' : ''}>${icon('coin')}Buy for $${it.price}</button></div>`, {
    label: inf.name,
    act: { buy: (a, e, sh) => { const r = buyItem(RUN, i); if (!r.ok) { toast(esc(r.why || 'Can’t buy that.')); return; } sfx('buy'); sh.close(); render(); } },
  });
}
function menuSheet() {
  const inRun = UI.screen === 'run' && RUN;
  openSheet(`${sheetHead('', 'Menu')}
    <div style="display:grid;gap:10px">
      <button type="button" class="btn wide" data-act="howto">${icon('help')}How to play</button>
      <button type="button" class="btn wide" data-act="pats">${icon('map')}Patterns and scores</button>
      ${inRun ? `<button type="button" class="btn wide" data-act="coll">${icon('book')}Your sticker collection</button>` : ''}
      <button type="button" class="btn wide" data-act="settings">${icon('gear')}Settings</button>
      <button type="button" class="btn wide" data-act="home">Home</button>
      ${inRun && !['over', 'won'].includes(RUN.phase) ? `<button type="button" class="btn ghost wide" data-act="abandon">${icon('flag')}Give up this run</button>` : ''}
    </div>`, {
    label: 'Menu',
    act: {
      howto: () => howtoSheet(), pats: () => patternsSheet(), coll: () => bagSheet(true), settings: () => settingsSheet(),
      home: (a, e, sh) => { sh.close(); cancelTool(); go('home'); },
      abandon: (a, e, sh) => {
        if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = 'Tap again to give up the run'; return; }
        sh.close(); finishRun(RUN, false); RUN = null; saveAll(); go('home');
      },
    },
  });
}
function patternsSheet() {
  openSheet(`${sheetHead('', 'Patterns', 'Points × mult, at your level')}<div class="pat-list">${PATTERNS.slice().reverse().map(p => {
    const L = lvl(p.id);
    return `<div class="pat-row">${mini(p.id)}<div class="pr-main"><b>${esc(p.name)}${L > 1 ? ` · level ${L}` : ''}</b><small>${esc(p.text)}</small></div><div class="pr-score">${p.pts + (L - 1) * p.lp} × ${p.mult + (L - 1) * p.lm}</div></div>`;
  }).join('')}</div><p class="muted" style="margin-top:10px;font-size:14px">Each sticker that scores adds 5 points. The best pattern on the front face is the one that plays.</p>`, { label: 'Patterns' });
}
function bagSheet(all) {
  const rd = RUN.round;
  const ids = all || !rd ? Object.keys(RUN.coll).map(Number) : rd.bag;
  const list = ids.map(id => RUN.coll[id]).filter(Boolean).sort((a, b) => a.c - b.c || a.k.localeCompare(b.k));
  const counts = COLOURS.map((c, i) => `${c.name} ${list.filter(s => s.c === i && s.k !== 'stone' && s.k !== 'wild').length}`).join(' · ');
  const special = SPECIAL_KINDS.map(k => [k, list.filter(s => s.k === k).length]).filter(x => x[1]).map(([k, n]) => `${KINDS[k].name} ${n}`).join(' · ');
  openSheet(`${sheetHead('', all ? 'Your collection' : 'Your bag', all ? `${list.length} stickers` : `${list.length} waiting to drop in when stickers peel off`)}
    <p class="muted" style="font-size:14px">${esc(counts)}${special ? `<br>${esc(special)}` : ''}</p>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">${list.map(s => stickerSVG(s, 34)).join('')}</div>`, { label: all ? 'Your collection' : 'Your bag' });
}
function mapSheet() {
  const st = HOST.state();
  if (!st) return;
  openSheet(`${sheetHead('', 'The whole cube', 'Laid flat, as you’re holding it')}<canvas class="net-big" id="netbig" width="380" height="285"></canvas>
    <p class="muted" style="font-size:14px;margin-top:8px">The front face is outlined. Swipe on the cube to twist; drag beside it to turn.</p>`, { label: 'The whole cube' });
  const c = $('#netbig');
  const w = Math.min(380, c.getBoundingClientRect().width || 380);
  drawNet(c, st, w, w * 0.75, { symbols: true, labels: true });
}
function howtoSheet() {
  openSheet(`${sheetHead('', 'How to play')}<div class="howto">
    <p>You’re a painter, and the cube is your canvas. Each run is a season of eight exhibitions with three rounds each: a Sketch, a Canvas and a Critic.</p>
    <h3>Twist</h3><p>Swipe across a row or column to twist it. You get about 15 twists a round. Undo is free until you play. Drag beside the cube, or tap the arrows, to turn the whole cube. Turning is always free.</p>
    <h3>Play the front face</h3><p>The face pointing at you is your hand. Its best pattern scores: points × mult. Then those stickers peel off and new ones drop in from your bag. You get 4 plays to reach the round’s target.</p>
    <ul>${PATTERNS.slice().reverse().map(p => `<li><b>${esc(p.name)}</b> (${p.pts} × ${p.mult}): ${esc(p.text)}</li>`).join('')}</ul>
    <h3>Stickers</h3><p>Every colour has its own symbol: a leaf, sun, flower, cloud, waves or berries. Special stickers do more:</p>
    <ul>${SPECIAL_KINDS.map(k => `<li><b>${esc(KINDS[k].name)}</b>: ${esc(KINDS[k].text)}</li>`).join('')}</ul>
    <h3>The shop</h3><p>Win a round to earn money: a reward, $1 for each spare play, and $1 interest for every $5 you’ve saved (up to $5). Spend it on charms (they change the rules, left to right), tools (change stickers on the front face), Studies (level up a pattern), packs and one studio upgrade each exhibition.</p>
    <h3>Critics</h3><p>The third round of every exhibition is a critic with a rule of their own. The Visionary waits at the end of the season. Win the season and you can keep going in endless encores.</p>
  </div>`, { label: 'How to play' });
}
function settingsSheet() {
  const sw = (id, label, sub, on) => `<label class="setting"><span class="st-main">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="switch"><input type="checkbox" name="${id}" ${on ? 'checked' : ''}><span></span></span></label>`;
  const seg = (id, label, opts) => `<div class="setting"><span class="st-main">${label}</span><span class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" data-act="seg" data-id="${id}" data-v="${v}" aria-pressed="${SET[id] === v}">${l}</button>`).join('')}</span></div>`;
  const html = () => `${sheetHead('', 'Settings')}
    ${sw('sound', 'Sound', 'Quiet clicks and chimes. Follows your silent switch.', SET.sound)}
    ${sw('fast', 'Quick scoring', 'Shorter scoring animations', SET.fast)}
    ${sw('map', 'Cube map', 'A small flat map of every face, beside the cube', SET.map)}
    ${seg('theme', 'Theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}
    ${seg('motion', 'Motion', [['auto', 'Auto'], ['reduced', 'Less']])}
    <div class="btn-row"><button type="button" class="btn ghost" data-act="reset">Reset progress</button></div>
    <p class="muted" style="font-size:13.5px;margin-top:14px">Cubist ${APP_VERSION}. Everything is saved on this phone only. Works offline.</p>`;
  openSheet(html(), {
    label: 'Settings',
    change: (e, sh) => { const el = e.target; if (['sound', 'fast', 'map'].includes(el.name)) { SET[el.name] = el.checked; saveAll(); if (el.name === 'map' && UI.screen === 'run' && RUN && RUN.phase === 'round') render(); } },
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
const ACT = {
  continue: () => { UI.screen = 'run'; if (RUN.phase === 'over' || RUN.phase === 'won') render(); else render(); },
  new: () => { UI.newCube = META.unlocked.includes(UI.newCube) ? UI.newCube : 'classic'; go('new'); },
  home: () => { cancelTool(); go('home'); },
  howto: () => howtoSheet(), book: () => go('book'), settings: () => settingsSheet(), menu: () => menuSheet(),
  pickcube: a => { if (!META.unlocked.includes(a.dataset.id)) { toast(esc(CUBE[a.dataset.id].unlock.text)); return; } UI.newCube = a.dataset.id; render(); },
  startrun: () => {
    if (RUN && !RUN.counted) finishRun(RUN, false);
    const seed = ($('#seed') && $('#seed').value.trim()) || '';
    RUN = newRun({ cube: UI.newCube, seed: seed || undefined });
    noteRun(RUN);
    UI.screen = 'run';
    render();
  },
  start: () => { if (startRound(RUN)) { sfx('tap'); render(); } },
  play: () => doPlay(),
  undo: () => { if (!UI.busy && undo(RUN)) { sfx('tap'); afterChange(); } },
  turn: a => HOST.onTurn(+a.dataset.axis, +a.dataset.dir),
  patterns: () => patternsSheet(),
  map: () => mapSheet(),
  bag: () => bagSheet(false),
  charm: a => charmSheet(+a.dataset.uid),
  tool: a => { if (UI.tool === +a.dataset.uid) { cancelTool(); return; } toolSheet(+a.dataset.uid); },
  toolcancel: () => cancelTool(),
  tooluse: () => useNow(UI.tool, UI.sel.slice()),
  collect: () => { if (collect(RUN)) { sfx('coin'); render(); } },
  item: a => itemSheet(+a.dataset.i),
  pack: a => {
    const r = buyPack(RUN, +a.dataset.i);
    if (!r.ok) { if (r.why) toast(esc(r.why)); sfx('nope'); return; }
    sfx('buy'); noteRun(RUN); render();
  },
  packpick: a => { const r = pickFromPack(RUN, +a.dataset.i); if (!r.ok) { toast(esc(r.why)); sfx('nope'); return; } sfx('buy'); render(); },
  packskip: () => { skipPack(RUN); render(); },
  upgrade: () => {
    const u = UPGRADE[RUN.upgradeOffer];
    openSheet(`${sheetHead(u.icon, u.name, 'Studio upgrade · lasts all run')}<p>${esc(u.text)}</p><div class="btn-row"><button type="button" class="btn gold" data-act="buy" ${RUN.coins < UPGRADE_COST ? 'disabled' : ''}>${icon('coin')}Buy for $${UPGRADE_COST}</button></div>`, {
      label: u.name, act: { buy: (b, e, sh) => { const r = buyUpgrade(RUN); if (!r.ok) { toast(esc(r.why || '')); return; } sfx('buy'); sh.close(); render(); } },
    });
  },
  reroll: () => { const r = reroll(RUN); if (!r.ok) { if (r.why) toast(esc(r.why)); return; } sfx('turn'); noteRun(RUN); render(); },
  leave: () => { if (leaveShop(RUN)) { sfx('tap'); render(); } },
  keepgoing: () => { if (keepGoing(RUN)) render(); },
  finish: () => { finishRun(RUN, true); RUN = null; saveAll(); go('home'); },
  endrun: () => { if (RUN && !RUN.counted) finishRun(RUN, false); RUN = null; saveAll(); go('home'); },
  booktab: a => { UI.bookTab = a.dataset.id; render(); },
  bookcharm: a => { const d = CHARM[a.dataset.id]; openSheet(`${sheetHead(d.icon, d.name, `${RARITY[d.rarity]} charm · $${d.cost}`)}<p>${esc(d.text)}</p>`, { label: d.name }); },
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a || a.closest('#sheet-root')) return;
  const f = ACT[a.dataset.act];
  if (f) { audio(); f(a, e); }
});
// Keys, for playing on a computer: arrows turn the cube, R U F L D B M E S twist (Shift for the other way), Enter plays, Z undoes.
document.addEventListener('keydown', e => {
  if (UI.screen !== 'run' || !RUN || RUN.phase !== 'round' || SHEET || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
  const arrows = { ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key]) { e.preventDefault(); HOST.onTurn(...arrows[e.key]); return; }
  if (e.key === 'Enter' && !e.repeat && document.activeElement && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); doPlay(); return; }
  if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); ACT.undo(); return; }
  const k = e.key.toUpperCase();
  if (NOTATION[k] && /^[RLUDFBMES]$/.test(k)) {
    e.preventDefault();
    const [axis, layer, dir] = NOTATION[k];
    HOST.onTwist(axis, layer, e.shiftKey ? -dir : dir);
  }
});
