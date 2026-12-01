// The page's own script. It draws the two pictures (the anvil's window in the hero, the
// windows of the last section), keeps the two hammers alive, sticks things on as they come
// into view, draws the lines of the diagram, and copies the address. No library;
// forge-art.js (the app's pens) draws.
// If anything here fails, the page takes back its `js` mark: nothing stays hidden.
(function () {
  'use strict';
  var root = document.documentElement;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  // the first picture of a film is asked for when the film is a screen away (not with the page: on a slow
  // line it took the road of the style sheet and the fonts). Without the script, the films in <noscript> stand in.
  // (first of all, and by itself: whatever fails below, the films have their pictures)
  var films = document.querySelectorAll('video[data-poster]');
  var giveStill = function (video) { video.poster = video.getAttribute('data-poster'); video.removeAttribute('data-poster'); };
  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (list) {
      list.forEach(function (entry) { if (entry.isIntersecting) { giveStill(entry.target); near.unobserve(entry.target); } });
    }, { rootMargin: '100% 0px' });
    each(films, function (video) { near.observe(video); });
  } else each(films, giveStill);

  var A = window.ForgeArt;
  if (!A) { root.className = ''; return; }
  var TAU = Math.PI * 2;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var now = function () { return performance.now() / 1000; };
  var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };

  try {
  // ---------- pens shared by the two pictures ----------
  // a canvas as large as its box, sharp on a dense screen (twice at most)
  function fit(canvas) {
    var box = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(box.width));
    var h = Math.max(1, Math.round(box.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h, dpr: dpr };
  }
  // The dark bolts lie behind the whole picture, which is far larger than the app's stage:
  // each is drawn on, past every corner, as a ray that stops widening.
  function rays(bolts, cx, cy, w, h, reach) {
    var far = 1.15 * Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) / Math.min(reach[0], reach[1]);
    bolts.forEach(function (bolt) {
      var ux = Math.cos(bolt.angle);
      var uy = Math.sin(bolt.angle);
      var at = function (r, s) { return [ux * r - uy * s, uy * r + ux * s]; };
      var left = [];
      var right = [];
      var shift = 0;
      bolt.steps.forEach(function (joint) {
        var half = bolt.wide * (0.5 + joint.at * 1.9);
        var next = shift + joint.side * half * 1.2;
        var r = bolt.from + joint.at;
        left.push(at(r + half * 0.5, shift - half), at(r - half * 0.35, next - half));
        right.push(at(r + half * 0.5, shift + half), at(r - half * 0.35, next + half));
        shift = next;
      });
      var end = bolt.wide * (0.5 + (Math.min(far, 3.4) - bolt.from) * 1.9);
      left.push(at(far, shift - end));
      right.push(at(far, shift + end));
      bolt.points = [at(bolt.from, 0)].concat(left, right.reverse());
    });
  }
  // The loud bolts keep to a window: a jagged burst, cut out like everything else on the
  // poster. Its shape is one and the same always; what stands in it stands inside its edge.
  function burst(cx, cy, rx, ry, seed, spikes) {
    var rand = A.seeded(seed);
    var path = new Path2D();
    var n = spikes * 2;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU - Math.PI / 2 + (rand() - 0.5) * 0.08;
      var k = i % 2 ? 0.8 + rand() * 0.04 : 0.97 + rand() * 0.08;
      var x = cx + Math.cos(a) * rx * k;
      var y = cy + Math.sin(a) * ry * k;
      if (i) path.lineTo(x, y); else path.moveTo(x, y);
    }
    path.closePath();
    return path;
  }
  function bitsOf(seed, count) {
    var rand = A.seeded(seed);
    var out = [];
    for (var i = 0; i < count; i++) {
      var a = rand() * TAU;
      var r = 0.5 + rand() * 0.22;
      out.push({ ux: Math.cos(a) * r, uy: Math.sin(a) * r, size: 8 + rand() * 10, color: A.LOUD[i % A.LOUD.length] });
    }
    return out;
  }
  // The still picture, drawn once and kept: the ground with its dark rays (they start from `at`), and on it
  // a window with its bolts and bits (`at.scale` makes its edge and bits finer, for a small one).
  function floor(ctx, w, h, at, dim) {
    A.drawGround(ctx, w, h);
    rays(dim, at.x, at.y, w, h, [at.rx, at.ry]);
    dim.forEach(function (bolt) { A.drawBolt(ctx, bolt, at.x, at.y, [at.rx, at.ry], 1); });
  }
  function pane(ctx, at, loud, bits) {
    var path = burst(at.x, at.y, at.rx, at.ry, at.seed, at.spikes);
    var reach = [at.rx * 0.82, at.ry * 0.82];
    var k = at.scale || 1;
    ctx.save();
    ctx.clip(path);
    ctx.fillStyle = A.INK.deep;
    ctx.fillRect(at.x - at.rx * 1.2, at.y - at.ry * 1.2, at.rx * 2.4, at.ry * 2.4);
    loud.forEach(function (bolt) { bolt.points = null; A.drawBolt(ctx, bolt, at.x, at.y, reach, 1); });
    bits.forEach(function (bit) { A.drawBit(ctx, at.x + bit.ux * at.rx, at.y + bit.uy * at.ry, bit.size * k, bit.color); });
    ctx.restore();
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 6;
    ctx.strokeStyle = A.INK.line;
    ctx.lineWidth = 15 * k;
    ctx.stroke(path);
    ctx.strokeStyle = A.INK.white;
    ctx.lineWidth = 8 * k;
    ctx.stroke(path);
  }

  // ---------- the hammer that is alive: over an anvil, in a window of bolts ----------
  // It stands in `stage` (a button, and a word of sound) and is drawn on `ground`, the canvas behind
  // the whole of `host`. `paint(ctx, w, h, at)` draws what keeps still for the place `at`.
  function smith(host, ground, stage, paint) {
    var button = stage && stage.querySelector('.strike');
    if (!host || !ground || !button) return;
    var boom = stage.querySelector('.boom');
    var boomWord = stage.querySelector('[data-boom]');
    var WORDS = ['ドン!', 'ピコッ!', 'ドーン!!', 'カーン!', 'ポン!'];
    var EVERY = 3;                      // a blow every three seconds…
    var AUTO = 4;                       // …four times after it comes into view; then a tap is a blow
    var SWAY = 4;                       // after its last blow it sways, less and less, and is still within four seconds
    var GAP = 0.45;                     // and never two within 0.45 s (never three bursts in a second)
    var REST = -0.62;                   // how the hammer leans when it waits
    var kept = document.createElement('canvas');   // the still part of the picture
    var keptFor = '';
    var seen = true;
    var left = AUTO;                    // blows it still gives by itself
    var byHand = false;                 // the blow that comes was asked for by a tap
    var blowAt = now() + 1.6;           // when the hammer next lands (Infinity: not until a tap)
    var hitAt = -9;                     // when it last landed
    var count = 0;
    var sparks = [];
    var raf = 0;
    var timer = 0;

    var place = function () {
      var h = host.getBoundingClientRect();
      var b = button.getBoundingClientRect();
      var rx = Math.min(b.width * (window.innerWidth >= 980 ? 0.55 : 0.5), b.height / 2.24);
      var ry = rx * 1.06;
      var u = rx / 322;
      var cx = b.left - h.left + b.width / 2;
      var cy = b.top - h.top + b.height / 2;
      var foot = cy + ry * 0.6;
      return { u: u, cx: cx, cy: cy, rx: rx, ry: ry, ax: cx - 20 * u, ay: foot - A.ANVIL.high * u, left: b.left - h.left, top: b.top - h.top };
    };

    var draw = function () {
      raf = 0;
      var t = now();
      var size = fit(ground);
      var ctx = size.ctx;
      var at = place();
      var u = at.u;
      var key = [size.w, size.h, size.dpr, Math.round(at.cx), Math.round(at.cy), Math.round(at.rx)].join(',');
      if (key !== keptFor) {
        keptFor = key;
        kept.width = ground.width;
        kept.height = ground.height;
        var k = kept.getContext('2d');
        k.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
        paint(k, size.w, size.h, at);
        // where the word of sound comes: inside the window, left of the anvil's top
        boom.style.setProperty('--bx', (at.cx - at.left - at.rx * 0.36).toFixed(1) + 'px');
        boom.style.setProperty('--by', (at.cy - at.top - at.ry * 0.3).toFixed(1) + 'px');
        boom.style.setProperty('--bs', Math.max(13, at.rx * 0.13).toFixed(1) + 'px');
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(kept, 0, 0);
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);

      var quiet = still.matches;
      // the blow, round `blowAt`: it draws back (0.3 s), comes down (0.09 s), and goes back to where it leans (0.4 s)
      var d = t - blowAt;
      var hit = t - hitAt;
      // (when it has given its blows it sways, less and less, and comes to rest: nothing on the page goes on moving by itself)
      var sway = !quiet && idle() && hit >= 0.4 ? clamp(1 - (hit - 0.4) / (SWAY - 0.4), 0, 1) : 0;
      var angle = REST + 0.05 * sway * Math.sin((hit - 0.4) * 2.6);
      var down = 0;
      if (!quiet) {
        if (d > -0.3 && d <= 0) { var back = Math.sin(((d + 0.3) / 0.3) * Math.PI / 2); angle = REST - 0.12 * back; }
        else if (hit >= 0 && hit < 0.4) { var up = hit / 0.4; down = 1 - up * up * (3 - 2 * up); }
        if (d > 0 && d < 0.09) { down = d / 0.09; angle = REST - 0.12; }
      }
      var shake = quiet ? 0 : clamp(1 - hit / 0.34, 0, 1);
      var top = at.ay + 12 * u;
      var panes = null;
      if (!quiet && hit >= 0 && hit < 0.72) {
        // the nine panes of the anvil's window light one after another
        var lead = Math.floor(hit / 0.06);
        panes = [];
        for (var p = 0; p < 9; p++) panes.push(lead - p >= 0 && lead - p < 3 ? [A.INK.yellow, A.INK.cyan, A.INK.pink][(count + p) % 3] : A.INK.cream);
      }
      A.drawAnvil(ctx, at.ax, at.ay, u, { panes: panes, jolt: shake * 0.5, squash: shake * 0.09 });
      if (!quiet && hit >= 0 && hit < 0.22) A.drawBurst(ctx, at.ax, top - 6 * u, (40 + 46 * (hit / 0.22)) * u, { spikes: 11, seed: 3 + count });
      var gripRest = top - 30 * u;
      var gripHit = top - A.HAMMER.reach * u;
      var a = angle + (0.04 - angle) * down;
      A.drawHammer(ctx, at.ax + A.HAMMER.hub * u, gripRest + (gripHit - gripRest) * down, u, a, { flip: true });
      sparks = sparks.filter(function (s) { return t - s.at < s.life; });
      sparks.forEach(function (s) {
        var q = (t - s.at) / s.life;
        var x = s.x + s.vx * q * u;
        var y = s.y + s.vy * q * u + 210 * q * q * u;
        if (s.star) A.drawSpark(ctx, x, y, s.size * u * Math.sin(q * Math.PI), q * 2, s.color);
        else A.drawBit(ctx, x, y, s.size * u * (1 - q * 0.5), s.color);
      });

      if (quiet) return;
      if (d >= 0.09 && hitAt < blowAt) land(t, at);
      // go on while something moves; otherwise sleep until the hammer draws back again
      var busy = (d > -0.32 && d < 0.1) || t - hitAt < 0.8 || sparks.length;
      if (busy) raf = requestAnimationFrame(draw);
      else if (idle() && hit > SWAY) return;      // at rest: drawn again when it is tapped, comes back into view, or changes its size
      else if (seen && !document.hidden) { clearTimeout(timer); timer = setTimeout(wake, idle() ? 66 : Math.max(0, (blowAt - 0.31 - now()) * 1000)); }
    };
    var wake = function () { if (!raf) raf = requestAnimationFrame(draw); };
    var idle = function () { return blowAt === Infinity; };
    var land = function (t, at) {
      hitAt = t;
      count += 1;
      if (byHand) byHand = false; else left -= 1;
      blowAt = left > 0 ? t + EVERY : Infinity;
      var rand = A.seeded(40 + count);
      var y = at.ay + 6 * at.u;
      for (var i = 0; i < 12; i++) {
        var a = -Math.PI * (0.12 + rand() * 0.76);
        var v = 110 + rand() * 150;
        sparks.push({ at: t, life: 0.5 + rand() * 0.25, x: at.ax, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 9 + rand() * 10, color: A.LOUD[i % 4], star: i % 3 === 2 });
      }
      say(WORDS[count % WORDS.length]);
    };
    var say = function (text) {
      boom.classList.remove('is-on');
      boomWord.textContent = text;
      void boom.offsetWidth;
      boom.classList.add('is-on');
    };

    // a tap is one more blow, at once — nothing is counted
    button.addEventListener('click', function () {
      var t = now();
      if (still.matches) { say(WORDS[(count += 1) % WORDS.length]); return; }
      if (t - hitAt < GAP || (blowAt - t < 0.1 && blowAt - t > -0.1)) return;
      blowAt = t;
      byHand = true;
      wake();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (list) {
        var was = seen;
        seen = list[0].isIntersecting;
        if (!seen) { clearTimeout(timer); return; }
        if (!was) left = AUTO;            // back in view: four blows again
        if (left > 0 && (idle() || blowAt < now())) blowAt = now() + 0.8;
        wake();
      }, { threshold: 0.2 }).observe(stage);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && seen) { blowAt = Math.max(blowAt, now() + 0.8); wake(); } });
    var again = function () { keptFor = ''; wake(); };
    if ('ResizeObserver' in window) new ResizeObserver(again).observe(host);
    window.addEventListener('resize', again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    if (still.addEventListener) still.addEventListener('change', again);
    wake();
  }

  // the hero: the window is the anvil's
  var hero = document.querySelector('.hero');
  if (hero) (function () {
    var bolts = A.makeBolts(7);
    var dim = A.makeDim();
    var bits = bitsOf(11, 10);
    smith(hero, hero.querySelector('.hero-ground'), hero.querySelector('.stage'), function (ctx, w, h, at) {
      var win = { x: at.cx, y: at.cy, rx: at.rx, ry: at.ry, seed: 17, spikes: 14 };
      floor(ctx, w, h, win, dim);
      pane(ctx, win, bolts, bits);
    });
  })();

  // the last section: the same hammer, small, at its head — and, where the QR card stands (a wide window),
  // a window of bolts round the card
  var last = document.querySelector('.sec-contact');
  if (last) (function () {
    var card = last.querySelector('.qr-card');
    var all = A.makeBolts(19);
    var few = A.makeBolts(7);
    var deep = A.makeDim(31);
    var dots = bitsOf(5, 10);
    smith(last, last.querySelector('.contact-ground'), last.querySelector('.stage'), function (ctx, w, h, at) {
      var box = last.getBoundingClientRect();
      var c = card.getBoundingClientRect();
      var small = { x: at.cx, y: at.cy, rx: at.rx, ry: at.ry, seed: 17, spikes: 12, scale: 0.6 };
      var qr = c.width ? { x: c.left - box.left + c.width / 2, y: c.top - box.top + c.height / 2, rx: c.width * 1.18, ry: c.height * 0.86, seed: 29, spikes: 13 } : null;
      floor(ctx, w, h, qr || small, deep);
      if (qr) pane(ctx, qr, all, dots);
      pane(ctx, small, few, dots.slice(0, 5));
    });
  })();

  // ---------- the diagram: lines from edge to edge, by the numbers of the boxes ----------
  // (the beads on the lines go once when the diagram comes into view, and once more when a card is pointed at or pressed)
  var flow = function () {};
  var sys = document.querySelector('[data-sys]');
  if (sys) (function () {
    var beads = [];
    var flowEnd = 0;
    flow = function (lead) {
      if (still.matches || now() < flowEnd || !beads.length || !beads[0].beginElementAt) return;
      flowEnd = now() + lead + 3.9;
      beads.forEach(function (go) { go.beginElementAt(lead + go.wait); });
    };
    sys.addEventListener('pointerover', function (event) { if (event.target.closest('.card, .hub')) flow(0); });
    var svg = sys.querySelector('.sys-wires');
    var NS = 'http://www.w3.org/2000/svg';
    var TONE = { phone: '#FF8FB6', ai: '#C9A8FF', ipad: '#FDE402', wall: '#7FE9F7', m5: '#9BE8AE' };
    var PAD = 7;        // between a line's end and the edge it points at
    var TURN = 16;      // the radius of a corner
    var HEAD = 15;      // the length of an arrow head
    var LINE = 5.5;
    // a line through the points with rounded corners; an arrow head at its end, and at its start with `both`
    var route = function (points, both) {
      var pts = points.map(function (p) { return p.slice(); });
      var tip = function (from, to) {
        var len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        var ux = (to[0] - from[0]) / len;
        var uy = (to[1] - from[1]) / len;
        var base = [to[0] - ux * HEAD, to[1] - uy * HEAD];
        var wide = HEAD * 0.62;
        return { base: base, d: 'M' + to[0].toFixed(1) + ' ' + to[1].toFixed(1) + 'L' + (base[0] - uy * wide).toFixed(1) + ' ' + (base[1] + ux * wide).toFixed(1) + 'L' + (base[0] + uy * wide).toFixed(1) + ' ' + (base[1] - ux * wide).toFixed(1) + 'Z' };
      };
      var end = tip(pts[pts.length - 2], pts[pts.length - 1]);
      var start = both ? tip(pts[1], pts[0]) : null;
      pts[pts.length - 1] = end.base;
      if (start) pts[0] = start.base;
      var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
      for (var i = 1; i < pts.length - 1; i++) {
        var p = pts[i - 1], q = pts[i], n = pts[i + 1];
        var a = Math.min(TURN, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2);
        var b = Math.min(TURN, Math.hypot(n[0] - q[0], n[1] - q[1]) / 2);
        d += 'L' + (q[0] - Math.sign(q[0] - p[0]) * a).toFixed(1) + ' ' + (q[1] - Math.sign(q[1] - p[1]) * a).toFixed(1)
          + 'Q' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ' ' + (q[0] + Math.sign(n[0] - q[0]) * b).toFixed(1) + ' ' + (q[1] + Math.sign(n[1] - q[1]) * b).toFixed(1);
      }
      d += 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + pts[pts.length - 1][1].toFixed(1);
      return { d: d, heads: start ? [end.d, start.d] : [end.d] };
    };
    var el = function (name, attrs, parent) {
      var node = document.createElementNS(NS, name);
      for (var key in attrs) node.setAttribute(key, attrs[key]);
      (parent || svg).appendChild(node);
      return node;
    };
    var lay = function () {
      each(sys.querySelectorAll('.wire-tag'), function (tag) { tag.remove(); });
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      if (getComputedStyle(svg).display === 'none') { delete sys.dataset.geo; return; }
      var R = sys.getBoundingClientRect();
      var box = function (name) {
        var q = sys.querySelector('[data-node="' + name + '"]').getBoundingClientRect();
        return { x: q.left - R.left, y: q.top - R.top, w: q.width, h: q.height, cx: q.left - R.left + q.width / 2, cy: q.top - R.top + q.height / 2, r: q.left - R.left + q.width, b: q.top - R.top + q.height };
      };
      var hub = box('hub');
      var r = hub.w / 2;
      var dy = r * 0.44;
      var ring = r * 1.2;                 // the jagged ring behind the server reaches this far: the lines end at it
      var dx = Math.sqrt(ring * ring - dy * dy);
      var side = function (name, left, up) {
        var b = box(name);
        var edge = left ? b.r : b.x;
        var from = [hub.cx + (left ? -dx - PAD : dx + PAD), hub.cy + (up ? -dy : dy)];
        var elbow = (edge + from[0]) / 2;
        var to = [edge + (left ? PAD : -PAD), b.cy];
        return { points: [from, [elbow, from[1]], [elbow, b.cy], to], label: [elbow, (from[1] + b.cy) / 2] };
      };
      var m5 = box('m5');
      var ipad = box('ipad');
      var wires = {
        phone: Object.assign(side('phone', true, true), { both: true }),
        ai: Object.assign(side('ai', false, true), { both: true }),
        ipad: Object.assign(side('ipad', true, false), { both: true }),
        wall: Object.assign(side('wall', false, false), { both: false }),
        // the hammer speaks to the iPad, not to the server: out of its side, up into the iPad's box
        m5: { points: [[m5.x - PAD, m5.cy], [ipad.cx, m5.cy], [ipad.cx, ipad.b + PAD]], label: [(m5.x + ipad.cx) / 2, m5.cy], both: false },
      };
      svg.setAttribute('viewBox', '0 0 ' + R.width.toFixed(1) + ' ' + R.height.toFixed(1));
      beads = [];
      flowEnd = 0;
      var geo = {};
      Object.keys(wires).forEach(function (name, index) {
        var wire = wires[name];
        var made = route(wire.points, wire.both);
        el('path', { d: made.d, class: 'halo', fill: 'none', 'stroke-width': LINE + 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        var line = el('path', { d: made.d, class: 'wire', fill: 'none', stroke: '#2B0F54', 'stroke-width': LINE, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        var len = line.getTotalLength();
        line.style.setProperty('--len', len.toFixed(1));
        line.style.strokeDasharray = len.toFixed(1);
        made.heads.forEach(function (head) { el('path', { d: head, class: 'head', fill: '#2B0F54', stroke: '#2B0F54', 'stroke-width': 2, 'stroke-linejoin': 'round' }); });
        // what goes along the line: a small bead (and one the other way, where things go both ways)
        if (!still.matches) [false].concat(wire.both ? [true] : []).forEach(function (backwards, n) {
          // (it is seen only while it goes: 2.4 s, one after another — all of them have gone in under five seconds)
          var bead = el('circle', { r: 6.5, class: 'dot', fill: TONE[name], stroke: '#2B0F54', 'stroke-width': 2.6, visibility: 'hidden' });
          var move = el('animateMotion', { dur: '2.4s', path: made.d, begin: 'indefinite', calcMode: 'linear' }, bead);
          if (backwards) { move.setAttribute('keyPoints', '1;0'); move.setAttribute('keyTimes', '0;1'); }
          [move, el('set', { attributeName: 'visibility', to: 'visible', dur: '2.4s', begin: 'indefinite' }, bead)].forEach(function (go) { go.wait = index * 0.2 + n * 0.7; beads.push(go); });
        });
        var tag = document.createElement('span');
        tag.className = 'wire-tag';
        tag.textContent = sys.querySelector('[data-node="' + name + '"] .goes b').textContent;
        tag.style.left = wire.label[0].toFixed(1) + 'px';
        tag.style.top = wire.label[1].toFixed(1) + 'px';
        tag.style.background = TONE[name];
        sys.appendChild(tag);
        geo[name] = wire.points;
      });
      sys.dataset.geo = JSON.stringify(geo);
    };
    lay();
    if ('ResizeObserver' in window) new ResizeObserver(lay).observe(sys);
    else window.addEventListener('resize', lay);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(lay);
  })();

  // ---------- things come as they come into view ----------
  var quiet = still.matches;
  // sticker letters, one by one: the words are cut into letters for the moment, then put back whole
  var letters = function (target) {
    var whole = target.innerHTML;
    var n = 0;
    var chunk = function (text, into) {
      var c = document.createElement('span');
      c.className = 'lc';
      Array.from(text).forEach(function (ch) {
        if (ch === ' ') { c.appendChild(document.createTextNode(' ')); return; }
        var s = document.createElement('span');
        s.className = 'lt';
        s.style.setProperty('--d', (n++ * 0.024).toFixed(3) + 's');
        s.textContent = ch;
        c.appendChild(s);
      });
      into.appendChild(c);
    };
    var frag = document.createDocumentFragment();
    each(target.childNodes, function (node) {
      if (node.nodeType === 3) node.nodeValue.split(/( +)/).forEach(function (part) { if (!part) return; if (part.trim()) chunk(part, frag); else frag.appendChild(document.createTextNode(' ')); });
      else if (node.nodeName === 'WBR' || node.nodeName === 'BR') frag.appendChild(node.cloneNode(false));
      else chunk(node.textContent, frag);
    });
    target.setAttribute('aria-label', target.textContent);
    target.textContent = '';
    target.appendChild(frag);
    setTimeout(function () { target.innerHTML = whole; target.removeAttribute('aria-label'); }, n * 24 + 560);
  };
  var countUp = function (b) {
    var to = Number(b.getAttribute('data-count'));
    var t0 = performance.now();
    b.style.minWidth = b.offsetWidth + 'px';
    var step = function (t) {
      var p = clamp((t - t0) / 900, 0, 1);
      b.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  var come = function (target) {
    if (target.classList.contains('is-in')) return;
    if (target.hasAttribute('data-letters')) {
      var shout = target.closest('.shout');
      if (shout) shout.classList.add('is-in');
      setTimeout(function () { target.classList.add('is-in'); letters(target); }, 180);
      return;
    }
    if (target.hasAttribute('data-pop')) {
      var index = Array.prototype.indexOf.call(target.parentNode.querySelectorAll(':scope > [data-pop]'), target);
      target.style.setProperty('--d', (Math.min(index, 5) * 0.09).toFixed(2) + 's');
    }
    target.classList.add('is-in');
    each(target.querySelectorAll('[data-count]'), countUp);
    if (target === sys) flow(0.6);
  };
  var movers = document.querySelectorAll('[data-pop], [data-letters], [data-sys]');
  var plays = document.querySelectorAll('.play-video');
  if (quiet || !('IntersectionObserver' in window)) {
    each(movers, function (m) { m.classList.add('is-in'); var s = m.closest('.shout'); if (s) s.classList.add('is-in'); });
  } else {
    var watch = new IntersectionObserver(function (list) {
      list.forEach(function (entry) { if (entry.isIntersecting) { come(entry.target); watch.unobserve(entry.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
    each(movers, function (m) { watch.observe(m); });
    // the three phones play only while they are on the screen
    var screen = new IntersectionObserver(function (list) {
      list.forEach(function (entry) {
        var v = entry.target;
        if (entry.isIntersecting) { var go = v.play(); if (go && go.catch) go.catch(function () { /* the still picture stays */ }); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    each(plays, function (v) { screen.observe(v); });
  }

  // ---------- the band of words goes sideways as the page is scrolled, and keeps still when the page does ----------
  var band = document.querySelector('.band-run');
  if (band && !quiet && 'IntersectionObserver' in window) {
    var bandUnit = 0;                   // the width of one of its (equal) parts: it comes round after that much
    var bandSeen = false;
    var bandFrame = 0;
    var slide = function () {
      bandFrame = 0;
      if (!bandUnit) bandUnit = band.firstElementChild.offsetWidth;
      band.style.transform = 'translate3d(' + (-(Math.max(0, window.pageYOffset) * 0.4 % bandUnit)).toFixed(1) + 'px, 0, 0)';
    };
    var slideSoon = function () { if (bandSeen && !bandFrame) bandFrame = requestAnimationFrame(slide); };
    new IntersectionObserver(function (list) { bandSeen = list[0].isIntersecting; slideSoon(); }).observe(band);
    window.addEventListener('scroll', slideSoon, { passive: true });
    window.addEventListener('resize', function () { bandUnit = 0; slideSoon(); });
  }

  // ---------- a jump from the bar lands behind four bands of colour ----------
  var bands = document.querySelectorAll('.wipe i');
  // the bands rest out of sight between their two jobs (see .wipe.is-rest)
  var wipe = document.querySelector('.wipe');
  var restTimer = 0;
  var rest = function (after) { if (!wipe) return; clearTimeout(restTimer); restTimer = setTimeout(function () { wipe.classList.add('is-rest'); }, after); };
  rest(900);
  var canWipe = bands.length && bands[0].animate && !quiet;
  each(document.querySelectorAll('a[href^="#"]'), function (link) {
    link.addEventListener('click', function (event) {
      var target = document.getElementById(link.getAttribute('href').slice(1));
      if (!target || !canWipe || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (wipe) wipe.classList.remove('is-rest');
      rest(900);
      each(bands, function (band, i) { band.animate([{ translate: '-104% 0' }, { translate: '0 0' }], { duration: 170, delay: i * 25, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }); });
      setTimeout(function () {
        var top = target.getBoundingClientRect().top + window.pageYOffset;
        window.scrollTo({ top: top, behavior: 'instant' });
        if (history.pushState) history.pushState(null, '', '#' + target.id);
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        each(bands, function (band, i) { band.animate([{ translate: '0 0' }, { translate: '104% 0' }], { duration: 240, delay: 40 + i * 30, easing: 'cubic-bezier(.6,0,.8,.3)', fill: 'forwards' }); });
      }, 260);
    });
  });

  // ---------- the film: a button to press ----------
  each(document.querySelectorAll('.tv'), function (tv) {
    var video = tv.querySelector('video');
    var play = tv.querySelector('.tv-play');
    if (!video || !play) return;
    var end = tv.querySelector('.tv-end');
    // (the film's own bar comes when it plays: until then the yellow button is the one thing to press, and the one stop of the Tab key)
    var run = function () { video.controls = true; var go = video.play(); if (go && go.catch) go.catch(function () {}); video.focus(); };
    play.addEventListener('click', run);
    video.addEventListener('click', function () { if (!video.controls) run(); });
    video.addEventListener('play', function () { tv.classList.add('is-playing'); end.hidden = true; });
    // seen to its end: the way to the app, and once more from the start
    video.addEventListener('ended', function () { end.hidden = false; });
    end.querySelector('.tv-again').addEventListener('click', function () { video.currentTime = 0; run(); });
  });

  // ---------- the address, copied ----------
  each(document.querySelectorAll('.copy'), function (copy) {
    var told = copy.parentNode.querySelector('.copied');
    var tell = function (ok) { if (told) told.textContent = ok ? 'コピーしました' : 'コピーできませんでした'; };
    copy.addEventListener('click', function () {
      var text = copy.getAttribute('data-copy');
      var old = function () {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(area);
        tell(ok);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { tell(true); }, old);
      else old();
    });
  });
  } catch (error) {
    root.className = '';
    if (window.console) console.error(error);
  }
})();
