// The pens of the anvil's world: the ground, the bolts, the anvil, the hammer, the star.
// Copied from the app (app/src/booth/forge-art.js, main 8b619db) so this folder stands on its own;
// the only change is how it is handed out: one global, `ForgeArt`, instead of a module.
(function () {
'use strict';
// The world of the anvil's show (forge-show.js) is the poster's: a deep purple ground,
// jagged bolts of magenta, yellow, cyan and white, square bits like pixels, an anvil built
// of pink and yellow blocks with a lit window of nine panes in its middle, a pink hammer
// with two heads — everything cut out with a dark line and a white edge. Here all of it
// is drawn, on any canvas: the stage (forge-scene.js) and the film's own pictures
// (forge-movie.js) use the same pens, so they are one world.
// Flat colours only. Nothing here is see-through: what is drawn is there.
const TAU = Math.PI * 2;

const INK = {
  ground: '#5704A9', deep: '#43038A', line: '#1C022C', white: '#FFFFFF', cream: '#FEF7E4',
  pink: '#FB238F', rose: '#E6185D', roseTop: '#FF8FA3', roseSide: '#A90230', crimson: '#C4104C',
  hot: '#F84D95', hotTop: '#FF7DB4', hotSide: '#C20353',
  yellow: '#FDE402', yellowTop: '#FFF87A', gold: '#FFB400', orange: '#FF7A1A',
  cyan: '#17E3F9', blue: '#01B3FD', paleCyan: '#B9F7FF',
};
// the colours things are thrown in: bolts, bits, bursts
const LOUD = [INK.pink, INK.yellow, INK.cyan, INK.white];

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
// (the same numbers every time: a picture that is drawn again looks the same)
function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
// 0 … a little over 1 … 1: something that pops in
const pop = t => { const q = clamp(t); return Math.max(0, 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2); };

// a colour between two (both '#RRGGBB')
function mix(a, b, t) {
  const at = i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp(t)));
  return `#${[1, 3, 5].map(i => at(i).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const poly = points => {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
};
const box = (x, y, w, h, r = 0) => { const path = new Path2D(); path.roundRect(x, y, w, h, r); return path; };

// Shapes cut out like a sticker: all of them get the white edge, then the dark line, then
// each its colour (so the edge runs round the whole thing, not round every part).
function cutOut(ctx, shapes, { edge = 8, line = 4, inner = 2.4 } = {}) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (edge > 0) { ctx.strokeStyle = INK.white; ctx.lineWidth = (edge + line) * 2; shapes.forEach(shape => ctx.stroke(shape.path)); }
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = line * 2;
  shapes.forEach(shape => ctx.stroke(shape.path));
  shapes.forEach(shape => {
    ctx.fillStyle = shape.fill;
    ctx.fill(shape.path);
    if (inner > 0 && !shape.bare) { ctx.lineWidth = inner; ctx.stroke(shape.path); }
  });
}

// ---------- the ground ----------
function drawGround(ctx, w, h) {
  ctx.fillStyle = INK.ground;
  ctx.fillRect(0, 0, w, h);
}

// The bolts that stand behind everything: lightning from near the middle out past the
// edge, as on the poster — few, wide, each one whole shape of one colour, each in its own
// place round the middle (neighbours differ in colour and do not lie over each other).
// Each is { angle, from (how near the middle its tip is, 0…1 of the reach), wide, color,
// level (after which blow it is there), steps }. Made once, by a seed.
const BOLT_LEVELS = [0, 3, 1, 2, 0, 3, 2, 1, 0, 3, 1, 2, 0, 3, 2, 1, 0, 3];
const BOLT_SHAPE = [{ from: 0.6, wide: 0.1 }, { from: 0.54, wide: 0.105 }, { from: 0.47, wide: 0.11 }, { from: 0.4, wide: 0.115 }];
// (three colours in turn, so no two neighbours are alike and every level has all of them; a few are white)
const BOLT_COLORS = BOLT_LEVELS.map((_, slot) => ([6, 10, 15].includes(slot) ? INK.white : [INK.pink, INK.yellow, INK.cyan][slot % 3]));
function makeBolts(seed = 7) {
  const rand = seeded(seed);
  const turn = rand() * TAU;
  return BOLT_LEVELS.map((level, slot) => {
    const kinks = 2 + (rand() < 0.35 ? 1 : 0);
    const first = rand() < 0.5 ? 1 : -1;
    return {
      angle: turn + ((slot + (rand() - 0.5) * 0.36) / BOLT_LEVELS.length) * TAU,
      level, color: BOLT_COLORS[slot],
      from: BOLT_SHAPE[level].from * (0.94 + rand() * 0.16), wide: BOLT_SHAPE[level].wide * (0.85 + rand() * 0.35),
      // its zigzag: how far past its tip each joint is (of the reach), and to which side it steps
      steps: Array.from({ length: kinks }, (_, k) => ({ at: 0.13 + k * 0.2 + rand() * 0.06, side: (k % 2 ? -first : first) * (0.9 + rand() * 0.25) })),
    };
  });
}
// The dark bolts behind the loud ones: a shade of the ground and no edge — they give the
// ground its depth and are never in the way.
function makeDim(seed = 23) {
  return makeBolts(seed).filter(bolt => bolt.level < 2).map(bolt => ({ ...bolt, color: INK.deep, wide: bolt.wide * 1.8, from: bolt.from * 0.72, dim: true }));
}

// One bolt, as points (in units of the reach, the middle at 0,0): a tip, then a body that
// widens outwards and steps aside at every joint — by less than it is wide, so it stays
// one piece — out to 1.5 (past every corner).
function boltPoints(bolt) {
  const far = 1.5;
  const ux = Math.cos(bolt.angle);
  const uy = Math.sin(bolt.angle);
  const left = [];
  const right = [];
  const at = (r, s) => [ux * r - uy * s, uy * r + ux * s];
  let shift = 0;
  for (const joint of bolt.steps) {
    const half = bolt.wide * (0.5 + joint.at * 1.9);
    const next = shift + joint.side * half * 1.2;
    const r = bolt.from + joint.at;
    // (a joint is a barb: both sides run a little on, then jump aside and back)
    left.push(at(r + half * 0.5, shift - half), at(r - half * 0.35, next - half));
    right.push(at(r + half * 0.5, shift + half), at(r - half * 0.35, next + half));
    shift = next;
  }
  const end = bolt.wide * (0.5 + (far - bolt.from) * 1.9);
  left.push(at(far, shift - end));
  right.push(at(far, shift + end));
  return [at(bolt.from, 0), ...left, ...right.reverse()];
}

// How far the bolts reach on a stage `w` wide and `h` high, as [across, up and down]:
// their tips stand on an oval that follows the stage, so a wide stage has them at its
// top and bottom too (on a circle most of those were out of sight).
function boltReach(w, h) {
  const across = w * 0.62;
  return [across, clamp(h * 0.62, across * 0.7, across * 1.4)];
}

// `reach`: boltReach(); `grow`: 0 (not there) … 1. A bolt that is there stands still:
// nothing in the ground crawls (bolts that turned and breathed all the time made their
// edges flicker).
function drawBolt(ctx, bolt, cx, cy, [across, down], grow = 1) {
  if (grow <= 0.01) return;
  const path = poly((bolt.points ??= boltPoints(bolt)).map(([x, y]) => [cx + x * across * grow, cy + y * down * grow]));
  if (!bolt.dim) {
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 4;
    ctx.strokeStyle = bolt.color === INK.white ? INK.cyan : INK.white;
    ctx.lineWidth = Math.max(6, across * 0.014);
    ctx.stroke(path);
  }
  ctx.fillStyle = bolt.color;
  ctx.fill(path);
}

// The jagged burst of the poster's middle: rings of spikes, one colour inside the other.
// `r`: the radius of the outermost; `layers`: the colours from the outside in.
function burstPath(r, spikes, seed, deep = 0.62) {
  const rand = seeded(seed);
  const points = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i / (spikes * 2)) * TAU + (rand() - 0.5) * 0.12;
    const d = i % 2 ? r * deep * (0.85 + rand() * 0.25) : r * (0.8 + rand() * 0.3);
    points.push([Math.cos(angle) * d, Math.sin(angle) * d]);
  }
  return poly(points);
}
function drawBurst(ctx, x, y, r, { layers = [INK.cyan, INK.pink, INK.yellow, INK.cream], spikes = 14, seed = 3, turn = 0, edge = 0.03 } = {}) {
  if (r <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 4;
  layers.forEach((color, i) => {
    const path = burstPath(r * (1 - i * (0.72 / layers.length)), spikes + (i % 2) * 3, seed + i * 11);
    if (i === 0 && edge > 0) { ctx.strokeStyle = INK.white; ctx.lineWidth = r * edge * 2; ctx.stroke(path); }
    ctx.fillStyle = color;
    ctx.fill(path);
  });
  ctx.restore();
}

// a square bit, like a pixel (the poster is full of them)
function drawBit(ctx, x, y, size, color, edge = true) {
  if (edge) { ctx.fillStyle = INK.white; ctx.fillRect(x - size / 2 - size * 0.14, y - size / 2 - size * 0.14, size * 1.28, size * 1.28); }
  ctx.fillStyle = color;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

// a sparkle of four points
const SPARK = 'M0 -100Q12 -12 100 0Q12 12 0 100Q-12 12 -100 0Q-12 -12 0 -100Z';
function drawSpark(ctx, x, y, size, turn = 0, color = INK.white) {
  if (size <= 0.3) return;
  const path = new Path2D(SPARK);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = 24;
  ctx.stroke(path);
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}

// ---------- the anvil ----------
// Blocks, as the poster piles them: a wide slab on top, a waist, a wide foot, and in the
// middle the window of nine panes. Units: 300 wide, 214 high; (0, 0) is the middle of
// the slab's upper face — where the clay lies. Each block: its front face (x, y, w, h),
// its colour, whether its upper face and its right side show, and how deep it is.
const BLOCKS = [
  // the waist (under the slab: no upper faces)
  { x: -118, y: 52, w: 48, h: 30, c: 'rose' }, { x: 70, y: 52, w: 48, h: 30, c: 'rose', side: 1 },
  { x: -98, y: 86, w: 36, h: 28, c: 'rose' }, { x: 62, y: 86, w: 36, h: 28, c: 'rose', side: 1 },
  { x: -122, y: 118, w: 52, h: 28, c: 'yellow', top: 1, deep: 9 }, { x: 70, y: 118, w: 52, h: 28, c: 'yellow', top: 1, side: 1, deep: 9 },
  // the foot
  { x: -150, y: 150, w: 58, h: 50, c: 'rose', top: 1, deep: 12 }, { x: -88, y: 150, w: 44, h: 50, c: 'yellow', top: 1, deep: 12 },
  { x: -40, y: 150, w: 80, h: 50, c: 'yellow', top: 1, deep: 12 }, { x: 44, y: 150, w: 44, h: 50, c: 'yellow', top: 1, deep: 12 },
  { x: 92, y: 150, w: 58, h: 50, c: 'rose', top: 1, side: 1, deep: 12 },
  // the slab (it hangs over the waist: drawn last)
  { x: -150, y: 14, w: 52, h: 34, c: 'rose', top: 1, deep: 14 }, { x: -94, y: 14, w: 188, h: 34, c: 'rose', top: 1, deep: 14 }, { x: 98, y: 14, w: 52, h: 34, c: 'rose', top: 1, side: 1, deep: 14 },
];
const FACES = { rose: [INK.rose, INK.roseTop, INK.roseSide], yellow: [INK.yellow, INK.yellowTop, INK.orange] };
const ANVIL = { wide: 300, high: 214, window: { x: 0, y: 98 } };

// `panes`: the nine colours of the window, row by row (default: lit, as on the poster);
// `jolt`: 0 … 1, the blocks are knocked about (a blow); `squash`: 0 … 0.2, it gives way
function drawAnvil(ctx, x, y, s, { panes = null, jolt = 0, squash = 0, seed = 5 } = {}) {
  const rand = seeded(seed);
  ctx.save();
  ctx.translate(x, y + 200 * s * squash);
  ctx.scale(s * (1 + squash * 0.35), s * (1 - squash));
  const shapes = [{ path: box(-68, 44, 136, 110, 3), fill: INK.crimson }];
  for (const block of BLOCKS) {
    const [front, top, side] = FACES[block.c];
    const deep = block.deep ?? 0;
    const dx = (rand() - 0.5) * 16 * jolt;
    const dy = (rand() - 0.5) * 12 * jolt - Math.abs(block.x + block.w / 2) * 0.02 * jolt;
    const { w, h } = block;
    const bx = block.x + dx;
    const by = block.y + dy;
    if (block.top) shapes.push({ path: poly([[bx, by], [bx + deep, by - deep], [bx + w + deep, by - deep], [bx + w, by]]), fill: top });
    if (block.side) shapes.push({ path: poly([[bx + w, by], [bx + w + (deep || 10), by - (deep || 10)], [bx + w + (deep || 10), by + h - (deep || 10)], [bx + w, by + h]]), fill: side });
    shapes.push({ path: box(bx, by, w, h, 2), fill: front });
  }
  cutOut(ctx, shapes, { edge: 7, line: 3.2, inner: 2.2 });
  // the window: an orange frame, nine panes
  ctx.fillStyle = INK.orange;
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = 2.4;
  const frame = box(-45, 55, 90, 86, 3);
  ctx.fill(frame);
  ctx.stroke(frame);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = panes?.[i] ?? INK.cream;
    ctx.fillRect(-38 + (i % 3) * 27, 62 + Math.floor(i / 3) * 25.5, 22, 21);
  }
  ctx.restore();
}

// ---------- the hammer ----------
// Its grip is at (0, 0) and its handle runs along +x; the two heads stand across the far
// end. `flip`: mirrored (the grip at the right). Units: 240 long, the heads 216 across.
const HAMMER = { hub: 190, head: 62, reach: 108 };
function octagon(cx, cy, r) {
  return poly(Array.from({ length: 8 }, (_, i) => [cx + Math.cos((i + 0.5) / 8 * TAU) * r, cy + Math.sin((i + 0.5) / 8 * TAU) * r]));
}
function drawHammer(ctx, x, y, s, angle = 0, { flip = false } = {}) {
  const hub = HAMMER.hub;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(angle);
  ctx.scale(s, s);
  const shapes = [
    // the handle, its black stripe, the collar, the yellow neck
    { path: box(40, -11, hub - 62, 22, 3), fill: INK.pink },
    { path: box(52, -5, hub - 96, 10, 2), fill: INK.line, bare: true },
    ...[0, 13, 26, 39].map(at => ({ path: box(at, -15, 12, 30, 5), fill: INK.hot })),
    { path: box(hub - 58, -15, 15, 30, 4), fill: INK.hot },
    { path: box(hub - 43, -12, 20, 24, 3), fill: INK.yellow },
    // the heads: an eight-sided block each, its rim darker
    { path: octagon(hub, -HAMMER.head, 46), fill: INK.hotSide }, { path: octagon(hub, HAMMER.head, 46), fill: INK.hotSide },
    { path: octagon(hub - 4, -HAMMER.head - 4, 37), fill: INK.hot, bare: true }, { path: octagon(hub - 4, HAMMER.head - 4, 37), fill: INK.hot, bare: true },
    // the hub
    { path: box(hub - 26, -26, 52, 52, 8), fill: INK.yellow },
    { path: box(hub - 16, -16, 32, 32, 6), fill: INK.line, bare: true },
  ];
  cutOut(ctx, shapes, { edge: 7, line: 3.2, inner: 2.2 });
  // the white bits: five on the hub, two on each head, and the slit by the hub
  ctx.fillStyle = INK.white;
  [[0, 0], [-7, -7], [7, -7], [-7, 7], [7, 7]].forEach(([dx, dy]) => ctx.fillRect(hub + dx - 3, dy - 3, 6, 6));
  [-1, 1].forEach(side => {
    ctx.fillRect(hub - 22, side * (HAMMER.head + 16) - 5, 9, 9);
    ctx.fillRect(hub - 10, side * (HAMMER.head + 27) - 5, 9, 9);
    ctx.strokeStyle = INK.line;
    ctx.lineWidth = 2;
    const slit = box(hub - 20, side * 34 - 3, 40, 6, 3);
    ctx.fill(slit);
    ctx.stroke(slit);
  });
  ctx.restore();
}

// ---------- the star ----------
// A star of five points, as points round it: `sharp` 0 (a round thing with five soft
// bumps) … 1 (a star with straight edges); `count`: how many points along its edge.
function starOutline(r, sharp = 1, count = 60, turn = -Math.PI / 2) {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const d = i % 2 ? r * lerp(0.86, 0.5, sharp) : r * lerp(0.98, 1, sharp);
    const a = turn + (i / 10) * TAU;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  const per = count / 10;
  return Array.from({ length: count }, (_, i) => {
    const k = Math.floor(i / per);
    const f = (i % per) / per;
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 10];
    const x = lerp(ax, bx, f);
    const y = lerp(ay, by, f);
    // (soft: its edges bulge out to a round)
    const round = Math.hypot(x, y) || 1;
    const out = lerp(r * (0.9 + 0.08 * Math.cos(5 * (Math.atan2(y, x) - turn))), round, sharp);
    return { x: (x / round) * out, y: (y / round) * out };
  });
}

// The finished star: gold, cut like a gem (every point a light and a dark half), with the
// white edge, the dark line and the pink shadow of the poster's yellow letters.
function drawStar(ctx, x, y, r, { turn = 0, shadow = true, edge = 0.11 } = {}) {
  if (r <= 0.5) return;
  const corner = i => { const d = i % 2 ? r * 0.5 : r; const a = -Math.PI / 2 + (i / 10) * TAU; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const outline = poly(Array.from({ length: 10 }, (_, i) => corner(i)));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineJoin = 'round';
  if (shadow) { ctx.save(); ctx.translate(r * 0.09, r * 0.11); ctx.fillStyle = INK.pink; ctx.strokeStyle = INK.pink; ctx.lineWidth = r * (edge + 0.05) * 2; ctx.stroke(outline); ctx.fill(outline); ctx.restore(); }
  ctx.strokeStyle = INK.white;
  ctx.lineWidth = r * (edge + 0.05) * 2;
  ctx.stroke(outline);
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = r * 0.05 * 2;
  ctx.stroke(outline);
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = corner(i);
    const [bx, by] = corner((i + 1) % 10);
    ctx.fillStyle = [INK.yellowTop, INK.yellow, INK.yellow, INK.gold, INK.gold, INK.orange, INK.gold, INK.yellow, INK.yellowTop, INK.yellowTop][i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // its shine: two white bits, like the hammer's
  ctx.fillStyle = INK.white;
  ctx.fillRect(-r * 0.3, -r * 0.34, r * 0.13, r * 0.13);
  ctx.fillRect(-r * 0.14, -r * 0.5, r * 0.09, r * 0.09);
  ctx.restore();
}

// ---------- the poster's letters, on a canvas ----------
// Yellow, a dark line, a white edge, a pink shadow, leaning. (The page's own words are
// written in CSS the same way: forge-show.css.) `font`: a family the page has loaded.
function drawWord(ctx, text, x, y, size, { turn = -0.08, color = INK.yellow, shadow = INK.pink, font = '"Dela Gothic One", "Hiragino Sans", sans-serif' } = {}) {
  if (size <= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = shadow;
  ctx.strokeStyle = shadow;
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(text, size * 0.07, size * 0.09);
  ctx.strokeStyle = INK.white;
  ctx.lineWidth = size * 0.2;
  ctx.strokeText(text, 0, 0);
  ctx.strokeStyle = INK.line;
  ctx.lineWidth = size * 0.09;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

window.ForgeArt = { INK, LOUD, seeded, pop, mix, cutOut, drawGround, makeBolts, makeDim, boltPoints, boltReach, drawBolt, burstPath, drawBurst, drawBit, drawSpark, ANVIL, drawAnvil, HAMMER, drawHammer, starOutline, drawStar, drawWord };
})();
