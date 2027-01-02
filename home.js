// Superload home page: the ring that opens into a line, the program dial, the program carousels, the
// "how did it feel" engine and the Watch demo. No storage, no network.
(function () {
  'use strict';
  ScrollCraft.mount(document.body);

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var fr = document.documentElement.lang === 'fr';
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = function (n) { return String(n).replace('.', fr ? ',' : '.'); };
  var clamp = function (n) { return Math.max(0, Math.min(1, n)); };
  var ease = function (n) { return n * n * n * (n * (n * 6 - 15) + 10); };
  var progress = function (el) { return Number(el.style.getPropertyValue('--sc-p')) || 0; };

  // ---- the signature: a circle's curvature goes to zero, so it opens at its goal mark and lies flat ----
  // t = 0 is the ring, t = 1 a level line across the whole stage. The lowest point never leaves the curve.
  function draw(svg, box, lineY, t) {
    var stage = svg.parentNode.getBoundingClientRect(), b = box.getBoundingClientRect();
    var R = b.width * 0.44, cx = b.left - stage.left + b.width / 2, bottom = b.top - stage.top + b.height / 2 + R;
    var k = (1 - t) / R, len = 2 * Math.PI * R * (1 - t) + stage.width * 1.02 * t;
    var x0 = cx + (stage.width / 2 - cx) * t, y0 = bottom + (lineY - bottom) * t, d = '';
    for (var i = 0; i <= 120; i++) {
      var s = (i / 120 - 0.5) * len, a = k * s;
      var x = k < 1e-6 ? x0 + s : x0 + Math.sin(a) / k, y = k < 1e-6 ? y0 : y0 - (1 - Math.cos(a)) / k;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    var path = svg.firstElementChild, mix = clamp((t - 0.55) / 0.45), c = function (from, to) { return Math.round(from + (to - from) * mix); };
    path.setAttribute('d', d);
    path.setAttribute('stroke', 'rgb(' + c(255, 242) + ',' + c(90, 242) + ',' + c(54, 239) + ')');
    path.setAttribute('stroke-width', (b.width * 0.05 * (1 - t) + 2 * t).toFixed(2));
  }

  var open = $('.open'), openSvg = $('[data-morph]', open), openBox = $('.ringbox', open), openLap = $('.ring__lap', open), chart = $('[data-line]');
  function drawOpen() {
    var p = progress(open), t = ease(clamp((p - 0.07) / 0.25));
    open.toggleAttribute('data-past', p > 0.11);
    if (calm) return;
    openSvg.style.visibility = t > 0 ? 'visible' : 'hidden';
    openLap.style.visibility = t > 0 ? 'hidden' : '';
    if (t > 0) draw(openSvg, openBox, chart.getBoundingClientRect().top - openSvg.parentNode.getBoundingClientRect().top, t);
  }

  var close = $('.close'), closeSvg = $('[data-morph]', close), closeBox = $('.ringbox', close);
  function drawClose() {
    // Speeds up until the ends meet, so the part past the goal carries on from there without a stop.
    var e = clamp((progress(close) - 0.04) / 0.54), t = 1 - e * e;
    close.toggleAttribute('data-closed', t === 0);
    if (calm) return;
    closeSvg.style.visibility = t > 0 ? 'visible' : 'hidden';
    if (t > 0) draw(closeSvg, closeBox, innerHeight * 0.62, t);
  }

  // ---- the coach on phones: how far the conversation travels to take the title's place, and the room it leaves the cards ----
  var coach = $('.coach'), talks = $('.talks');
  function measure() { 
    coach.style.setProperty('--title', talks.offsetTop + 'px');
    coach.style.setProperty('--talk', talks.offsetHeight + 'px');
    coach.style.setProperty('--note', $('.plan__f').offsetHeight + 'px');
  }
  measure(); addEventListener('resize', measure);

  // ---- programs: the number and the name follow the marks ----
  var programs = $('.programs'), count = $('[data-count]'), total = Number(count.dataset.count), name = $('[data-names]'), names = name.dataset.names.split('|');
  var when = $('[data-whens]'), whens = when.dataset.whens.split('|');
  programs.style.setProperty('--count', total);
  function drawPrograms() {
    var n = Math.round(clamp((progress(programs) - 0.04) / 0.78) * total);
    if (count.textContent !== String(n)) { var i = Math.max(0, n - 1) % names.length; count.textContent = n; name.textContent = names[i]; when.textContent = whens[i]; }
  }

  // ---- programs by sport: two carousels that turn on their own, in opposite directions ----
  // Without this script, or with reduced motion, each one is a plain row to swipe.
  var sports = $('.sports'), reels = $('[data-reels]'), hold = $('[data-hold]'), held = false, over = false, last = 0, turning = [];
  function drawSports(time) {
    var now = time || 0, dt = last && now > last ? Math.min(50, now - last) : 0; last = now;
    turning.forEach(function (r) {
      if (!r.drag) {
        r.speed += ((held || over ? 0 : r.way * 34) - r.speed) * Math.min(1, dt / 260); // px a second at the front
        if ((held || over) && Math.abs(r.speed) < 1) r.speed = 0;
        r.x += r.speed * dt / 1000;
      }
      r.el.style.transform = 'translateZ(' + -r.radius + 'px) rotateY(' + (r.x / r.radius) + 'rad)';
      r.cards.forEach(function (c, i) {
        var a = Math.cos(i * r.step + r.x / r.radius);
        c.style.visibility = a > 0.12 ? 'visible' : 'hidden';
        c.style.opacity = clamp((a - 0.12) * 1.7).toFixed(3);
      });
    });
  }
  if (!calm) {
    sports.classList.add('is-turning'); hold.hidden = false;
    turning = all('[data-reel]').map(function (el) {
      return { el: el, way: Number(el.dataset.reel), cards: [].slice.call(el.children), x: 0, speed: 0, drag: null };
    });
    var place = function () {
      turning.forEach(function (r) {
        var w = r.cards[0].offsetWidth + 16, turn = r.radius ? r.x / r.radius : 0;
        r.step = 2 * Math.PI / r.cards.length; r.radius = w / 2 / Math.tan(r.step / 2); r.x = turn * r.radius;
        r.cards.forEach(function (c, i) { c.style.transform = 'rotateY(' + i * r.step + 'rad) translateZ(' + r.radius + 'px)'; });
      });
    };
    place(); addEventListener('resize', place);
    var pauseText = hold.textContent;
    hold.addEventListener('click', function () { held = !held; hold.textContent = held ? hold.dataset.play : pauseText; });
    turning.forEach(function (r) {
      var row = r.el;
      reels.addEventListener('pointerdown', function (e) {
        if (!row.contains(e.target) || e.button) return;
        r.drag = { id: e.pointerId, from: e.clientX, x: r.x, last: e.clientX, at: e.timeStamp };
        if (e.pointerType === 'mouse') { e.preventDefault(); reels.setPointerCapture(e.pointerId); }
      });
      addEventListener('pointermove', function (e) {
        var d = r.drag; if (!d || d.id !== e.pointerId) return;
        r.x = d.x + e.clientX - d.from;
        if (e.timeStamp > d.at) r.speed = Math.max(-1600, Math.min(1600, (e.clientX - d.last) / (e.timeStamp - d.at) * 1000));
        d.last = e.clientX; d.at = e.timeStamp;
      });
      var drop = function (e) { if (r.drag && r.drag.id === e.pointerId) r.drag = null; };
      addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    });
    reels.addEventListener('pointerenter', function (e) { over = e.pointerType === 'mouse'; });
    reels.addEventListener('pointerleave', function () { over = false; });
  }

  // Each scene draws only while it is on screen.
  var scenes = [[open, drawOpen], [programs, drawPrograms], [sports, drawSports], [close, drawClose]], live = [];
  function loop(time) { live.forEach(function (s) { s[1](time); }); if (live.length) requestAnimationFrame(loop); }
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var scene = scenes.find(function (s) { return s[0] === e.target; }), idle = !live.length;
      live = live.filter(function (s) { return s !== scene; });
      scene[1]();
      if (e.isIntersecting) { live.push(scene); if (idle) requestAnimationFrame(loop); }
    });
  }, { rootMargin: '10%' });
  scenes.forEach(function (s) { s[1](); seen.observe(s[0]); });

  // ---- the engine: the app's effort rule (F05-S34) and adaptive volume (F05-S36), one 2.5 kg step, 10 weekly sets ----
  var STEPS = { easy: 2, right: 1, hard: 0, missed: -1 }, SETS = { easy: 1, right: 1, hard: 0, missed: -1 }, gauge = $('[data-gauge]');
  function feel() {
    var input = $('input[name="feel"]:checked'), step = STEPS[input.value];
    $('[data-kg]').textContent = fmt(80 + step * 2.5);
    $('[data-sets]').textContent = 10 + SETS[input.value];
    $('[data-why-out]').textContent = input.dataset.why;
    gauge.style.setProperty('--turn', step < 0 ? 90 : 100 + step * 8);
  }
  all('input[name="feel"]').forEach(function (i) { i.addEventListener('change', feel); });
  feel();

  // ---- the Watch and the phone share one state, as in the app ----
  var REST = 120, sets = [82.5, 82.5, 82.5], now = 0, endsAt = 0, timer = 0;
  var rows = all('[data-row]'), done = $('[data-w-done]'), rest = $('[data-w-rest]'), label = $('[data-w-set]');
  var words = label.textContent.split(/\d/), doneText = done.textContent, said = $('[data-w-live]');
  var clock = function (s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function paint() {
    var left = endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : 0;
    if (endsAt && !left) stop();
    var current = Math.min(now, 2);
    label.textContent = words[0] + (current + 1) + words[1] + 3;
    $('[data-w-kg]').textContent = fmt(sets[current]);
    rows.forEach(function (r, i) {
      r.dataset.done = i < now;
      r.dataset.now = i === now;
      $('[data-kg-cell]', r).textContent = fmt(sets[i]);
    });
    rest.hidden = !endsAt;
    done.hidden = Boolean(endsAt);
    done.textContent = now > 2 ? AGAIN : doneText;
    $('[data-w-clock]').textContent = $('[data-p-clock]').textContent = clock(endsAt ? left : REST);
    $('[data-p-bar]').style.transform = 'scaleX(' + (endsAt ? left / REST : 1) + ')';
    $('.phone').dataset.resting = Boolean(endsAt);
    all('[data-w-step]').forEach(function (b) { b.disabled = now > 2; });
  }
  var AGAIN = fr ? 'Recommencer' : 'Start over';
  function stop() { clearInterval(timer); endsAt = 0; }
  all('[data-w-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var kg = Math.min(200, Math.max(20, sets[now] + Number(b.dataset.wStep)));
      for (var i = now; i < 3; i++) sets[i] = kg;
      paint();
    });
  });
  done.addEventListener('click', function () {
    if (now > 2) { now = 0; sets = [82.5, 82.5, 82.5]; stop(); return paint(); }
    said.textContent = words[0] + (now + 1) + ': ' + fmt(sets[now]) + ' kg × 5, ' + doneText;
    now += 1;
    if (now < 3) { endsAt = Date.now() + REST * 1000; clearInterval(timer); timer = setInterval(paint, 250); }
    paint();
    if (endsAt) $('[data-w-skip]').focus({ preventScroll: true });
  });
  $('[data-w-skip]').addEventListener('click', function () { stop(); paint(); done.focus({ preventScroll: true }); });
  paint();
})();
