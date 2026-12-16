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
  { id: 'checker', name: 'Checkerboard', pts: 100, mult: 7, lp: 40, lm: 4, cells: [0, 1, 2, 3, 4, 5, 6, 7, 8], two: true, text: 'An X in one colour and the edges in another.' },
  { id: 'ring', name: 'Ring', pts: 120, mult: 8, lp: 50, lm: 4, cells: [0, 1, 2, 3, 5, 6, 7, 8], text: 'All eight around the centre, one colour.' },
  { id: 'full', name: 'Full face', pts: 200, mult: 12, lp: 60, lm: 5, cells: [0, 1, 2, 3, 4, 5, 6, 7, 8], text: 'All nine one colour.' },
];
const PAT = Object.fromEntries(PATTERNS.map((p, i) => [p.id, Object.assign(p, { rank: i })]));
const BIG_PATTERNS = ['cross', 'x', 'checker', 'ring', 'full'];

/* ---------- charms ----------
   Hooks (all optional):
   sticker(x, ch, s, cell)   each time a scoring sticker triggers
   retrig(x, ch, s, cell, i) extra triggers for a scoring sticker (i = its place in scoring order)
   held(x, ch)               after the stickers: things elsewhere on the cube
   play(x, ch)               the charm's own effect
   after(r, ch, res)         after a real play (not a preview): growing and shrinking charms
   roundStart(r, ch), roundEnd(r, ch) -> $ earned, study(r, ch)
   mods {twists, plays, toolSlots, interestCap}, flag 'name' for rule changes, val(ch) for the current value.
   Copiers (Copycat, Knock-off) copy sticker, retrig, held, play and roundEnd. */
const R = { C: 1, U: 2, R: 3, L: 4 };
const RARITY = { 1: 'Common', 2: 'Uncommon', 3: 'Rare', 4: 'Legendary' };
const patBonus = (id, pid, n, kind = 'm') => (x) => { if (x.pid === pid) (kind === 'm' ? x.mul(n) : x.xm(n)); };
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
  { id: 'cornerstone', name: 'Corner Cutting', spr: 'cornerburst', rarity: R.C, cost: 4, text: 'Corner stickers give +4 mult when they score.', sticker: (x, ch, s, cell) => { if (CORNER_CELLS.includes(cell)) x.mul(4); } },
  { id: 'edging', name: 'Edge Pairing', spr: 'jigsaw', rarity: R.C, cost: 4, text: 'Edge stickers give +20 points when they score.', sticker: (x, ch, s, cell) => { if (EDGE_CELLS.includes(cell)) x.pts(20); } },
  { id: 'halfmeasure', name: 'Half Measure', spr: 'halfheart', rarity: R.C, cost: 4, text: '+20 mult if 3 or fewer stickers score.', play: x => { if (x.n <= 3) x.mul(20); } },
  { id: 'firstimpression', name: 'First Impression', spr: 'tophat', rarity: R.C, cost: 4, text: '+20 mult on your first play of each round.', play: x => { if (x.firstPlay) x.mul(20); } },
  { id: 'eye', name: 'Eye for Detail', spr: 'magnify', rarity: R.C, cost: 4, text: '+10 mult if a special sticker scores.', play: x => { if (x.scoring.some(s => x.special(s))) x.mul(10); } },
  { id: 'doodle', name: 'Spare Stickers', spr: 'paper', rarity: R.C, cost: 4, text: '+3 points for every sticker still in your bag.', play: x => { if (x.bagLeft) x.pts(3 * x.bagLeft); } },
  { id: 'ambidextrous', name: 'Ambidextrous', spr: 'palm', rarity: R.C, cost: 4, text: '+4 twists every round.', mods: { twists: 4 } },
  { id: 'commission', name: 'Prize Money', spr: 'prize', rarity: R.C, cost: 4, text: 'Earn $3 at the end of every round.', roundEnd: () => 3 },
  { id: 'tipjar', name: 'Tip Jar', spr: 'jar', rarity: R.C, cost: 4, text: 'Earn $1 more for every play you didn’t need.', roundEnd: r => r.round.playsLeft },
  { id: 'piggy', name: 'Piggy Bank', spr: 'piggy', rarity: R.C, cost: 4, text: 'Earn up to $5 more interest.', mods: { interestCap: 5 } },
  { id: 'gelato', name: 'Ice Pop', spr: 'icepop', rarity: R.C, cost: 5, text: '+100 points, 5 fewer after every play. Melts at 0.', init: () => ({ p: 100 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => x.pts(ch.st.p), after: (r, ch) => { ch.st.p -= 5; if (ch.st.p <= 0) ch.gone = true; } },
  { id: 'wetpaint', name: 'Fresh Lube', spr: 'drop', rarity: R.C, cost: 5, text: '+20 mult, 4 less after every round. Wears off at 0.', init: () => ({ m: 20 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => x.mul(ch.st.m), roundEnd: (r, ch) => { ch.st.m -= 4; if (ch.st.m <= 0) ch.gone = true; return 0; }, noCopyEnd: true },
  { id: 'patron', name: 'Sponsor', spr: 'briefcase', rarity: R.C, cost: 4, text: 'Earn $2 whenever you play a Line.', play: x => { if (x.pid === 'line') x.cash(2); } },
  { id: 'fanclub', name: 'Fan Club', spr: 'megaphone', rarity: R.C, cost: 4, text: '+15 mult in boss rounds.', play: x => { if (x.criticRound) x.mul(15); } },
  { id: 'toolbelt', name: 'Tool Belt', spr: 'toolbox', rarity: R.C, cost: 4, text: '+1 tool slot.', mods: { toolSlots: 1 } },
  { id: 'safetyglass', name: 'Safety Glass', spr: 'goggles', rarity: R.C, cost: 4, text: 'Glass stickers never shatter.', flag: 'safetyglass' },
  { id: 'wildflower', name: 'Wildflower', spr: 'flower', rarity: R.C, cost: 4, text: 'Wild stickers give +20 points and +3 mult when they score.', sticker: (x, ch, s) => { if (x.kind(s) === 'wild') { x.pts(20); x.mul(3); } } },
  { id: 'bargain', name: 'Bargain Bin', spr: 'pricetag', rarity: R.C, cost: 4, text: 'Everything in the shop costs $1 less.', flag: 'bargain' },
  // ----- uncommon -----
  { id: 'speedcuber', name: 'Speedcuber', spr: 'stopwatch', rarity: R.U, cost: 6, text: '+1 mult for every twist you haven’t used this round.', play: x => { if (x.twistsLeft > 0) x.mul(x.twistsLeft); } },
  { id: 'godsnumber', name: 'God’s Number', spr: 'd20', rarity: R.U, cost: 6, text: '+1 mult for every twist you’ve used this round, up to 20. (Any cube can be solved in 20 moves.)', play: x => { const n = Math.min(20, x.twistsUsed); if (n) x.mul(n); } },
  { id: 'smudge', name: 'Two-Tone', spr: 'yinyang', rarity: R.U, cost: 6, text: 'Red and orange count as one colour, and so do blue and green.', flag: 'smudge' },
  { id: 'centrepiece', name: 'Centre Cap', spr: 'bullseye', rarity: R.U, cost: 6, text: '×1.5 mult when the centre sticker scores.', sticker: (x, ch, s, cell) => { if (cell === CENTRE_CELL) x.xm(1.5); } },
  { id: 'gallerywall', name: 'Collection Shelf', spr: 'shelf', rarity: R.U, cost: 6, text: '+4 mult for each different pattern you’ve played this round, this one too.', play: x => x.mul(4 * x.patternsThisRound) },
  { id: 'stilllife', name: 'Inspection Time', spr: 'inspect', rarity: R.U, cost: 6, text: '×3 mult if you play without twisting since your last play.', play: x => { if (!x.twistedSinceLast) x.xm(3); } },
  { id: 'prism', name: 'Prism', spr: 'prism', rarity: R.U, cost: 6, text: 'Rainbows score ×3 mult.', play: patBonus('prism', 'rainbow', 3, 'x') },
  { id: 'chessmaster', name: 'Chessmaster', spr: 'knight', rarity: R.U, cost: 6, text: 'Checkerboards score ×3 mult.', play: patBonus('chessmaster', 'checker', 3, 'x') },
  { id: 'halo', name: 'Halo', spr: 'halo', rarity: R.U, cost: 6, text: 'Rings score ×3 mult.', play: patBonus('halo', 'ring', 3, 'x') },
  { id: 'italic', name: 'Slant', spr: 'cursor', rarity: R.U, cost: 5, text: 'Diagonal Lines score ×2 mult.', play: x => { if (x.pid === 'line' && x.diagonal) x.xm(2); } },
  { id: 'splash', name: 'Everything Counts', spr: 'abacus', rarity: R.U, cost: 6, text: 'Every sticker on the face scores, not just the pattern.', flag: 'splash' },
  { id: 'wristbrace', name: 'Wrist Brace', spr: 'fist', rarity: R.U, cost: 6, text: 'Twisting a middle row or column is free.', flag: 'wristbrace' },
  { id: 'springclean', name: 'Spring Clean', spr: 'broom', rarity: R.U, cost: 6, text: 'Get 2 twists back every time you play.', after: r => { r.round.twistsUsed = Math.max(0, r.round.twistsUsed - 2); } },
  { id: 'nightowl', name: 'Night Owl', spr: 'owl', rarity: R.U, cost: 6, text: '+1 play every round, but 4 fewer twists.', mods: { plays: 1, twists: -4 } },
  { id: 'apprentice', name: 'Grinding', spr: 'weights', rarity: R.U, cost: 6, text: 'Gains +3 mult every time you play a Cross, X, Checkerboard, Ring or Full face.', init: () => ({ m: 0 }), val: ch => `+${ch.st.m} mult`,
    play: (x, ch) => { if (ch.st.m) x.mul(ch.st.m); }, after: (r, ch, res) => { if (BIG_PATTERNS.includes(res.pid)) ch.st.m += 3; } },
  { id: 'snowball', name: 'Snowball', spr: 'snowman', rarity: R.U, cost: 6, text: 'Gains +10 points every play. Melts back to 0 if you play a Single.', init: () => ({ p: 0 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => { if (ch.st.p) x.pts(ch.st.p); }, after: (r, ch, res) => { ch.st.p = res.pid === 'single' ? 0 : ch.st.p + 10; } },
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
  { id: 'midas', name: 'Midas', spr: 'crown', rarity: R.U, cost: 6, text: 'When the centre sticker scores, it turns gold for good.', after: (r, ch, res, api) => { if (res.cells.includes(CENTRE_CELL)) api.goldCentre(); } },
  { id: 'auction', name: 'Auction House', spr: 'auction', rarity: R.U, cost: 6, text: 'Charms sell for their full price.', flag: 'auction' },
  { id: 'rollingstone', name: 'Rolling Stone', spr: 'stonewheel', rarity: R.U, cost: 6, text: 'Gains +15 points every time a stone sticker scores.', init: () => ({ p: 0 }), val: ch => `+${ch.st.p} points`,
    play: (x, ch) => { if (ch.st.p) x.pts(ch.st.p); }, after: (r, ch, res) => { ch.st.p += 15 * res.stones; } },
  { id: 'cleanlines', name: 'Lean Cube', spr: 'feather', rarity: R.U, cost: 6, text: '+2 mult for every sticker fewer than 72 in your collection.', play: x => { const n = 72 - x.collectionSize; if (n > 0) x.mul(2 * n); } },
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
  { id: 'reflection', name: 'Reflection', spr: 'reflect', rarity: R.R, cost: 8, text: '×3 mult if the back face makes the same pattern.', play: x => { if (x.pid !== 'single' && x.backPids.includes(x.pid)) x.xm(3); } },
  { id: 'patina', name: 'Broken In', spr: 'shoe', rarity: R.R, cost: 8, text: 'Gains ×0.15 mult for every round you win.', init: () => ({ x: 1 }), val: ch => `×${fmtX(ch.st.x)} mult`,
    play: (x, ch) => { if (ch.st.x > 1) x.xm(ch.st.x); }, roundEnd: (r, ch) => { ch.st.x = Math.round((ch.st.x + 0.15) * 100) / 100; return 0; }, noCopyEnd: true },
  { id: 'masterpiece', name: 'Full Solve', spr: 'podium', rarity: R.R, cost: 8, text: 'Full faces score ×4 mult.', play: patBonus('masterpiece', 'full', 4, 'x') },
  // ----- legendary (only in Mega Packs) -----
  { id: 'muse', name: 'Perfect Solve', spr: 'laurel', rarity: R.L, cost: 10, text: '×1.5 mult for every Full face on the cube, the front too.', held: x => { for (let i = 0; i < x.fullAll; i++) x.xm(1.5); } },
  { id: 'goldenratio', name: 'Gold Standard', spr: 'goldstack', rarity: R.L, cost: 10, text: 'Gold stickers give ×2 mult when they score.', sticker: (x, ch, s) => { if (x.kind(s) === 'gold') x.xm(2); } },
  { id: 'perpetual', name: 'Perpetual Motion', spr: 'gears', rarity: R.L, cost: 10, text: 'Twists are free.', flag: 'perpetual' },
  { id: 'infinite', name: 'Infinity Cube', spr: 'infinity', rarity: R.L, cost: 10, text: 'Every sticker that scores scores again.', retrig: () => 1 },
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
  { id: 'scraper', name: 'Sticker Scraper', spr: 'cutter', pick: 2, cost: 3, text: 'Remove up to 2 stickers from your collection for good.' },
  { id: 'stamp', name: 'Sticker Printer', spr: 'stamper', pick: 1, cost: 3, text: 'Add 2 copies of 1 sticker to your collection.' },
  { id: 'knife', name: 'Sticker Swap', spr: 'swap', pick: 2, exact: true, cost: 3, text: 'Pick 2 stickers: the first becomes a copy of the second.' },
  { id: 'windfall', name: 'Windfall', spr: 'cash', pick: 0, cost: 3, text: 'Double your money (up to $20 more).' },
  { id: 'notebook', name: 'Notebook', spr: 'notebook', pick: 0, cost: 3, text: 'Level up your most-played pattern.' },
  { id: 'invitation', name: 'Competition Invite', spr: 'ticket', pick: 0, cost: 3, text: 'Get a random charm, if you have room.' },
];
const TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t]));

// Algorithms level up a pattern. (Called studies in the code, so saved runs still load.) Each is named after a real
// speedcubing algorithm, just for fun.
const ALG_NAMES = { single: 'Sune', pair: 'Anti-Sune', rainbow: 'Niklas', line: 'T-Perm', block: 'J-Perm', corners: 'A-Perm', twolines: 'U-Perm', cross: 'H-Perm', x: 'Z-Perm', checker: 'E-Perm', ring: 'N-Perm', full: 'Y-Perm' };
const STUDIES = PATTERNS.map(p => ({ id: 'study_' + p.id, pid: p.id, name: ALG_NAMES[p.id], spr: 'alg:' + p.id, cost: 3, text: `Level up ${p.name}: +${p.lp} points and +${p.lm} mult.` }));
const STUDY = Object.fromEntries(STUDIES.map(s => [s.id, s]));

/* ---------- upgrades: one on offer each stage ---------- */
const UPGRADES = [
  { id: 'easel1', name: 'Core Magnets', spr: 'magnet', text: '+1 charm slot.', mods: { charmSlots: 1 } },
  { id: 'easel2', name: 'Maglev', spr: 'magnetblast', need: 'easel1', text: '+1 more charm slot.', mods: { charmSlots: 1 } },
  { id: 'hands1', name: 'Tensioning', spr: 'screw', text: '+1 play every round.', mods: { plays: 1 } },
  { id: 'hands2', name: 'Pro Tensioning', spr: 'wingscrew', need: 'hands1', text: '+1 more play every round.', mods: { plays: 1 } },
  { id: 'twist1', name: 'Smooth Turning', spr: 'cog', text: '+3 twists every round.', mods: { twists: 3 } },
  { id: 'twist2', name: 'Speed Lube', spr: 'oildrum', need: 'twist1', text: '+3 more twists every round.', mods: { twists: 3 } },
  { id: 'shelf', name: 'Wider Shelf', spr: 'shop', text: '+1 thing for sale in every shop.', mods: { shopSlots: 1 } },
  { id: 'sale1', name: 'Sale Rack', spr: 'shopbag', text: 'Everything in the shop is 25% off.', mods: { discount: 0.25 } },
  { id: 'sale2', name: 'Clearance', spr: 'cart', need: 'sale1', text: 'Everything in the shop is 50% off.', mods: { discount: 0.25 } },
  { id: 'savings1', name: 'Savings Account', spr: 'bank', text: 'Earn up to $5 more interest.', mods: { interestCap: 5 } },
  { id: 'savings2', name: 'Trust Fund', spr: 'strongbox', need: 'savings1', text: 'Earn up to $5 more interest again.', mods: { interestCap: 5 } },
  { id: 'toolrack', name: 'Tool Rack', spr: 'wrench', text: '+1 tool slot.', mods: { toolSlots: 1 } },
  { id: 'reroll', name: 'Reroll Discount', spr: 'dice', text: 'Rerolls cost $2 less.', mods: { rerollOff: 2 } },
  { id: 'brushes', name: 'Bigger Packs', spr: 'box', text: 'Sticker packs offer 5 stickers to choose from.', mods: { stickerChoices: 2 } },
  { id: 'encyclopaedia', name: 'Alg Sheet', spr: 'rulebook', text: 'Algorithm packs always include your most-played pattern.', mods: { studyFocus: 1 } },
];
const UPGRADE = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const UPGRADE_COST = 10;

/* ---------- bosses (the third round of each stage; called critics in the code, so saved runs still load) ---------- */
const CRITICS = [
  { id: 'minimalist', name: 'The Judge', spr: 'scales', minEx: 2, text: 'One play only.' },
  { id: 'contrarian', name: 'Mirror Cube', spr: 'mirror', minEx: 1, text: 'Every twist turns the other way.' },
  { id: 'stickler', name: 'Stiff Cube', spr: 'padlock', minEx: 1, text: 'The middle layers won’t turn.' },
  { id: 'coloursnob', name: 'Sun-Faded', spr: 'sun', minEx: 1, text: 'Two colours have faded to look the same.' },
  { id: 'purist', name: 'Competition Rules', spr: 'tablet', minEx: 1, text: 'Special stickers do nothing.' },
  { id: 'collector', name: 'Coin-Op', spr: 'token', minEx: 1, text: 'Every twist costs $1.' },
  { id: 'pedant', name: 'No Repeats', spr: 'cancel', minEx: 1, text: 'A pattern you’ve already played this round scores nothing.' },
  { id: 'traditionalist', name: 'Method Purist', spr: 'ruler', minEx: 2, text: 'Only the pattern you play first scores this round.' },
  { id: 'grandiose', name: 'Big Cube', spr: 'elephant', minEx: 2, text: 'Patterns of fewer than 5 stickers score nothing.' },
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

const BASE = { plays: 4, twists: 15, coins: 4, charmSlots: 5, toolSlots: 2, shopSlots: 2, interestCap: 5, reroll: 5 };

/* ---------- starting cubes ---------- */
const CUBES = [
  { id: 'classic', name: 'Classic', text: '72 stickers, 12 of each of the six colours.', unlock: null },
  { id: 'gilded', name: 'Gilded', text: 'One sticker of each colour starts gold.', unlock: { ex: 3, text: 'Beat stage 2.' } },
  { id: 'triad', name: 'Triad', text: 'Only green, yellow and red, so big patterns come easier, but 2 plays a round and 20 twists.', unlock: { ex: 5, text: 'Reach stage 5.' } },
  { id: 'abstract', name: 'Modded', text: 'Starts with two random charms, but one play fewer each round.', unlock: { win: true, text: 'Solve the cube: win a run.' } },
];
const CUBE = Object.fromEntries(CUBES.map(c => [c.id, c]));

const PACKS = [
  { id: 'sticker', name: 'Sticker Pack', spr: 'stk:wild', cost: 4, weight: 4, text: 'Choose 1 of 3 special stickers to add to your collection.' },
  { id: 'tool', name: 'Tool Pack', spr: 'swiss', cost: 4, weight: 3, text: 'Choose 1 of 3 tools.' },
  { id: 'study', name: 'Algorithm Pack', spr: 'scroll', cost: 4, weight: 3, text: 'Choose 1 of 3 Algorithms to level up a pattern.' },
  { id: 'portfolio', name: 'Mod Pack', spr: 'present', cost: 5, weight: 2, text: 'Choose 1 of 3 charms.' },
  { id: 'masterwork', name: 'Mega Pack', spr: 'bigchest', cost: 8, weight: 0.35, text: 'Choose 1 of 2 rare or legendary charms.' },
];
const PACK = Object.fromEntries(PACKS.map(p => [p.id, p]));
