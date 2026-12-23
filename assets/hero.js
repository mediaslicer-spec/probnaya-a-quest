/* Пробная А. квест — герой: медленные, плавные, естественные игральные карты
   постоянно вылетают из-за спины актёра по мягкой закрученной дуге. */
(function () {
  'use strict';
  var hero = document.querySelector('[data-testid="home-hero"]');
  if (!hero) return;
  var zone = document.getElementById('cinema-zone') || hero;
  var stage = zone.querySelector('.cinema-stage') || hero;
  var layer = zone.querySelector('.hx-cards');
  var frontLayer = zone.querySelector('.hx-cards-front');
  var actorWrap = zone.querySelector('.hx-actor');
  var actorImg = actorWrap && actorWrap.querySelector('img');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- винтажные театральные карты (векторные SVG-масти) ---------- */
  var SUITS = [
    { color: '#B81D38', path: 'M32 34 C28 27,18 28,18 37 C18 46,32 56,32 56 C32 56,46 46,46 37 C46 28,36 27,32 34 Z' }, // ♥
    { color: '#B81D38', path: 'M32 28 L44 45 L32 62 L20 45 Z' }, // ♦
    { color: '#182032', path: 'M32 27 C32 27,19 40,19 48 C19 54,25 56,29.5 52 C29.5 55.5,27 59,24.5 61 L39.5 61 C37 59,34.5 55.5,34.5 52 C39 56,45 54,45 48 C45 40,32 27,32 27 Z' }, // ♠
    { color: '#182032', path: 'M32 27 A7.2 7.2 0 1 1 26.8 39.2 A7.2 7.2 0 1 1 29.8 50.8 C29.6 54.8,27.2 58.6,25 60.5 L39 60.5 C36.8 58.6,34.4 54.8,34.2 50.8 A7.2 7.2 0 1 1 37.2 39.2 A7.2 7.2 0 1 1 32 27 Z' } // ♣
  ];
  var RANKS = ['A', 'K', 'Q', 'J', '10', '7'];
  var uid = 0;

  function makeCardEl() {
    var s = SUITS[Math.floor(Math.random() * SUITS.length)];
    var r = RANKS[Math.floor(Math.random() * RANKS.length)];
    var id = 'hxCg' + (++uid);
    var el = document.createElement('div');
    el.className = 'hx-card';
    el.innerHTML =
      '<svg viewBox="0 0 64 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="64" y2="90" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#F6EFE0"/><stop offset="100%" stop-color="#D9C9AA"/></linearGradient></defs>' +
      '<rect x="2" y="2" width="60" height="86" rx="7" fill="url(#' + id + ')" stroke="#BDA988" stroke-width="1.8"/>' +
      '<rect x="6" y="6" width="52" height="78" rx="4" fill="none" stroke="#C9B796" stroke-width=".9" stroke-opacity=".65"/>' +
      '<text x="10" y="20" fill="' + s.color + '" font-size="13.5" font-weight="800" font-family="Georgia,serif">' + r + '</text>' +
      '<path d="' + s.path + '" fill="' + s.color + '"/>' +
      '<g transform="rotate(180 32 45)"><text x="10" y="20" fill="' + s.color + '" font-size="13.5" font-weight="800" font-family="Georgia,serif">' + r + '</text></g>' +
      '</svg>';
    return el;
  }

  /* ---------- статичный аккуратный вариант для reduced motion ---------- */
  if (layer && reduced) {
    var preset = [
      { x: 48, y: 20, s: 0.9, r: -16, o: 0.68 },
      { x: 74, y: 22, s: 1.05, r: 14, o: 0.78 },
      { x: 82, y: 46, s: 0.85, r: 22, o: 0.62 },
      { x: 70, y: 66, s: 0.95, r: -12, o: 0.7 }
    ];
    preset.forEach(function (p) {
      var el = makeCardEl();
      el.style.left = p.x + '%';
      el.style.top = p.y + '%';
      el.style.opacity = String(p.o);
      el.style.transform = 'translate(-50%,-50%) scale(' + p.s + ') rotate(' + p.r + 'deg)';
      layer.appendChild(el);
    });
  }

  /* ---------- плавная непрерывная хореография карт ---------- */
  if (layer && !reduced) {
    var isMob = innerWidth < 960;
    var COUNT = isMob ? 6 : 10;
    // Сбалансированные сектора: в основном открытый тоннель справа/вверх/вниз от актёра
    var SECTORS_DESK = [-1.05, -0.58, -0.15, 0.25, 0.68, 1.15, 1.75, 2.35, 2.82, -1.92];
    var SECTORS_MOB = [-1.15, -0.55, 0.05, 0.65, 2.55, -2.02];
    var sectors = isMob ? SECTORS_MOB : SECTORS_DESK;
    var pool = [];

    function resetCard(c, initialPhase) {
      var baseAng = sectors[c.slot % sectors.length] + (Math.random() - 0.5) * 0.38;
      var towardLeft = Math.cos(baseAng) < -0.25;
      c.phase = initialPhase !== undefined ? initialPhase : 0;
      c.dur = 8.5 + Math.random() * 4.0; // 8.5–12.5 сек: спокойно и гипнотически
      c.ang0 = baseAng;
      c.swirl = (0.35 + Math.random() * 0.3) * (Math.random() < 0.72 ? 1 : -1); // по направлению воронки
      c.distFrac = towardLeft ? (0.28 + Math.random() * 0.14) : (0.36 + Math.random() * 0.22);
      c.maxOpacity = towardLeft ? 0.55 : (0.82 + Math.random() * 0.14);
      c.flutterAmp = 10 + Math.random() * 14;
      c.flutterFreq = 1.6 + Math.random() * 1.4;
      c.flutterOff = Math.random() * Math.PI * 2;
      c.rz0 = (Math.random() - 0.5) * 44;
      c.rzDrift = (Math.random() - 0.5) * 110;
      c.ryAmp = 22 + Math.random() * 24;
      c.ryFreq = 1.1 + Math.random() * 0.9;
      c.rxAmp = 12 + Math.random() * 16;
      c.rxFreq = 0.9 + Math.random() * 0.8;
      c.scaleMin = 0.26 + Math.random() * 0.08;
      c.scaleMax = (towardLeft ? 0.88 : 1.08) + Math.random() * 0.18;
      // при полном цикле обновляем масть/номинал внутри своего слоя (заднего или переднего)
      if (initialPhase === undefined) {
        var nextEl = makeCardEl();
        (c.parent || layer).replaceChild(nextEl, c.el);
        c.el = nextEl;
      }
    }

    for (var i = 0; i < COUNT; i++) {
      var el = makeCardEl();
      var targetLayer = (frontLayer && i % 3 === 1) ? frontLayer : layer;
      targetLayer.appendChild(el);
      var c = { slot: i, el: el, parent: targetLayer };
      resetCard(c, i / COUNT); // равномерный засев по фазе — кадр сразу гармоничен
      pool.push(c);
    }

    function origin() {
      var h = stage.getBoundingClientRect();
      if (actorImg && actorImg.complete && actorImg.naturalWidth) {
        var a = actorImg.getBoundingClientRect();
        return {
          x: a.left - h.left + a.width * 0.5,
          y: a.top - h.top + a.height * 0.28,
          w: h.width,
          h: h.height
        };
      }
      return { x: h.width * (isMob ? 0.5 : 0.56), y: h.height * 0.42, w: h.width, h: h.height };
    }

    var running = true, rafId = 0, last = performance.now();
    function tick(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      var o = origin();
      var baseR = Math.max(o.w, o.h);

      for (var i = 0; i < pool.length; i++) {
        var c = pool[i];
        c.phase += dt / c.dur;
        if (c.phase >= 1) resetCard(c);
        var t = c.phase;
        var e = Math.pow(t, 1.35);

        // плавная закрученная дуга + мягкое покачивание поперёк траектории
        var ang = c.ang0 + c.swirl * e;
        var rad = baseR * c.distFrac * e;
        var flutter = Math.sin(t * Math.PI * 2 * c.flutterFreq + c.flutterOff) * c.flutterAmp * (0.25 + 0.75 * t);
        var x = o.x + Math.cos(ang) * rad - Math.sin(ang) * flutter;
        var y = o.y + Math.sin(ang) * rad * 0.78 + Math.cos(ang) * flutter;

        // мягкое появление, спокойное парение, плавное растворение
        var op = c.maxOpacity;
        if (t < 0.14) op *= smooth01(t / 0.14);
        else if (t > 0.78) op *= smooth01((1 - t) / 0.22);

        var sc = c.scaleMin + (c.scaleMax - c.scaleMin) * e;
        var rz = c.rz0 + c.rzDrift * e;
        var ry = Math.sin(t * Math.PI * 2 * c.ryFreq + c.flutterOff) * c.ryAmp;
        var rx = Math.cos(t * Math.PI * 2 * c.rxFreq + c.flutterOff) * c.rxAmp;

        var blur = 0;
        if (t < 0.16) blur = (1 - t / 0.16) * 1.8;
        else if (t > 0.78) blur = ((t - 0.78) / 0.22) * 1.2;

        c.el.style.left = x.toFixed(1) + 'px';
        c.el.style.top = y.toFixed(1) + 'px';
        c.el.style.opacity = op.toFixed(3);
        c.el.style.filter = blur > 0.08
          ? 'blur(' + blur.toFixed(2) + 'px) drop-shadow(0 12px 22px rgba(2,6,16,.55)) drop-shadow(0 0 12px rgba(0,240,255,.18))'
          : 'drop-shadow(0 12px 22px rgba(2,6,16,.55)) drop-shadow(0 0 12px rgba(0,240,255,.18))';
        c.el.style.transform =
          'translate(-50%,-50%) scale(' + sc.toFixed(3) + ') rotateZ(' + rz.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) rotateX(' + rx.toFixed(1) + 'deg)';
      }
      rafId = requestAnimationFrame(tick);
    }

    function setRunning(on) {
      if (on === running) return;
      running = on;
      if (on) { last = performance.now(); rafId = requestAnimationFrame(tick); }
      else cancelAnimationFrame(rafId);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { setRunning(en[0].isIntersecting && !document.hidden); }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () { setRunning(!document.hidden); });
    rafId = requestAnimationFrame(tick);
  }

  /* ---------- лёгкий параллакс актёра за курсором ---------- */
  if (actorWrap && matchMedia('(pointer: fine)').matches) {
    var tx = 0, ty = 0, cx = 0, cy = 0, pRunning = false;
    function damp() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      actorWrap.style.setProperty('--hx-px', cx.toFixed(2) + 'px');
      actorWrap.style.setProperty('--hx-py', cy.toFixed(2) + 'px');
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) requestAnimationFrame(damp);
      else pRunning = false;
    }
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * -14;
      ty = ((e.clientY - r.top) / r.height - 0.5) * -6;
      if (!pRunning) { pRunning = true; requestAnimationFrame(damp); }
    });
  }

  function smooth01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
})();
