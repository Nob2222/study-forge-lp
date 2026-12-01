// 九九 たたき, small enough to play on this page: six holes, cards with a sum come up and go
// down, and only the ones whose answer is the number asked for are to be hit. Fifteen
// seconds, or eight right. It is the app's game in its hand's movement (app/games/mechanics/
// whack.js) — written again here, short, so that this folder reads nothing of the app.
// Nothing starts by itself, nothing makes a sound, nothing is sent. One number is kept on
// this device: the best count so far (where nothing can be kept, it plays just the same).
(function () {
  'use strict';
  var box = document.querySelector('[data-whack]');
  if (!box) return;
  var WANTS = [12, 18, 24];           // numbers with three sums and more in the table (a new one each round)
  var SECONDS = 15;
  var GOAL = 8;
  var UP = 1600;                      // how long a card stays up, in ms
  var EVERY = 700;                    // a new card this often
  var holes = Array.prototype.slice.call(box.querySelectorAll('.whack-hole'));
  var want = box.querySelector('[data-want]');
  var bar = box.querySelector('.whack-time i');
  var count = box.querySelector('[data-count]');
  var end = box.querySelector('.whack-end');
  var round = 0;
  var KEY = 'sf-lp-whack-best';
  var best = 0;
  try { best = Math.min(GOAL, Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0)); } catch (error) { /* nothing is kept here */ }
  var game = null;                    // the round that runs: { want, t0, last, cards, right, miss }
  var timer = 0;

  var any = function (list) { return list[Math.floor(Math.random() * list.length)]; };
  var sums = function (n) { var out = []; for (var a = 2; a <= 9; a++) for (var b = 2; b <= 9; b++) if (a * b === n) out.push([a, b]); return out; };
  // a sum that is near the number asked for, and is not it
  var other = function (n) { for (;;) { var pair = [2 + Math.floor(Math.random() * 8), 2 + Math.floor(Math.random() * 8)]; if (pair[0] * pair[1] !== n && Math.abs(pair[0] * pair[1] - n) <= 10) return pair; } };
  var show = function (hole, text) { hole.firstElementChild.textContent = text; hole.setAttribute('aria-label', 'あな ' + (holes.indexOf(hole) + 1) + (text ? '：' + text : '')); };
  var down = function (hole) { hole.pair = null; hole.busy = false; hole.className = 'whack-hole'; show(hole, ''); };
  // (the holes are stops for the Tab key only while a round runs)
  var state = function (name) { box.setAttribute('data-state', name); end.hidden = name !== 'end'; holes.forEach(function (hole) { hole.tabIndex = name === 'play' ? 0 : -1; }); };

  var tick = function () {
    var now = Date.now();
    var left = SECONDS * 1000 - (now - game.t0);
    bar.style.width = Math.max(0, left / (SECONDS * 10)) + '%';
    holes.forEach(function (hole) { if (hole.pair && !hole.busy && now - hole.upAt > UP) down(hole); });
    if (left <= 0 || game.right >= GOAL) { finish(); return; }
    if (now - game.last < EVERY) return;
    game.last = now;
    var free = holes.filter(function (hole) { return !hole.pair; });
    if (free.length <= holes.length - 3) return;            // three up at the most
    // (every other card is a right one, so there is always something to hit)
    var hole = any(free);
    hole.pair = game.cards++ % 2 ? other(game.want) : any(sums(game.want));
    hole.upAt = now;
    hole.className = 'whack-hole is-up';
    show(hole, hole.pair[0] + '×' + hole.pair[1]);
  };
  var hit = function (hole) {
    if (!game || !hole.pair || hole.busy) return;
    var pair = hole.pair;
    var right = pair[0] * pair[1] === game.want;
    hole.busy = true;
    hole.classList.add(right ? 'is-hit' : 'is-wrong');
    if (right) { game.right += 1; count.textContent = String(game.right); }
    else { show(hole, pair[0] + '×' + pair[1] + '=' + pair[0] * pair[1]); game.miss = game.miss || pair; }
    setTimeout(function () { if (hole.busy) down(hole); }, right ? 260 : 650);
  };
  var stop = function () { clearInterval(timer); holes.forEach(down); };
  var start = function () {
    stop();
    game = { want: WANTS[round++ % WANTS.length], t0: Date.now(), last: 0, cards: 0, right: 0, miss: null };
    want.textContent = String(game.want);
    count.textContent = '0';
    bar.style.width = '100%';
    state('play');
    timer = setInterval(tick, 100);
    holes[0].focus({ preventScroll: true });
  };
  var finish = function () {
    var done = game;
    game = null;
    stop();
    var score = box.querySelector('[data-score]');
    score.className = done.right ? 'whack-score' : 'whack-score is-none';
    // nothing hit: the sums that were asked for are shown, instead of a word to try again
    score.innerHTML = '<b>' + (done.right || done.want) + '</b>' + (done.right ? 'こ せいかい!' : ' に なる しき');
    box.querySelector('[data-miss]').textContent = !done.right ? sums(done.want).map(function (pair) { return pair[0] + '×' + pair[1]; }).join('・')
      : done.miss ? 'おしい！ ' + done.miss[0] + '×' + done.miss[1] + ' は ' + done.miss[0] * done.miss[1] : '';
    // the best so far, from the second time on
    box.querySelector('[data-best]').textContent = !best ? '' : done.right > best ? 'ベスト こうしん！' : 'ベストは ' + best + 'こ';
    if (done.right > best) { best = done.right; try { localStorage.setItem(KEY, String(best)); } catch (error) { /* it is remembered until the page is left */ } }
    state('end');
    box.querySelector('.whack-again').focus({ preventScroll: true });
  };

  // a finger answers at once (pointerdown); the keyboard comes as a click, or as the keys 1 to 6
  box.addEventListener('pointerdown', function (event) { var hole = event.target.closest('.whack-hole'); if (hole) { hole.touched = Date.now(); hit(hole); } });
  box.addEventListener('click', function (event) {
    var hole = event.target.closest('.whack-hole');
    if (hole && Date.now() - (hole.touched || 0) > 700) hit(hole);
    if (event.target.closest('.whack-go, .whack-again')) start();
  });
  box.addEventListener('keydown', function (event) { var i = '123456'.indexOf(event.key); if (i >= 0) hit(holes[i]); });
  // out of sight, it stops and waits at its beginning
  if ('IntersectionObserver' in window) new IntersectionObserver(function (list) { if (!list[0].isIntersecting && game) { game = null; stop(); state('ready'); } }).observe(box);
  state('ready');
})();
