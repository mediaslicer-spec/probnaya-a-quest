/* Пробная А. квест — герой: карты вылетают из-за спины актёра (бесконечно). */
(function () {
  'use strict';
  var hero = document.querySelector('[data-testid="home-hero"]');
  if (!hero) return;
  var layer = hero.querySelector('.hx-cards');
  var actor = hero.querySelector('.hx-actor img');
  var video = hero.querySelector('.hx-video');
  if (video) {
    video.muted = true;
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  if (!layer || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var SUITS = [['♥', '#B81D38'], ['♦', '#B81D38'], ['♠', '#141821'], ['♣', '#141821']];
  var RANKS = ['A', 'K', 'Q', 'J', '7', '10'];
  function cardSVG() {
    var s = SUITS[Math.floor(Math.random() * SUITS.length)];
    var r = RANKS[Math.floor(Math.random() * RANKS.length)];
    return '<svg viewBox="0 0 64 90" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="2" y="2" width="60" height="86" rx="7" fill="#F3EAD6" stroke="#BDA988" stroke-width="1.8"/>' +
      '<rect x="6" y="6" width="52" height="78" rx="4" fill="none" stroke="#C9B796" stroke-width=".9" stroke-opacity=".65"/>' +
      '<text x="10" y="21" fill="' + s[1] + '" font-size="14" font-weight="800" font-family="Georgia,serif">' + r + '</text>' +
      '<text x="32" y="56" fill="' + s[1] + '" font-size="30" text-anchor="middle" font-family="Georgia,serif">' + s[0] + '</text>' +
      '<text x="54" y="80" fill="' + s[1] + '" font-size="14" font-weight="800" text-anchor="end" font-family="Georgia,serif">' + r + '</text></svg>';
  }

  var running = true, live = 0, timer = 0;
  var MAX = innerWidth < 720 ? 9 : 16;
  function origin() {
    var h = hero.getBoundingClientRect();
    if (actor && actor.complete && actor.naturalWidth) {
      var a = actor.getBoundingClientRect();
      return { x: a.left - h.left + a.width / 2, y: a.top - h.top + a.height * 0.4, w: h.width, h: h.height };
    }
    return { x: h.width * 0.6, y: h.height * 0.46, w: h.width, h: h.height };
  }
  function spawn() {
    if (!running) return;
    if (live < MAX) {
      live++;
      var o = origin();
      var el = document.createElement('div');
      el.className = 'hx-card';
      el.innerHTML = cardSVG();
      el.style.left = o.x + 'px';
      el.style.top = o.y + 'px';
      layer.appendChild(el);
      var ang = Math.random() * Math.PI * 2;
      var dist = Math.max(o.w, o.h) * (0.38 + Math.random() * 0.4);
      var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist * 0.72;
      var sc = 1.3 + Math.random() * 1.6;
      var rz0 = (Math.random() * 60 - 30), rz1 = rz0 + (Math.random() * 360 - 180);
      var ry = Math.random() * 300 - 150, rx = Math.random() * 120 - 60;
      var dur = 2300 + Math.random() * 1600;
      var anim = el.animate([
        { transform: 'translate(-50%,-50%) translate(0,0) scale(.12) rotate(' + rz0 + 'deg)', opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { opacity: 1, offset: 0.78 },
        { transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ') rotate(' + rz1 + 'deg) rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)', opacity: 0 }
      ], { duration: dur, easing: 'cubic-bezier(.5,0,.85,.45)', fill: 'forwards' });
      anim.onfinish = function () { el.remove(); live--; };
    }
    timer = setTimeout(spawn, 200 + Math.random() * 320);
  }
  function setRunning(on) {
    if (on === running) return;
    running = on;
    clearTimeout(timer);
    if (on) spawn();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { setRunning(e[0].isIntersecting && !document.hidden); }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { setRunning(!document.hidden); });
  spawn();

  /* лёгкий параллакс актёра за курсором */
  var wrap = hero.querySelector('.hx-actor');
  if (wrap && matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      wrap.style.setProperty('--hx-px', (px * -14).toFixed(1) + 'px');
      wrap.style.setProperty('--hx-py', (py * -6).toFixed(1) + 'px');
    });
  }
})();
