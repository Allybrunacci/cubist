/* Cubist — everything in the game: colours, stickers, patterns, charms, tools, algorithms, upgrades, bosses and
   starting cubes. No page code here, so the rules can be tested on their own. */
'use strict';

// The six colours of a classic puzzle cube. (The ids are older names, kept so saved runs and tools still load.)
const COLOURS = [
  { id: 'green', name: 'Green', hex: '#00A35C', ink: '#E6FFF2', sym: 'leaf' },
  { id: 'marigold', name: 'Yellow', hex: '#FFD400', ink: '#4A3B00', sym: 'sun' },
  { id: 'rose', name: 'Red', hex: '#C8102E', ink: '#FFE3E7', sym: 'heart' },
  { id: 'cream', name: 'White', hex: '#F7F7F2', ink: '#55554F', sym: 'cloud' },
  { id: 'sky', name: 'Blue', hex: '#0A5FD6', ink: '#E2EEFF', sym: 'wave' },
  { id: 'plum', name: 'Orange', hex: '#FF6A13', ink: '#4A1E00', sym: 'citrus' },
];

const KINDS = {
  plain: { name: 'Plain', text: 'Scores 5 points.' },
  gold: { name: 'Gold', text: '+4 mult when it scores.' },
  glass: { name: 'Glass', text: '×2 mult when it scores. 1 in 4 chance to shatter afterwards (gone for good).' },
  wild: { name: 'Wild', text: 'Counts as every colour.' },
  stone: { name: 'Stone', text: '+50 points and always scores, but has no colour.' },
  lucky: { name: 'Lucky', text: '1 in 5 chance of +20 mult, and 1 in 15 chance of $20, when it scores.' },
  echo: { name: 'Echo', text: 'Scores twice.' },
};
const SPECIAL_KINDS = ['gold', 'glass', 'wild', 'stone', 'lucky', 'echo'];
// A finish sits on top of a sticker's kind: a gold sticker can be neon too.
const FINISHES = {
  carbon: { name: 'Carbon', text: '+30 points when it scores.' },
  neon: { name: 'Neon', text: '+8 mult when it scores.' },
  glitter: { name: 'Glitter', text: '×1.5 mult when it scores.' },
  matte: { name: 'Matte', text: 'Stays on the cube when it scores, instead of peeling off.' },
};
const FINISH_IDS = Object.keys(FINISHES);

// Cells of a face, in reading order: 0 1 2 / 3 4 5 / 6 7 8.
const CORNER_CELLS = [0, 2, 6, 8], EDGE_CELLS = [1, 3, 5, 7], CENTRE_CELL = 4;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

// lp and lm: points and mult added by each Algorithm (level).
const PATTERNS = [
  { id: 'single', name: 'Single', pts: 5, mult: 1, lp: 10, lm: 1, cells: [4], text: 'The centre sticker on its own.' },
  { id: 'pair', name: 'Pair', pts: 10, mult: 2, lp: 15, lm: 1, cells: [3, 4], text: 'Two of a colour side by side.' },
  { id: 'rainbow', name: 'Rainbow', pts: 30, mult: 2, lp: 20, lm: 2, cells: [0, 1, 2, 4, 6, 8], text: 'All six colours on the face.' },
  { id: 'line', name: 'Line', pts: 30, mult: 3, lp: 20, lm: 2, cells: [3, 4, 5], text: 'Three of a colour in a row, across, down or diagonal.' },
  { id: 'block', name: 'Block', pts: 40, mult: 3, lp: 25, lm: 2, cells: [0, 1, 3, 4], text: 'A 2×2 square of one colour.' },
  { id: 'corners', name: 'Corners', pts: 50, mult: 4, lp: 25, lm: 2, cells: [0, 2, 6, 8], text: 'All four corners one colour.' },
  { id: 'twolines', name: 'Two lines', pts: 60, mult: 4, lp: 30, lm: 3, cells: [0, 1, 2, 6, 7, 8], text: 'Two separate rows, or two columns, each one colour (any colours).' },
  { id: 'cross', name: 'Cross', pts: 70, mult: 5, lp: 35, lm: 3, cells: [1, 3, 4, 5, 7], text: 'The centre and the four edges, one colour.' },
  { id: 'x', name: 'X', pts: 70, mult: 5, lp: 35, lm: 3, cells: [0, 2, 4, 6, 8], text: 'The centre and the four corners, one colour.' },
  { id: 'checker', name: 'Checkerboard', pts: 100, mult: 7, lp: 40, lm: 4, cells: [0, 2, 4, 6, 8], two: [1, 3, 5, 7], text: 'An X in one colour and the edges in another.' },
  { id: 'ring', name: 'Ring', pts: 120, mult: 8, lp: 50, lm: 4, cells: [0, 1, 2, 3, 5, 6, 7, 8], text: 'All eight around the centre, one colour.' },
  { id: 'full', name: 'Full face', pts: 200, mult: 12, lp: 60, lm: 5, cells: [0, 1, 2, 3, 4, 5, 6, 7, 8], text: 'All nine one colour.' },
];
// The Pocket cube's 2×2 faces (cells 0 1 / 2 3) and the Big cube's 4×4 faces have patterns of their own. Each has a
// family: the 3×3 pattern it counts as for charms (a Pocket Diagonal is a Line, a Big Core is a Cross, and so on).
const PATTERNS2 = [
  { id: 'p2single', fam: 'single', name: 'Single', pts: 5, mult: 1, lp: 10, lm: 1, cells: [0], text: 'One sticker on its own.' },
  { id: 'p2pair', fam: 'pair', name: 'Pair', pts: 15, mult: 2, lp: 15, lm: 1, cells: [0, 1], text: 'Two of a colour side by side.' },
  { id: 'p2diag', fam: 'line', name: 'Diagonal', pts: 25, mult: 3, lp: 20, lm: 2, cells: [0, 3], text: 'Two of a colour corner to corner.' },
  { id: 'p2four', fam: 'rainbow', name: 'Four Colours', pts: 40, mult: 3, lp: 20, lm: 2, cells: [0, 1, 2, 3], text: 'Four different colours.' },
  { id: 'p2three', fam: 'three', name: 'Three of a Kind', pts: 45, mult: 4, lp: 25, lm: 2, cells: [0, 1, 2], text: 'Three of one colour.' },
  { id: 'p2twopair', fam: 'twolines', name: 'Two Pairs', pts: 60, mult: 5, lp: 30, lm: 3, cells: [0, 1], two: [2, 3], text: 'Both rows, or both columns, each one colour (two colours).' },
  { id: 'p2checker', fam: 'checker', name: 'Checkerboard', pts: 80, mult: 6, lp: 35, lm: 3, cells: [0, 3], two: [1, 2], text: 'One colour on each diagonal (two colours).' },
  { id: 'p2full', fam: 'full', name: 'Full face', pts: 140, mult: 9, lp: 50, lm: 4, cells: [0, 1, 2, 3], text: 'All four one colour.' },
];
const PATTERNS4 = [
  { id: 'p4single', fam: 'single', name: 'Single', pts: 5, mult: 1, lp: 10, lm: 1, cells: [5], text: 'One sticker on its own.' },
  { id: 'p4pair', fam: 'pair', name: 'Pair', pts: 10, mult: 2, lp: 15, lm: 1, cells: [5, 6], text: 'Two of a colour side by side.' },
  { id: 'p4rainbow', fam: 'rainbow', name: 'Rainbow', pts: 30, mult: 2, lp: 20, lm: 2, cells: [0, 1, 2, 5, 6, 7], text: 'All six colours on the face.' },
  { id: 'p4line', fam: 'line', name: 'Line', pts: 40, mult: 3, lp: 20, lm: 2, cells: [4, 5, 6, 7], text: 'A whole row, column or diagonal, one colour.' },
  { id: 'p4block', fam: 'block', name: 'Block', pts: 40, mult: 3, lp: 25, lm: 2, cells: [0, 1, 4, 5], text: 'A 2×2 square of one colour.' },
  { id: 'p4corners', fam: 'corners', name: 'Corners', pts: 50, mult: 4, lp: 25, lm: 2, cells: [0, 3, 12, 15], text: 'All four corners one colour.' },
  { id: 'p4core', fam: 'cross', name: 'Core', pts: 70, mult: 5, lp: 35, lm: 3, cells: [5, 6, 9, 10], text: 'The middle four, one colour.' },
  { id: 'p4twolines', fam: 'twolines', name: 'Two lines', pts: 80, mult: 5, lp: 30, lm: 3, cells: [0, 1, 2, 3, 12, 13, 14, 15], text: 'Two whole rows, or two columns, each one colour (any colours).' },
  { id: 'p4bigblock', fam: 'x', name: 'Big Block', pts: 110, mult: 7, lp: 40, lm: 3, cells: [0, 1, 2, 4, 5, 6, 8, 9, 10], text: 'A 3×3 square of one colour.' },
  { id: 'p4ring', fam: 'ring', name: 'Ring', pts: 150, mult: 9, lp: 50, lm: 4, cells: [0, 1, 2, 3, 4, 7, 8, 11, 12, 13, 14, 15], text: 'All twelve round the edge, one colour.' },
  { id: 'p4checker', fam: 'checker', name: 'Checkerboard', pts: 170, mult: 10, lp: 50, lm: 4, cells: [0, 2, 5, 7, 8, 10, 13, 15], two: [1, 3, 4, 6, 9, 11, 12, 14], text: 'Two colours in a checkerboard.' },
  { id: 'p4full', fam: 'full', name: 'Full face', pts: 300, mult: 15, lp: 80, lm: 6, cells: Array.from({ length: 16 }, (_, i) => i), text: 'All sixteen one colour.' },
];
const PATTERNS_BY_N = { 2: PATTERNS2, 3: PATTERNS, 4: PATTERNS4 };
const patternsFor = N => PATTERNS_BY_N[N] || PATTERNS;
for (const [n, list] of Object.entries(PATTERNS_BY_N)) list.forEach((p, i) => Object.assign(p, { rank: i, n: +n, fam: p.fam || p.id }));
const PAT = Object.fromEntries(PATTERNS.concat(PATTERNS2, PATTERNS4).map(p => [p.id, p]));
const famOf = pid => (PAT[pid] ? PAT[pid].fam : pid);
const BIG_PATTERNS = ['cross', 'x', 'checker', 'ring', 'full'];

/* ---------- charms ----------
   Hooks (all optional):
   sticker(x, ch, s, cell)   each time a scoring sticker triggers
   retrig(x, ch, s, cell, i) extra triggers for a scoring sticker (i = its place in scoring order)
   held(x, ch)               after the stickers: things elsewhere on the cube
   play(x, ch)               the charm's own effect
   after(r, ch, res)         after a real play (not a preview): growing and shrinking charms
   roundStart(r, ch, api), roundEnd(r, ch, api) -> $ earned, study(r, ch), bye(r, ch)
   mods {twists (to start a round), refill (after every play), plays, toolSlots, interestCap}, flag 'name' for rule
   changes, val(ch) for the current value. Copiers (Copycat, Knock-off) copy sticker, retrig, held, play and roundEnd. */
const R = { C: 1, U: 2, R: 3, L: 4 };
const RARITY = { 1: 'Common', 2: 'Uncommon', 3: 'Rare', 4: 'Legendary' };
const patBonus = (id, pid, n, kind = 'm') => (x) => { if (famOf(x.pid) === pid) (kind === 'm' ? x.mul(n) : x.xm(n)); };
const colourCharm = (ci) => ({ sticker: (x, ch, s) => { if (x.isColour(s, ci)) x.mul(3); } });

const CHARMS = [
  // ----- common -----
  { id: 'sketch', name: 'Warm-up', spr: 'muscle', rarity: R.C, cost: 3, text: '+4 mult.', play: x => x.mul(4) },
  { id: 'duet', name: 'Duet', spr: 'duet', rarity: R.C, cost: 4, text: '+8 mult when you play a Pair.', play: patBonus('duet', 'pair', 8) },
  { id: 'trio', name: 'Trio', spr: 'leaves', rarity: R.C, cost: 4, text: '+12 mult when you play a Line.', play: patBonus('trio', 'line', 12) },
  { id: 'square', name: 'Square Deal', spr: 'square', rarity: R.C, cost: 4, text: '+12 mult when you play a Block.', play: patBonus('square', 'block', 12) },
  { id: 'fourcorners', name: 'Four Corners', spr: 'compass', rarity: R.C, cost: 4, text: '+16 mult when you play Corners.', play: patBonus('fourcorners', 'corners', 16) },
  { id: 'parallel', name: 'Parallel', spr: 'railway', rarity: R.C, cost: 4, text: '+16 mult when you play Two lines.', play: patBonus('parallel', 'twolines', 16) },
  { id: 'signpost', name: 'Signpost', spr: 'crossroad', rarity: R.C, cost: 4, text: '+20 mult when you play a Cross.', play: patBonus('signpost', 'cross', 20) },
  { id: 'xmarks', name: 'X Marks the Spot', spr: 'map', rarity: R.C, cost: 4, text: '+20 mult when you play an X.', play: patBonus('xmarks', 'x', 20) },
  Object.assign({ id: 'greenthumb', name: 'Green Thumb', spr: 'sprout', rarity: R.C, cost: 5, text: 'Green stickers give +3 mult when they score.' }, colourCharm(0)),
  Object.assign({ id: 'sunny', name: 'Sunny Side', spr: 'sunrise', rarity: R.C, cost: 5, text: 'Yellow stickers give +3 mult when they score.' }, colourCharm(1)),
  Object.assign({ id: 'rosetint', name: 'Seeing Red', spr: 'chili', rarity: R.C, cost: 5, text: 'Red stickers give +3 mult when they score.' }, colourCharm(2)),
  Object.assign({ id: 'cloudnine', name: 'Cloud Nine', spr: 'cloud', rarity: R.C, cost: 5, text: 'White stickers give +3 mult when they score.' }, colourCharm(3)),
  Object.assign({ id: 'hightide', name: 'High Tide', spr: 'wave', rarity: R.C, cost: 5, text: 'Blue stickers give +3 mult when they score.' }, colourCharm(4)),
  Object.assign({ id: 'berry', name: 'Orange Grove', spr: 'orange', rarity: R.C, cost: 5, text: 'Orange stickers give +3 mult when they score.' }, colourCharm(5)),
  { id: 'cornerstone', name: 'Corner Cutting', spr: 'cornerburst', rarity: R.C, cost: 4, text: 'Corner stickers give +4 mult when they score.', sticker: (x, ch, s, cell) => { if (x.cellsOf.corners.includes(cell)) x.mul(4); } },
  { id: 'edging', name: 'Edge Pairing', spr: 'jigsaw', rarity: R.C, cost: 4, sizes: [3, 4], text: 'Edge stickers give +20 points when they score.', sticker: (x, ch, s, cell) => { if (x.cellsOf.edges.includes(cell)) x.pts(20); } },
  { id: 'halfmeasure', name: 'Half Measure', spr: 'halfheart', rarity: R.C, cost: 4, text: '+20 mult if 3 or fewer stickers score.', play: x => { if (x.n <= 3) x.mul(20); } },
  { id: 'firstimpression', name: 'First Impression', spr: 'tophat', rarity: R.C, cost: 4, text: '+20 mult on your first play of each round.', play: x => { if (x.firstPlay) x.mul(20); } },
  { id: 'eye', name: 'Eye for Detail', spr: 'magnify', rarity: R.C, cost: 4, text: '+10 mult if a special sticker scores.', play: x => { if (x.scoring.some(s => x.special(s))) x.mul(10); } },
  { id: 'doodle', name: 'Spare Stickers', spr: 'paper', rarity: R.C, cost: 4, text: '+3 points for every sticker still in your bag.', play: x => { if (x.bagLeft) x.pts(3 * x.bagLeft); } },
  { id: 'ambidextrous', name: 'Ambidextrous', spr: 'palm', rarity: R.C, cost: 4, text: '+4 twists to start every round.', mods: { twists: 4 } },
  { id: 'commission', name: 'Prize Money', spr: 'prize', rarity: R.C, cost: 4, text: 'Earn $3 at the end of every round.', roundEnd: () => 3 },
  { id: 'tipjar', name: 'Tip Jar', spr: 'jar', rarity: R.C, cost: 4, text: 'Earn $1 more for every play you didn’t need.', roundEnd: r => r.round.playsLeft },
  { id: 'piggy', name: 'Piggy Bank', spr: 'piggy', rarity: R.C, cost: 4, text: 'Earn up to $5 more interest.', mods: { interestCap: 5 } },
  { id: 'gelato', name: 'Ice Pop', spr: 'icepop', rarity: R.C, cost: 5, text: '+100 points, 5 fewer after every play. Melts at 0.', init: () => ({ p: 100 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => x.pts(ch.st.p), after: (r, ch) => { ch.st.p -= 5; if (ch.st.p <= 0) ch.gone = true; } },
  { id: 'wetpaint', name: 'Fresh Lube', spr: 'drop', rarity: R.C, cost: 5, text: '+20 mult, 4 less after every round. Wears off at 0.', init: () => ({ m: 20 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => x.mul(ch.st.m), roundEnd: (r, ch) => { ch.st.m -= 4; if (ch.st.m <= 0) ch.gone = true; return 0; }, noCopyEnd: true },
  { id: 'patron', name: 'Sponsor', spr: 'briefcase', rarity: R.C, cost: 4, text: 'Earn $2 whenever you play a Line.', play: x => { if (famOf(x.pid) === 'line') x.cash(2); } },
  { id: 'fanclub', name: 'Fan Club', spr: 'megaphone', rarity: R.C, cost: 4, text: '+15 mult in boss rounds.', play: x => { if (x.criticRound) x.mul(15); } },
  { id: 'toolbelt', name: 'Tool Belt', spr: 'toolbox', rarity: R.C, cost: 4, text: '+1 tool slot.', mods: { toolSlots: 1 } },
  { id: 'safetyglass', name: 'Safety Glass', spr: 'goggles', rarity: R.C, cost: 4, text: 'Glass stickers never shatter.', flag: 'safetyglass' },
  { id: 'wildflower', name: 'Wildflower', spr: 'flower', rarity: R.C, cost: 4, text: 'Wild stickers give +20 points and +3 mult when they score.', sticker: (x, ch, s) => { if (x.kind(s) === 'wild') { x.pts(20); x.mul(3); } } },
  { id: 'bargain', name: 'Bargain Bin', spr: 'pricetag', rarity: R.C, cost: 4, text: 'Everything in the shop costs $1 less.', flag: 'bargain' },
  { id: 'warmhands', name: 'Warm Hands', spr: 'gloves', rarity: R.C, cost: 4, text: 'Your first finger trick each round costs no twist.', flag: 'warmhands' },
  { id: 'freshlegs', name: 'Fresh Legs', spr: 'run', rarity: R.C, cost: 4, text: 'When you skip a round, your next round has +1 play, with its twists, and +2 twists to start.', flag: 'freshlegs' },
  { id: 'wrapshop', name: 'Wrap Shop', spr: 'roller', rarity: R.C, cost: 5, text: '+10 points for every sticker with a finish in your collection.', play: x => { if (x.finishesOwned) x.pts(10 * x.finishesOwned); } },
  { id: 'popper', name: 'Popper', spr: 'popper', rarity: R.C, cost: 4, text: 'Cubies pop out three times as often, and you earn $2 each time one does.', flag: 'popper' },
  // 2.4
  { id: 'allin', name: 'All In', spr: 'battery0', rarity: R.C, cost: 4, text: '+12 mult when you play with no twists left.', play: x => { if (x.twistsLeft <= 0) x.mul(12); } },
  { id: 'turbo', name: 'Turbo', spr: 'speedometer', rarity: R.C, cost: 5, text: '+2 mult for every twist you’ve spent since your last play.', play: x => { if (x.twistsThisPlay) x.mul(2 * x.twistsThisPlay); } },
  { id: 'pocketchange', name: 'Pocket Change', spr: 'purse', rarity: R.C, cost: 4, text: 'Earn $1 for every 2 twists you have left when you win a round.', roundEnd: r => Math.floor(Math.max(0, r.round.twists - r.round.twistsUsed) / 2) },
  { id: 'palette', name: 'Palette', spr: 'palette', rarity: R.C, cost: 4, text: '+2 mult for every different colour on the front face.', play: x => { if (x.frontColours) x.mul(2 * x.frontColours); } },
  { id: 'middleground', name: 'Middle Ground', spr: 'piechart', rarity: R.C, cost: 4, text: '+12 mult if 4, 5 or 6 stickers score.', play: x => { if (x.n >= 4 && x.n <= 6) x.mul(12); } },
  { id: 'recycling', name: 'Recycling', spr: 'brokenbottle', rarity: R.C, cost: 4, text: 'Earn $2 every time a glass sticker shatters.',
    after: (r, ch, res) => { if (!res.shattered) return; const v = 2 * res.shattered; r.coins += v; r.stats.earned += v; res.msgs.push(`Recycling: +$${v}.`); } },
  { id: 'signature', name: 'Signature Move', spr: 'quill', rarity: R.C, cost: 4, text: '+15 mult when you play your most-played pattern.', play: x => { if (x.favourite && x.pid === x.favourite) x.mul(15); } },
  { id: 'practised', name: 'Practised', spr: 'progression', rarity: R.C, cost: 5, text: '+3 mult for every level the pattern you play has above 1.', play: x => { if (x.level > 1) x.mul(3 * (x.level - 1)); } },
  { id: 'overkill', name: 'Overkill', spr: 'overkill', rarity: R.C, cost: 4, text: 'Earn $4 when you win a round with twice its target or more.', roundEnd: r => (r.round.score >= 2 * r.round.target ? 4 : 0) },
  // ----- uncommon -----
  { id: 'speedcuber', name: 'Speedcuber', spr: 'stopwatch', rarity: R.U, cost: 6, text: '+1 mult for every twist you have left.', play: x => { if (x.twistsLeft > 0) x.mul(x.twistsLeft); } },
  { id: 'godsnumber', name: 'God’s Number', spr: 'd20', rarity: R.U, cost: 6, text: '+1 mult for every twist you’ve spent this round, up to 20.', play: x => { const n = Math.min(20, x.twistsUsed); if (n) x.mul(n); } },
  { id: 'smudge', name: 'Two-Tone', spr: 'yinyang', rarity: R.U, cost: 6, text: 'Red and orange count as one colour, and so do blue and green.', flag: 'smudge' },
  { id: 'centrepiece', name: 'Centre Cap', spr: 'bullseye', rarity: R.U, cost: 6, sizes: [3, 4], text: '×1.5 mult when a centre sticker scores.', sticker: (x, ch, s, cell) => { if (x.cellsOf.centres.includes(cell)) x.xm(1.5); } },
  { id: 'gallerywall', name: 'Collection Shelf', spr: 'shelf', rarity: R.U, cost: 6, text: '+4 mult for each different pattern you’ve played this round, this one too.', play: x => x.mul(4 * x.patternsThisRound) },
  { id: 'stilllife', name: 'Inspection Time', spr: 'inspect', rarity: R.U, cost: 6, text: '×3 mult if you play without twisting since your last play.', play: x => { if (!x.twistedSinceLast) x.xm(3); } },
  { id: 'prism', name: 'Prism', spr: 'prism', rarity: R.U, cost: 6, text: 'Rainbows score ×3 mult.', play: patBonus('prism', 'rainbow', 3, 'x') },
  { id: 'chessmaster', name: 'Chessmaster', spr: 'knight', rarity: R.U, cost: 6, text: 'Checkerboards score ×3 mult.', play: patBonus('chessmaster', 'checker', 3, 'x') },
  { id: 'halo', name: 'Halo', spr: 'halo', rarity: R.U, cost: 6, text: 'Rings score ×3 mult.', play: patBonus('halo', 'ring', 3, 'x') },
  { id: 'italic', name: 'Slant', spr: 'cursor', rarity: R.U, cost: 5, text: 'Diagonal Lines score ×2 mult.', play: x => { if (famOf(x.pid) === 'line' && x.diagonal) x.xm(2); } },
  { id: 'splash', name: 'Everything Counts', spr: 'abacus', rarity: R.U, cost: 6, text: 'Every sticker on the face scores, not just the pattern.', flag: 'splash' },
  { id: 'wristbrace', name: 'Wrist Brace', spr: 'fist', rarity: R.U, cost: 6, sizes: [3, 4], text: 'Twisting a middle row or column is free.', flag: 'wristbrace' },
  { id: 'springclean', name: 'Spring Clean', spr: 'broom', rarity: R.U, cost: 6, text: '+2 twists after every play.', mods: { refill: 2 } },
  { id: 'nightowl', name: 'Night Owl', spr: 'owl', rarity: R.U, cost: 6, text: '+1 play every round, but 4 fewer twists to start.', mods: { plays: 1, twists: -4 } },
  { id: 'apprentice', name: 'Grinding', spr: 'weights', rarity: R.U, cost: 6, text: 'Gains +3 mult every time you play a Cross, X, Checkerboard, Ring or Full face.', init: () => ({ m: 0 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => { if (ch.st.m) x.mul(ch.st.m); }, after: (r, ch, res) => { if (BIG_PATTERNS.includes(famOf(res.pid))) ch.st.m += 3; } },
  { id: 'snowball', name: 'Snowball', spr: 'snowman', rarity: R.U, cost: 6, text: 'Gains +10 points every play. Melts back to 0 if you play a Single.', init: () => ({ p: 0 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => { if (ch.st.p) x.pts(ch.st.p); }, after: (r, ch, res) => { ch.st.p = famOf(res.pid) === 'single' ? 0 : ch.st.p + 10; } },
  { id: 'encore', name: 'Encore', spr: 'return', rarity: R.U, cost: 6, text: 'The first sticker to score scores twice more.', retrig: (x, ch, s, cell, i) => (i === 0 ? 2 : 0) },
  { id: 'reverb', name: 'Reverb', spr: 'speaker', rarity: R.U, cost: 6, text: 'Echo stickers score three times instead of twice.', retrig: (x, ch, s) => (x.kind(s) === 'echo' ? 1 : 0) },
  { id: 'goldsmith', name: 'Goldsmith', spr: 'anvil', rarity: R.U, cost: 6, text: 'Gold stickers also give ×1.5 mult when they score.', sticker: (x, ch, s) => { if (x.kind(s) === 'gold') x.xm(1.5); } },
  { id: 'fourleaf', name: 'Four-Leaf', spr: 'clover', rarity: R.U, cost: 6, text: 'Lucky stickers are twice as likely to pay out.', flag: 'fourleaf' },
  { id: 'quarry', name: 'Quarry', spr: 'stoneblock', rarity: R.U, cost: 6, text: '+2 mult for every stone sticker in your collection.', play: x => { if (x.stonesOwned) x.mul(2 * x.stonesOwned); } },
  { id: 'chameleon', name: 'Chameleon', spr: 'chameleon', rarity: R.U, cost: 6, text: 'When a round starts, a random sticker on the front face turns wild for good.', roundStart: (r, ch, api) => api.wildOnFront() },
  { id: 'magpie', name: 'Magpie', spr: 'raven', rarity: R.U, cost: 6, text: 'Earn $1 for every special sticker that scores.', sticker: (x, ch, s) => { if (x.special(s)) x.cash(1); } },
  { id: 'starving', name: 'Broke Cuber', spr: 'wallet', rarity: R.U, cost: 5, text: '+15 mult while you have $4 or less.', play: x => { if (x.coins <= 4) x.mul(15); } },
  { id: 'oldmoney', name: 'Old Money', spr: 'coins', rarity: R.U, cost: 6, text: '+2 mult for every $5 you have.', play: x => { const n = Math.floor(Math.max(0, x.coins) / 5); if (n) x.mul(2 * n); } },
  { id: 'restock', name: 'Restock', spr: 'recycle', rarity: R.U, cost: 6, text: 'One free reroll in every shop.', flag: 'restock' },
  { id: 'handyman', name: 'Handyman', spr: 'spanner', rarity: R.U, cost: 6, text: 'Get a random tool at the end of every round, if you have room.', roundEnd: (r, ch, api) => { api.giveTool(); return 0; } },
  { id: 'prodigy', name: 'Prodigy', spr: 'bulb', rarity: R.U, cost: 6, text: '1 in 4 chance to level up the pattern you play.', after: (r, ch, res, api) => { if (api.rnd() < 0.25) api.levelUp(res.pid, 'Prodigy'); } },
  { id: 'scholar', name: 'Alg Trainer', spr: 'bookmark', rarity: R.U, cost: 6, text: 'Gains ×0.1 mult every time you learn an Algorithm.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, study: (r, ch) => { ch.st.x = Math.round((ch.st.x + 0.1) * 100) / 100; } },
  { id: 'lastlight', name: 'Last Light', spr: 'candle', rarity: R.U, cost: 6, text: '×3 mult on the last play of a round.', play: x => { if (x.lastPlay) x.xm(3); } },
  { id: 'moreismore', name: 'More is More', spr: 'rocket', rarity: R.U, cost: 6, text: '×2 mult if 8 or more stickers score.', play: x => { if (x.n >= 8) x.xm(2); } },
  { id: 'shimmer', name: 'Shimmer', spr: 'star', rarity: R.U, cost: 6, text: 'Each gold sticker on the other five faces gives +3 mult.', held: x => { const n = x.others.filter(s => x.kind(s) === 'gold').length; if (n) x.mul(3 * n); } },
  { id: 'nightwatch', name: 'Night Light', spr: 'flashlight', rarity: R.U, cost: 6, text: '+3 mult for every stone sticker on the cube.', held: x => { const n = x.all.filter(s => x.kind(s) === 'stone').length; if (n) x.mul(3 * n); } },
  { id: 'midas', name: 'Midas', spr: 'crown', rarity: R.U, cost: 6, sizes: [3, 4], text: 'When a centre sticker scores, it turns gold for good.', after: (r, ch, res, api) => { if (res.centreHit) api.goldCentre(); } },
  { id: 'auction', name: 'Auction House', spr: 'auction', rarity: R.U, cost: 6, text: 'Charms sell for their full price.', flag: 'auction' },
  { id: 'rollingstone', name: 'Rolling Stone', spr: 'stonewheel', rarity: R.U, cost: 6, text: 'Gains +15 points every time a stone sticker scores.', init: () => ({ p: 0 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => { if (ch.st.p) x.pts(ch.st.p); }, after: (r, ch, res) => { ch.st.p += 15 * res.stones; } },
  { id: 'cleanlines', name: 'Lean Cube', spr: 'feather', rarity: R.U, cost: 6, text: '+2 mult for every sticker fewer than your cube started with.', play: x => { const n = x.collectionBase - x.collectionSize; if (n > 0) x.mul(2 * n); } },
  { id: 'trickster', name: 'Trickster', spr: 'magichat', rarity: R.U, cost: 6, text: '+5 mult for every finger trick you’ve done this round.', play: x => { if (x.tricksDone) x.mul(5 * x.tricksDone); } },
  { id: 'byeweek', name: 'Bye Week', spr: 'calendar', rarity: R.U, cost: 6, text: 'Gains +6 mult every time you skip a round.', init: () => ({ m: 0 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => { if (ch.st.m) x.mul(ch.st.m); }, bye: (r, ch) => { ch.st.m += 6; } },
  { id: 'detailer', name: 'Detailer', spr: 'spray', rarity: R.U, cost: 6, text: 'Stickers with a finish give +4 mult when they score.', sticker: (x, ch, s) => { if (x.finish(s)) x.mul(4); } },
  { id: 'glowup', name: 'Glow Up', spr: 'glowhands', rarity: R.U, cost: 6, text: 'When a round starts, a random sticker on the front face gets a random finish for good.', roundStart: (r, ch, api) => api.finishOnFront() },
  { id: 'centrestage', name: 'Centre Stage', spr: 'eyetarget', rarity: R.U, cost: 6, sizes: [3], text: '+4 mult for every centre sticker on the cube that matches the front centre’s colour.', held: x => { if (x.centreMatches) x.mul(4 * x.centreMatches); } },
  // 2.4
  { id: 'fewestmoves', name: 'Fewest Moves', spr: 'footprint', rarity: R.U, cost: 6, text: '×2 mult if you’ve spent 2 twists or fewer since your last play.', play: x => { if (x.twistsThisPlay <= 2) x.xm(2); } },
  { id: 'secondwind', name: 'Second Wind', spr: 'pinwheel', rarity: R.U, cost: 6, text: 'The first time you run out of twists in a round, get 4 more.', flag: 'secondwind' },
  { id: 'rollover', name: 'Rollover', spr: 'boomerang', rarity: R.U, cost: 6, text: 'Twists you have left when you win a round carry into your next round, up to 6.', flag: 'rollover' },
  { id: 'trophycase', name: 'Trophy Case', spr: 'trophycup', rarity: R.U, cost: 6, text: 'Gains +8 mult every time you beat a boss.', init: () => ({ m: 0 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => { if (ch.st.m) x.mul(ch.st.m); }, roundEnd: (r, ch) => { if (r.stage === 2) ch.st.m += 8; return 0; }, noCopyEnd: true },
  { id: 'spareparts', name: 'Spare Parts', spr: 'nut', rarity: R.U, cost: 6, text: 'Tools have a 1 in 3 chance not to get used up.', flag: 'spareparts' },
  { id: 'bingo', name: 'Bingo Card', spr: 'tictactoe', rarity: R.U, cost: 6, text: '+3 mult for every different pattern you’ve played this run, this one too.', play: x => x.mul(3 * x.patternsRun) },
  { id: 'glasscannon', name: 'Glass Cannon', spr: 'cannon', rarity: R.U, cost: 6, text: 'Glass stickers give ×3 mult instead of ×2, but always shatter.', flag: 'glasscannon',
    sticker: (x, ch, s) => { if (x.kind(s) === 'glass') x.xm(1.5); } },
  { id: 'stickerbomb', name: 'Sticker Bomb', spr: 'bomb', rarity: R.U, cost: 6, text: 'When a round starts, a random special sticker joins your collection, in your bag.', roundStart: (r, ch, api) => api.stickerToBag() },
  { id: 'goldrush', name: 'Gold Rush', spr: 'mining', rarity: R.U, cost: 6, text: 'Earn $1 at the end of every round for every 2 gold stickers in your collection, up to $5.',
    roundEnd: r => Math.min(5, Math.floor(Object.values(r.coll).filter(s => s.k === 'gold').length / 2)) },
  { id: 'hattrick', name: 'Hat Trick', spr: 'rank3', rarity: R.U, cost: 6, text: '×3 mult if you’ve already played this pattern twice this round.', play: x => { if (x.timesThisRound >= 2) x.xm(3); } },
  // ----- rare -----
  { id: 'mosaic', name: 'Multi-Solve', spr: 'cubes', rarity: R.R, cost: 8, text: 'Every different pattern on the face scores, not just the best one.', flag: 'mosaic' },
  { id: 'kintsugi', name: 'Glass Shards', spr: 'shards', rarity: R.R, cost: 8, text: 'Gains ×0.5 mult every time a glass sticker shatters.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, after: (r, ch, res) => { ch.st.x = Math.round((ch.st.x + 0.5 * res.shattered) * 100) / 100; } },
  { id: 'luckycat', name: 'Lucky Cat', spr: 'cat', rarity: R.R, cost: 8, text: 'Gains ×0.25 mult every time a lucky sticker pays out.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, after: (r, ch, res) => { ch.st.x = Math.round((ch.st.x + 0.25 * res.luckyHits) * 100) / 100; } },
  { id: 'closeenough', name: 'Close Enough', spr: 'target', rarity: R.R, cost: 8, text: 'One-colour patterns of 4 or more stickers can have one odd sticker.', flag: 'closeenough' },
  { id: 'blankcanvas', name: 'Blank Stickers', spr: 'blank', rarity: R.R, cost: 8, text: 'White stickers are wild.', flag: 'blankcanvas' },
  { id: 'tracing', name: 'Copycat', spr: 'shadows', rarity: R.R, cost: 8, text: 'Copies what the charm to its right does.', copy: 'right' },
  { id: 'forgery', name: 'Knock-off', spr: 'mask', rarity: R.R, cost: 8, text: 'Copies what your leftmost charm does.', copy: 'left' },
  { id: 'thickskin', name: 'Thick Skin', spr: 'rhino', rarity: R.R, cost: 8, text: 'Bosses’ rules don’t apply.', flag: 'thickskin' },
  { id: 'curator', name: 'Cube Collector', spr: 'chest', rarity: R.R, cost: 8, text: '×2 mult for every Full face on the other five faces.', held: x => { for (let i = 0; i < x.fullOther; i++) x.xm(2); } },
  { id: 'reflection', name: 'Reflection', spr: 'reflect', rarity: R.R, cost: 8, text: '×3 mult if the back face makes the same pattern.', play: x => { if (famOf(x.pid) !== 'single' && x.backPids.includes(x.pid)) x.xm(3); } },
  { id: 'patina', name: 'Broken In', spr: 'shoe', rarity: R.R, cost: 8, text: 'Gains ×0.15 mult for every round you win.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, roundEnd: (r, ch) => { ch.st.x = Math.round((ch.st.x + 0.15) * 100) / 100; return 0; }, noCopyEnd: true },
  { id: 'masterpiece', name: 'Full Solve', spr: 'podium', rarity: R.R, cost: 8, text: 'Full faces score ×4 mult.', play: patBonus('masterpiece', 'full', 4, 'x') },
  { id: 'speedstack', name: 'Speed Stack', spr: 'stack', rarity: R.R, cost: 8, text: 'Gains ×0.2 mult for every finger trick you do, when you next play.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, after: (r, ch, res) => { if (res.newTricks) ch.st.x = Math.round((ch.st.x + 0.2 * res.newTricks) * 100) / 100; } },
  { id: 'showroom', name: 'Showroom', spr: 'rays', rarity: R.R, cost: 8, text: '×1.25 mult for every sticker with a finish on the front face.', held: x => { for (let i = 0; i < x.frontFinishes; i++) x.xm(1.25); } },
  { id: 'patternbook', name: 'Pattern Book', spr: 'bookaura', rarity: R.R, cost: 8, text: 'Pretty patterns score an extra ×2 mult.', flag: 'patternbook' },
  // 2.4
  { id: 'spotlight', name: 'Spotlight', spr: 'stagelight', rarity: R.R, cost: 8, text: 'Each round a colour takes the spotlight: its stickers give ×1.25 mult when they score.',
    init: () => ({ c: null }), val: ch => (ch.st.c == null || !COLOURS[ch.st.c] ? '' : COLOURS[ch.st.c].name),
    roundStart: (r, ch, api) => { ch.st.c = api.spotColour(); api.note(`Spotlight: ${COLOURS[ch.st.c].name.toLowerCase()} this round.`); },
    sticker: (x, ch, s) => { if (ch.st.c != null && x.isColour(s, ch.st.c)) x.xm(1.25); } },
  { id: 'slowburn', name: 'Slow Burn', spr: 'flame', rarity: R.R, cost: 8, text: '×1.5 mult on your second play of a round, ×2 on your third, and so on.', play: x => { if (x.playsMade) x.xm(1 + 0.5 * x.playsMade); } },
  { id: 'compound', name: 'Compound Interest', spr: 'chart', rarity: R.R, cost: 8, text: 'Your interest is doubled.', flag: 'compound' },
  // ----- legendary (only in Mega Packs) -----
  { id: 'muse', name: 'Perfect Solve', spr: 'laurel', rarity: R.L, cost: 10, text: '×1.5 mult for every Full face on the cube, the front too.', held: x => { for (let i = 0; i < x.fullAll; i++) x.xm(1.5); } },
  { id: 'goldenratio', name: 'Gold Standard', spr: 'goldstack', rarity: R.L, cost: 10, text: 'Gold stickers give ×2 mult when they score.', sticker: (x, ch, s) => { if (x.kind(s) === 'gold') x.xm(2); } },
  { id: 'perpetual', name: 'Perpetual Motion', spr: 'gears', rarity: R.L, cost: 10, text: 'Twists are free.', flag: 'perpetual' },
  { id: 'infinite', name: 'Infinity Cube', spr: 'infinity', rarity: R.L, cost: 10, text: 'Every sticker that scores scores again.', retrig: () => 1 },
  { id: 'clockwork', name: 'Clockwork', spr: 'clocktower', rarity: R.L, cost: 10, text: 'Gains ×0.04 mult for every twist you spend.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, after: (r, ch, res) => { if (res.spent) ch.st.x = Math.round((ch.st.x + 0.04 * res.spent) * 100) / 100; } },
  { id: 'alchemist', name: 'Alchemist', spr: 'flask', rarity: R.L, cost: 10, text: 'Stickers that score have a 1 in 8 chance to turn gold for good.', after: (r, ch, res, api) => api.goldScored(res, 1 / 8) },
];
const CHARM = Object.fromEntries(CHARMS.map(c => [c.id, c]));
function fmtX(v) { return String(Math.round(v * 100) / 100); }

/* ---------- tools (used on stickers on the front face) ---------- */
const TOOLS = [
  ...COLOURS.map((c, i) => ({ id: 'paint_' + c.id, name: `${c.name} Sticker Sheet`, spr: 'sheet:' + i, colour: i, pick: 3, cost: 3, text: `Re-sticker up to 3 stickers ${c.name.toLowerCase()}.` })),
  { id: 'goldleaf', name: 'Gold Sticker', spr: 'stk:gold', pick: 1, cost: 3, kind: 'gold', text: 'Make 1 sticker gold.' },
  { id: 'glaze', name: 'Glass Coat', spr: 'stk:glass', pick: 1, cost: 3, kind: 'glass', text: 'Make 1 sticker glass.' },
  { id: 'rainbowink', name: 'Rainbow Sticker', spr: 'stk:wild', pick: 1, cost: 3, kind: 'wild', text: 'Make 1 sticker wild.' },
  { id: 'chisel', name: 'Stone Sticker', spr: 'stk:stone', pick: 2, cost: 3, kind: 'stone', text: 'Turn up to 2 stickers to stone.' },
  { id: 'horseshoe', name: 'Horseshoe', spr: 'horseshoe', pick: 2, cost: 3, kind: 'lucky', text: 'Make up to 2 stickers lucky.' },
  { id: 'tuningfork', name: 'Tuning Fork', spr: 'soundwaves', pick: 1, cost: 3, kind: 'echo', text: 'Make 1 sticker echo.' },
  { id: 'carbonwrap', name: 'Carbon Wrap', spr: 'fin:carbon', pick: 2, cost: 3, finish: 'carbon', text: 'Give up to 2 stickers a carbon finish: +30 points when they score.' },
  { id: 'neoncoat', name: 'Neon Coat', spr: 'fin:neon', pick: 1, cost: 3, finish: 'neon', text: 'Give 1 sticker a neon finish: +8 mult when it scores.' },
  { id: 'glitterspray', name: 'Glitter Spray', spr: 'fin:glitter', pick: 1, cost: 3, finish: 'glitter', text: 'Give 1 sticker a glitter finish: ×1.5 mult when it scores.' },
  { id: 'mattespray', name: 'Matte Spray', spr: 'fin:matte', pick: 2, cost: 3, finish: 'matte', text: 'Give up to 2 stickers a matte finish: they stay on the cube when they score.' },
  { id: 'scraper', name: 'Sticker Scraper', spr: 'cutter', pick: 2, cost: 3, text: 'Remove up to 2 stickers from your collection for good.' },
  { id: 'stamp', name: 'Sticker Printer', spr: 'stamper', pick: 1, cost: 3, text: 'Add 2 copies of 1 sticker to your collection.' },
  { id: 'knife', name: 'Sticker Swap', spr: 'swap', pick: 2, exact: true, cost: 3, text: 'Pick 2 stickers: the first becomes a copy of the second.' },
  { id: 'windfall', name: 'Windfall', spr: 'cash', pick: 0, cost: 3, text: 'Double your money (up to $20 more).' },
  { id: 'notebook', name: 'Notebook', spr: 'notebook', pick: 0, cost: 3, text: 'Level up your most-played pattern.' },
  { id: 'invitation', name: 'Competition Invite', spr: 'ticket', pick: 0, cost: 3, text: 'Get a random charm, if you have room.' },
];
const TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t]));

// Algorithms level up a pattern. (Called studies in the code, so saved runs still load.) Each is named after a real
// speedcubing algorithm or method, just for fun.
const ALG_NAMES = { single: 'Sune', pair: 'Anti-Sune', rainbow: 'Niklas', line: 'T-Perm', block: 'J-Perm', corners: 'A-Perm', twolines: 'U-Perm', cross: 'H-Perm', x: 'Z-Perm', checker: 'E-Perm', ring: 'N-Perm', full: 'Y-Perm',
  p2single: 'LBL', p2pair: 'Ortega', p2diag: 'Guimond', p2four: 'CLL', p2three: 'TCLL', p2twopair: 'EG-1', p2checker: 'EG-2', p2full: 'PBL',
  p4single: 'Redux', p4pair: 'Yau', p4rainbow: 'Hoya', p4line: 'K4', p4block: 'Z4', p4corners: 'Cage', p4core: 'Centres First', p4twolines: 'Meyer', p4bigblock: 'Lewis', p4ring: 'OLL Parity', p4checker: 'PLL Parity', p4full: 'Sandwich' };
const STUDIES = PATTERNS.concat(PATTERNS2, PATTERNS4).map(p => ({ id: 'study_' + p.id, pid: p.id, n: p.n, name: ALG_NAMES[p.id], spr: 'alg:' + p.id, cost: 3, text: `Level up ${p.name}: +${p.lp} points and +${p.lm} mult.` }));
const STUDY = Object.fromEntries(STUDIES.map(s => [s.id, s]));

/* ---------- upgrades: one on offer each stage ---------- */
const UPGRADES = [
  { id: 'easel1', name: 'Core Magnets', spr: 'magnet', text: '+1 charm slot.', mods: { charmSlots: 1 } },
  { id: 'easel2', name: 'Maglev', spr: 'magnetblast', need: 'easel1', text: '+1 more charm slot.', mods: { charmSlots: 1 } },
  { id: 'hands1', name: 'Tensioning', spr: 'screw', text: '+1 play every round.', mods: { plays: 1 } },
  { id: 'hands2', name: 'Pro Tensioning', spr: 'wingscrew', need: 'hands1', text: '+1 more play every round.', mods: { plays: 1 } },
  { id: 'twist1', name: 'Smooth Turning', spr: 'cog', text: '+1 twist after every play.', mods: { refill: 1 } },
  { id: 'twist2', name: 'Speed Lube', spr: 'oildrum', need: 'twist1', text: '+1 more twist after every play.', mods: { refill: 1 } },
  { id: 'shelf', name: 'Wider Shelf', spr: 'shop', text: '+1 thing for sale in every shop.', mods: { shopSlots: 1 } },
  { id: 'sale1', name: 'Sale Rack', spr: 'shopbag', text: 'Everything in the shop is 25% off.', mods: { discount: 0.25 } },
  { id: 'sale2', name: 'Clearance', spr: 'cart', need: 'sale1', text: 'Everything in the shop is 50% off.', mods: { discount: 0.25 } },
  { id: 'savings1', name: 'Savings Account', spr: 'bank', text: 'Earn up to $5 more interest.', mods: { interestCap: 5 } },
  { id: 'savings2', name: 'Trust Fund', spr: 'strongbox', need: 'savings1', text: 'Earn up to $5 more interest again.', mods: { interestCap: 5 } },
  { id: 'toolrack', name: 'Tool Rack', spr: 'wrench', text: '+1 tool slot.', mods: { toolSlots: 1 } },
  { id: 'reroll', name: 'Reroll Discount', spr: 'dice', text: 'Rerolls cost $2 less.', mods: { rerollOff: 2 } },
  { id: 'brushes', name: 'Bigger Packs', spr: 'box', text: 'Sticker packs offer 5 stickers to choose from.', mods: { stickerChoices: 2 } },
  { id: 'encyclopaedia', name: 'Alg Sheet', spr: 'rulebook', text: 'Algorithm packs always include your most-played pattern.', mods: { studyFocus: 1 } },
  { id: 'muscle', name: 'Muscle Memory', spr: 'handgrip', text: '+1 finger trick slot.', mods: { trickSlots: 1 } },
];
const UPGRADE = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const UPGRADE_COST = 10;

/* ---------- bosses (the third round of each stage; called critics in the code, so saved runs still load) ---------- */
const CRITICS = [
  { id: 'minimalist', name: 'The Judge', spr: 'scales', minEx: 2, text: 'One play only, but it gets all the round’s twists.' },
  { id: 'contrarian', name: 'Mirror Cube', spr: 'mirror', minEx: 1, text: 'Every twist turns the other way.' },
  { id: 'stickler', name: 'Stiff Cube', spr: 'padlock', minEx: 1, sizes: [3, 4], text: 'The middle layers won’t turn.' },
  { id: 'coloursnob', name: 'Sun-Faded', spr: 'sun', minEx: 1, text: 'Two colours have faded to look the same.' },
  { id: 'purist', name: 'Competition Rules', spr: 'tablet', minEx: 1, text: 'Special stickers and finishes do nothing.' },
  { id: 'collector', name: 'Coin-Op', spr: 'token', minEx: 1, text: 'Every twist costs $1.' },
  { id: 'pedant', name: 'No Repeats', spr: 'cancel', minEx: 1, text: 'A pattern you’ve already played this round scores nothing.' },
  { id: 'traditionalist', name: 'Method Purist', spr: 'ruler', minEx: 2, text: 'Only the pattern you play first scores this round.' },
  { id: 'grandiose', name: 'Big Cube', spr: 'elephant', minEx: 2, sizes: [3, 4], text: 'Patterns of fewer than 5 stickers score nothing.' },
  { id: 'skeptic', name: 'Worn Out', spr: 'sleepy', minEx: 1, text: 'Pattern points and mult are halved.' },
  { id: 'hurrier', name: 'Speed Round', spr: 'hourglass', minEx: 1, text: 'Half the usual twists.' },
  { id: 'perfectionist', name: 'World Record Pace', spr: 'trophy', minEx: 2, text: 'The target is doubled.' },
  { id: 'mystic', name: 'Blindfolded', spr: 'blindfold', minEx: 2, text: 'You can only see the front face.' },
  { id: 'taxman', name: 'The Meta', spr: 'histogram', minEx: 2, text: 'Playing your most-played pattern takes all your money.' },
  { id: 'detractor', name: 'Rusty Algorithms', spr: 'crackeddisc', minEx: 2, text: 'Every pattern you play drops a level.' },
  { id: 'formalist', name: 'Super Glue', spr: 'slime', minEx: 3, text: 'No twists: turn the cube and choose your faces.' },
];
const FINAL_CRITIC = { id: 'visionary', name: 'The Scrambler', spr: 'whirlwind', text: 'The cube scrambles itself after every play.' };
const CRITIC = Object.fromEntries(CRITICS.concat([FINAL_CRITIC]).map(c => [c.id, c]));

/* ---------- the run: eight stages (called exhibitions in the code), named after the steps of a beginner's solve ---------- */
const STAGE_NAMES = ['White Cross', 'White Corners', 'Middle Layer', 'Yellow Cross', 'Yellow Face', 'Yellow Corners', 'Yellow Edges', 'Final Solve'];
const STAGES = [
  { id: 'sketch', name: 'Round 1', x: 1, reward: 3 },
  { id: 'canvas', name: 'Round 2', x: 1.5, reward: 4 },
  { id: 'critic', name: 'Boss', x: 2, reward: 5 },
];
const EXHIBITIONS = 8;
const BASE_TARGETS = [300, 800, 1800, 4000, 8500, 16000, 28000, 45000];
function baseTarget(ex) {
  if (ex <= EXHIBITIONS) return BASE_TARGETS[ex - 1];
  const endless = [100000, 500000, 6000000, 250000000];
  if (ex - EXHIBITIONS <= endless.length) return endless[ex - EXHIBITIONS - 1];
  return endless[endless.length - 1] * Math.pow(40, ex - EXHIBITIONS - endless.length);
}
function roundTarget(ex, stage, criticId) {
  let t = baseTarget(ex) * STAGES[stage].x;
  if (stage === 2 && criticId === 'perfectionist') t *= 2;
  return Math.round(t);
}

// Twists: a round starts with BASE.twists, and every play after the first brings BASE.refill more. Twists you don't use
// carry over to your next play.
const BASE = { plays: 4, twists: 9, refill: 3, coins: 4, charmSlots: 5, toolSlots: 2, trickSlots: 2, shopSlots: 2, interestCap: 5, reroll: 5 };

/* ---------- starting cubes ---------- */
const CUBES = [
  { id: 'classic', name: 'Classic', text: '72 stickers, 12 of each of the six colours.', unlock: null },
  { id: 'gilded', name: 'Gilded', text: 'One sticker of each colour starts gold.', unlock: { ex: 3, text: 'Beat stage 2.' } },
  { id: 'triad', name: 'Triad', text: 'Only green, yellow and red, so big patterns come easier, but 2 plays a round: 12 twists to start, 6 more after a play.', unlock: { ex: 5, text: 'Reach stage 5.' } },
  { id: 'abstract', name: 'Modded', text: 'Starts with two random charms, but one play fewer each round.', unlock: { win: true, text: 'Solve the cube: win a run.' } },
  { id: 'pocket', name: 'Pocket', n: 2, text: 'A 2×2 cube, with patterns of its own: small faces, quick to fill. 6 twists to start a round, 2 more after each play. 48 stickers, 8 of each colour.', unlock: { ex: 3, text: 'Beat stage 2.' } },
  { id: 'big', name: 'Big', n: 4, text: 'A 4×4 cube, with patterns of its own: big faces, big plays. 120 stickers, 20 of each colour.', unlock: { ex: 5, text: 'Reach stage 5.' } },
];
// How big each cube is, and how many stickers it starts with.
const cubeN = type => (CUBE[type] && CUBE[type].n) || 3;
const startCount = type => (cubeN(type) === 2 ? 48 : cubeN(type) === 4 ? 120 : 72);
// Does this charm or boss fit a cube of size N? (Most fit every size.)
const fitsN = (d, N) => !d.sizes || d.sizes.includes(N);
const CUBE = Object.fromEntries(CUBES.map(c => [c.id, c]));

const PACKS = [
  { id: 'sticker', name: 'Sticker Pack', spr: 'stk:wild', cost: 4, weight: 4, text: 'Choose 1 of 3 special stickers to add to your collection.' },
  { id: 'tool', name: 'Tool Pack', spr: 'swiss', cost: 4, weight: 3, text: 'Choose 1 of 3 tools.' },
  { id: 'study', name: 'Algorithm Pack', spr: 'scroll', cost: 4, weight: 3, text: 'Choose 1 of 3 Algorithms to level up a pattern.' },
  { id: 'portfolio', name: 'Mod Pack', spr: 'present', cost: 5, weight: 2, text: 'Choose 1 of 3 charms.' },
  { id: 'masterwork', name: 'Mega Pack', spr: 'bigchest', cost: 8, weight: 0.35, text: 'Choose 1 of 2 rare or legendary charms.' },
  { id: 'trick', name: 'Trick Pack', spr: 'clubs', cost: 4, weight: 2.5, text: 'Choose 1 of 3 finger tricks.' },
];
const PACK = Object.fromEntries(PACKS.map(p => [p.id, p]));

/* ---------- finger tricks: a few moves you know by heart, done for one twist ----------
   Moves are written the way a cuber does them, outer faces only, and each trick has the hold a real solve uses:
   the triggers with your face held face down (tipped toward you, so its top edge is nearest you), the last-layer
   tricks with it face up (tipped away, its bottom edge nearest you). The hold swaps U, D, F and B for the faces they
   are as you see the cube; R and L stay put. Pons is the same either way. Mirror Cube turns each move the other way. */
const HOLDS = {
  down: { name: 'Face down', map: { D: 'F', F: 'U', U: 'B', B: 'D' } },
  up: { name: 'Face up', map: { U: 'F', F: 'D', D: 'B', B: 'U' } },
  any: { name: 'Either way up', map: {} },
};
const TRICKS = [
  { id: 'trigger', name: 'Trigger', moves: "R U R' U'", hold: 'down', rarity: R.C, cost: 4, spr: 'cw', about: 'Speedcubing’s favourite four moves.' },
  { id: 'lefttrigger', name: 'Left Trigger', moves: "L' U' L U", hold: 'down', rarity: R.C, cost: 4, spr: 'ccw', about: 'The same, mirrored for your left hand.' },
  { id: 'sledge', name: 'Sledgehammer', moves: "R' F R F'", hold: 'down', rarity: R.C, cost: 4, spr: 'clawhammer', about: 'Swings the right and front faces.' },
  { id: 'hedge', name: 'Hedgeslammer', moves: "F R' F' R", hold: 'down', rarity: R.C, cost: 4, spr: 'hammerdrop', about: 'The sledgehammer, the other way round.' },
  { id: 'backtrigger', name: 'Back Trigger', moves: "U R U' R'", hold: 'down', rarity: R.C, cost: 4, spr: 'spiralarrow', about: 'The top first, then the right side.' },
  { id: 'downtrigger', name: 'Down Trigger', moves: "R' D' R D", hold: 'up', rarity: R.C, cost: 4, spr: 'thumbdown', about: 'Works the bottom right corner.' },
  { id: 'double', name: 'Double Trigger', moves: "R U R' U' R U R' U'", hold: 'down', rarity: R.U, cost: 5, spr: 'juggler', about: 'Two triggers, back to back.' },
  { id: 'wrapped', name: 'Wrapped Trigger', moves: "F R U R' U' F'", hold: 'up', rarity: R.U, cost: 5, spr: 'wrapstar', about: 'A trigger wrapped in a front turn.' },
  { id: 'insert', name: 'Corner Insert', moves: "U R U' R' U' F' U F", hold: 'up', rarity: R.U, cost: 5, spr: 'jigsawbox', about: 'Drops a corner and an edge in together.' },
  { id: 'edgecycle', name: 'Edge Cycle', moves: "R U' R U R U R U' R' U' R2", hold: 'up', rarity: R.R, cost: 6, spr: 'cycle', about: 'Moves three edges of your face round.' },
  { id: 'cornercycle', name: 'Corner Cycle', moves: "R' F R' B2 R F' R' B2 R2", hold: 'up', rarity: R.R, cost: 6, spr: 'starcycle', about: 'Moves three corners of your face round.' },
  { id: 'pons', name: 'Pons Asinorum', moves: 'R2 L2 U2 D2 F2 B2', hold: 'any', rarity: R.R, cost: 6, spr: 'face:pons', about: 'A half turn of every face. On a solved cube, a checkerboard.' },
];
for (const t of TRICKS) {
  t.n = t.moves.split(' ').length;
  t.text = `${t.about} ${t.n} moves for 1 twist.`;
}
const TRICK = Object.fromEntries(TRICKS.map(t => [t.id, t]));
const TRICK_SELL = 2;

/* ---------- skipping a round: each of the first two rounds of a stage offers a bye token instead ---------- */
const BYES = [
  { id: 'freemod', name: 'Free Mod Pack', spr: 'present', w: 3, text: 'Your next shop has a free Mod Pack.' },
  { id: 'freemega', name: 'Free Mega Pack', spr: 'bigchest', w: 1, minEx: 2, text: 'Your next shop has a free Mega Pack.' },
  { id: 'freetrick', name: 'Free Trick Pack', spr: 'clubs', w: 3, text: 'Your next shop has a free Trick Pack.' },
  { id: 'rerolls', name: 'Reroll Pass', spr: 'dice', w: 3, text: 'Your next shop has 3 free rerolls.' },
  { id: 'doubler', name: 'Prize Doubler', spr: 'prize', w: 3, text: 'The next round you win pays double its reward.' },
  { id: 'fee', name: 'Appearance Fee', spr: 'coins', w: 3, text: '+$8 now.' },
  { id: 'bond', name: 'Savings Bond', spr: 'bank', w: 2, text: '+$1 now for every $5 you have, up to $10.' },
  { id: 'warmup', name: 'Warm-up Lap', spr: 'run', w: 3, text: 'Your next round has +1 play, with its twists, and +2 twists to start.' },
  { id: 'practice', name: 'Practice Session', spr: 'notebook', w: 2, text: 'Level up your two most-played patterns now.' },
  { id: 'haul', name: 'Sticker Haul', spr: 'stk:wild', w: 2, text: 'Add 3 random special stickers to your collection now.' },
  { id: 'rare', name: 'Rare Find', spr: 'star', w: 1, minEx: 2, text: 'Your next shop has a free rare charm in it.' },
];
const BYE = Object.fromEntries(BYES.map(b => [b.id, b]));

/* ---------- something happening at the start of a stage: take it or leave it ---------- */
const EVENTS = [
  { id: 'meetup', name: 'Cube Meetup', spr: 'friends', cost: 4, text: 'Swap tips with other cubers: pay $4 to level up your most-played pattern twice.' },
  { id: 'lubesale', name: 'Lube Sale', spr: 'oildrum', cost: 3, text: 'Pay $3 for +1 twist after every play this stage.' },
  { id: 'sponsor', name: 'Sponsor Deal', spr: 'briefcase', cost: 0, text: 'Get $10 now, but this stage’s boss target is 25% higher.' },
  { id: 'swapmeet', name: 'Swap Meet', spr: 'swap', cost: 0, text: 'Trade your rightmost charm for a random charm one rarity higher.' },
  { id: 'garage', name: 'Garage Sale', spr: 'shop', cost: 2, text: 'Pay $2 for 2 random tools, if you have room.' },
  { id: 'lostfound', name: 'Lost and Found', spr: 'toolbox', cost: 0, text: 'A special sticker with a finish turns up: it joins your collection.' },
];
const EVENT = Object.fromEntries(EVENTS.map(e => [e.id, e]));

/* ---------- pretty patterns: the whole cube, as you hold it, when you play. The best one multiplies the play. ---------- */
const PRETTY = [
  { id: 'sixspot', name: 'Six Spot', x: 2, text: 'Every centre has changed colour since the round began, and all six are different. The middle layers move centres.' },
  { id: 'wire', name: 'Wire', x: 3, text: 'The middle row of each of the four side faces is one colour.' },
  { id: 'plusminus', name: 'Plus Minus', x: 3, text: 'A Cross on three or more faces.' },
  { id: 'superflip', name: 'Superflip', x: 3, text: 'An X on three or more faces.' },
  { id: 'checkered', name: 'Checkered Cube', x: 4, text: 'A Checkerboard on three or more faces.' },
  { id: 'solved', name: 'Solved', x: 10, text: 'Every face is a Full face.' },
];
const PRETTY_BY = Object.fromEntries(PRETTY.map(p => [p.id, p]));

/* ---------- competition tiers: harder rules, each unlocked by winning at the one before ---------- */
const TIERS = [
  { id: 'club', name: 'Club', text: 'The usual rules.' },
  { id: 'state', name: 'State', text: 'Targets are 25% higher.' },
  { id: 'national', name: 'National', text: 'As State, and 1 twist fewer after every play.' },
  { id: 'continental', name: 'Continental', text: 'As National, and everything in the shop costs $1 more, and interest stops $2 sooner. Finger tricks don’t preview the face.', noFace: true },
  { id: 'worlds', name: 'Worlds', text: 'As Continental, but targets are 60% higher, and bosses ask for 25% more again.' },
];
function tierX(tier, stage) {
  if (!tier) return 1;
  return tier >= 4 ? (stage === 2 ? 2 : 1.6) : 1.25;
}

/* ---------- the Daily Scramble: one run a day, the same for everyone, on a cube picked by the date ---------- */
const DAILY_CUBES = ['classic', 'gilded', 'triad', 'abstract'];

/* ---------- medals: earned once, for good. s is medalStats() (run.js). grade: 1 bronze, 2 silver, 3 gold ---------- */
const MEDALS = [
  { id: 'stage3', name: 'Beginner’s Method', grade: 1, spr: 'notebook', text: 'Reach stage 3.', test: s => s.bestEx >= 3 },
  { id: 'stage6', name: 'Last Layer', grade: 2, spr: 'stack', text: 'Reach stage 6.', test: s => s.bestEx >= 6 },
  { id: 'solved', name: 'Solved It', grade: 3, spr: 'podium', text: 'Win a run.', test: s => s.wins >= 1 },
  { id: 'rescramble', name: 'Rescrambler', grade: 2, spr: 'whirlwind', text: 'Win, keep going, and reach the first rescramble.', test: s => s.bestEx >= EXHIBITIONS + 1 },
  { id: 'marathon', name: 'Marathon', grade: 3, spr: 'run', text: 'Reach rescramble 4.', test: s => s.bestEx >= EXHIBITIONS + 4 },
  { id: 'play10k', name: 'Big Play', grade: 1, spr: 'rocket', text: 'Score 10,000 in one play.', test: s => s.bestPlay >= 1e4 },
  { id: 'play1m', name: 'Huge Play', grade: 2, spr: 'boom', text: 'Score 1,000,000 in one play.', test: s => s.bestPlay >= 1e6 },
  { id: 'play100m', name: 'World Record', grade: 3, spr: 'trophy', text: 'Score 100,000,000 in one play.', test: s => s.bestPlay >= 1e8 },
  { id: 'full', name: 'Full Face', grade: 1, spr: 'square', text: 'Play a Full face.', test: s => s.pids.includes('full') },
  { id: 'rainbow', name: 'Rainbow', grade: 1, spr: 'prism', text: 'Play a Rainbow.', test: s => s.pids.includes('rainbow') },
  { id: 'ring', name: 'Ring Leader', grade: 1, spr: 'halo', text: 'Play a Ring.', test: s => s.pids.includes('ring') },
  { id: 'checker', name: 'Checkmate', grade: 2, spr: 'knight', text: 'Play a Checkerboard.', test: s => s.pids.includes('checker') },
  { id: 'pretty', name: 'Pretty Thing', grade: 2, spr: 'rays', text: 'Make a pretty pattern on the whole cube.', test: s => s.pretty.length > 0 },
  { id: 'factory', name: 'Factory Fresh', grade: 3, spr: 'cubes', text: 'Play on a cube that’s Solved.', test: s => s.pretty.includes('solved') },
  { id: 'tricks25', name: 'Fast Fingers', grade: 1, spr: 'cw', text: 'Do 25 finger tricks.', test: s => s.tricks >= 25 },
  { id: 'tricks200', name: 'Muscle Memory', grade: 2, spr: 'handgrip', text: 'Do 200 finger tricks.', test: s => s.tricks >= 200 },
  { id: 'pops5', name: 'Pop Goes the Cube', grade: 1, spr: 'popper', text: 'Have 5 cubies pop out.', test: s => s.pops >= 5 },
  { id: 'byes10', name: 'Rest Day', grade: 1, spr: 'calendar', text: 'Skip 10 rounds.', test: s => s.byes >= 10 },
  { id: 'boss8', name: 'Boss Rush', grade: 2, spr: 'scales', text: 'Beat 8 different bosses.', test: s => s.critics >= 8 },
  { id: 'bossall', name: 'Every Boss', grade: 3, spr: 'crown', text: 'Beat every boss, The Scrambler too.', test: s => s.critics >= CRITICS.length + 1 },
  { id: 'charms50', name: 'Collector', grade: 2, spr: 'chest', text: 'Find 50 charms.', test: s => s.charms >= 50 },
  { id: 'charmsall', name: 'Full Set', grade: 3, spr: 'laurel', text: 'Find every charm.', test: s => s.charms >= CHARMS.length },
  { id: 'rich', name: 'Moneybags', grade: 2, spr: 'coins', text: 'Have $60 at once.', test: s => s.coins >= 60 },
  { id: 'oneplay', name: 'One and Done', grade: 1, spr: 'stopwatch', text: 'Win a round with your first play.', test: s => s.firstPlayWin },
  { id: 'lucky3', name: 'Lucky Streak', grade: 2, spr: 'clover', text: 'Get 3 lucky payouts in one play.', test: s => s.luckyHits >= 3 },
  { id: 'gilded', name: 'Gold Medal', grade: 2, spr: 'goldstack', text: 'Win with the Gilded cube.', test: s => !!s.cubeWins.gilded },
  { id: 'triad', name: 'Three of a Kind', grade: 2, spr: 'leaves', text: 'Win with the Triad cube.', test: s => !!s.cubeWins.triad },
  { id: 'modded', name: 'Fully Modded', grade: 2, spr: 'gears', text: 'Win with the Modded cube.', test: s => !!s.cubeWins.abstract },
  { id: 'state', name: 'State Champion', grade: 2, spr: 'prize', text: 'Win at State.', test: s => s.tierWins.some(t => t >= 1) },
  { id: 'national', name: 'National Champion', grade: 2, spr: 'ticket', text: 'Win at National.', test: s => s.tierWins.some(t => t >= 2) },
  { id: 'continental', name: 'Continental Champion', grade: 3, spr: 'star', text: 'Win at Continental.', test: s => s.tierWins.some(t => t >= 3) },
  { id: 'worlds', name: 'World Champion', grade: 3, spr: 'trophy', text: 'Win at Worlds.', test: s => s.tierWins.includes(4) },
  { id: 'daily3', name: 'Daily Habit', grade: 1, spr: 'sunrise', text: 'Play the Daily Scramble 3 days in a row.', test: s => s.streak >= 3 },
  { id: 'daily7', name: 'Every Day', grade: 2, spr: 'sun', text: 'Play the Daily Scramble 7 days in a row.', test: s => s.streak >= 7 },
  { id: 'dailywin', name: 'Daily Winner', grade: 3, spr: 'podium', text: 'Win a Daily Scramble.', test: s => s.dailyWon },
  { id: 'puzzle5', name: 'Puzzler', grade: 1, spr: 'jigsaw', text: 'Solve 5 puzzles.', test: s => s.puzzles >= 5 },
  { id: 'puzzle3', name: 'Puzzle Master', grade: 2, spr: 'jigsawbox', text: 'Solve 10 puzzles at par, for 3 stars each.', test: s => s.puzzles3 >= 10 },
  { id: 'puzzleall', name: 'Every Puzzle', grade: 3, spr: 'cubes', text: 'Solve every puzzle at par.', test: s => s.puzzles3 >= PUZZLE_COUNT },
  { id: 'blitz', name: 'Speed Solve', grade: 3, spr: 'stopwatch', text: 'Win a Blitz run.', test: s => s.blitzWins >= 1 },
  { id: 'pocket', name: 'Pocket Rocket', grade: 2, spr: 'cubes', text: 'Win with the Pocket cube.', test: s => !!s.cubeWins.pocket },
  { id: 'bigcube', name: 'Big Deal', grade: 2, spr: 'elephant', text: 'Win with the Big cube.', test: s => !!s.cubeWins.big },
  { id: 'firstsolve', name: 'First Solve', grade: 1, spr: 'sprout', text: 'Solve the cube on the title screen.', test: s => s.practiceSolves >= 1 },
  { id: 'realsolve', name: 'Real Solve', grade: 2, spr: 'bullseye', text: 'Solve the title cube from a full scramble.', test: s => s.practiceFull >= 1 },
  { id: 'subminute', name: 'Sub-Minute', grade: 3, spr: 'hourglass', text: 'Solve the title cube from a full scramble in under a minute.', test: s => s.practiceBest != null && s.practiceBest < 60000 },
  { id: 'festive', name: 'Merry Christmas', grade: 1, spr: 'present', text: 'Play between 1 December and 6 January, or open a gift link.', test: s => !!s.festive },
];
const MEDAL = Object.fromEntries(MEDALS.map(m => [m.id, m]));
const GRADE = { 1: { name: 'Bronze', rim: '#C9824A' }, 2: { name: 'Silver', rim: '#C4CDD6' }, 3: { name: 'Gold', rim: '#FFC93D' } };

/* ---------- styles, unlocked by medals: the cube's plastic, the mat, and the backs of pack cards ---------- */
const STYLES = {
  body: [
    { id: 'black', name: 'Black', medal: null, c: '#111111' },
    { id: 'white', name: 'White', medal: 'solved', c: '#E4E4DD' },
    { id: 'stickerless', name: 'Stickerless', medal: 'rainbow', c: '#1C1C1C' },
    { id: 'carbon', name: 'Carbon', medal: 'pops5', c: '#1E1F21' },
    { id: 'gold', name: 'Gold', medal: 'worlds', c: '#B8862B' },
    { id: 'holly', name: 'Holly', medal: 'festive', lock: 'Opens in December', c: '#174A2C' },
  ],
  mat: [
    { id: 'navy', name: 'Navy', medal: null, c: '#142230' },
    { id: 'green', name: 'Green', medal: 'stage3', c: '#10301F' },
    { id: 'crimson', name: 'Crimson', medal: 'boss8', c: '#2E1418' },
    { id: 'purple', name: 'Purple', medal: 'pretty', c: '#24173D' },
    { id: 'slate', name: 'Slate', medal: 'charms50', c: '#22262C' },
    { id: 'snow', name: 'Snow', medal: 'festive', lock: 'Opens in December', c: '#14233A' },
  ],
  back: [
    { id: 'speed', name: 'Speed Mat', medal: null },
    { id: 'red', name: 'Red', medal: 'tricks25' },
    { id: 'gold', name: 'Gold', medal: 'play1m' },
    { id: 'rainbow', name: 'Rainbow', medal: 'daily3' },
    { id: 'wrapped', name: 'Wrapped', medal: 'festive', lock: 'Opens in December' },
  ],
};
