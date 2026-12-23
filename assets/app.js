/* Пробная А. квест — лёгкая замена клиентского JS оригинального сайта.
   Ничего не отправляет на сервер и не связана с основным сайтом. */
(function () {
  'use strict';
  var body = document.body;
  var ROOT = body.getAttribute('data-root') || '';
  var ROUTE = body.getAttribute('data-route') || '/';
  var PHONE = { label: '+7 909 090-65-56', href: 'tel:+79090906556' };

  function url(path) {
    if (path === '/') return ROOT || './';
    var q = '';
    var i = path.indexOf('?');
    if (i >= 0) { q = path.slice(i); path = path.slice(0, i); }
    return ROOT + path.replace(/^\/+|\/+$/g, '') + '/' + q;
  }
  function bookingUrl(title) {
    return title ? url('/booking?program=' + encodeURIComponent(title)) : url('/booking');
  }

  /* ---------- Видео: muted + autoplay (SSR не сохраняет атрибут muted) ---------- */
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.addEventListener('error', function () { v.remove(); });
    if (reduced) { v.pause(); return; }
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) play(); else v.pause(); });
      }, { threshold: 0.05 }).observe(v);
    } else play();
  });

  /* ---------- Мобильное меню ---------- */
  var MOBILE_LINKS = [['Главная', '/'], ['Квесты', '/quests'], ['Лазертаг', '/lasertag'], ['Дни рождения', '/birthdays'], ['Цены', '/prices'], ['О нас', '/about'], ['Отзывы', '/reviews'], ['Контакты', '/contacts']];
  var ICON_MENU = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-menu" aria-hidden="true"><path d="M4 5h16"></path><path d="M4 12h16"></path><path d="M4 19h16"></path></svg>';
  var ICON_X = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';
  var header = document.querySelector('header.header');
  var toggle = header && header.querySelector('.menu-toggle');
  if (toggle) {
    var nav = null;
    var close = function () {
      if (!nav) return;
      nav.remove(); nav = null;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Открыть меню');
      toggle.innerHTML = ICON_MENU;
    };
    var open = function () {
      nav = document.createElement('nav');
      nav.id = 'mobile-navigation'; nav.className = 'mobile-nav';
      nav.setAttribute('aria-label', 'Мобильная навигация');
      MOBILE_LINKS.forEach(function (l) {
        var a = document.createElement('a');
        a.href = url(l[1]);
        if (ROUTE === l[1]) a.setAttribute('aria-current', 'page');
        var s = document.createElement('span'); s.textContent = l[0]; a.appendChild(s);
        nav.appendChild(a);
      });
      var ph = document.createElement('a'); ph.href = PHONE.href; ph.className = 'mobile-nav-phone'; ph.textContent = PHONE.label; nav.appendChild(ph);
      var bk = document.createElement('a'); bk.href = url('/booking'); bk.className = 'button'; bk.textContent = 'Забронировать игру'; nav.appendChild(bk);
      header.appendChild(nav);
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Закрыть меню');
      toggle.innerHTML = ICON_X;
    };
    toggle.addEventListener('click', function () { nav ? close() : open(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav) { close(); toggle.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1024) close(); });
  }

  /* ---------- Главная: «Выбери свою историю» ---------- */
  var QUESTS = [
    { slug: 'fort-boyard', title: 'Форт Боярд', genre: 'Командное приключение', description: 'Ключи, тайны и испытания. Легендарный форт ждёт вашу команду.', src: 'images/hd/quest-01-fort-boyard.jpg', alt: 'Форт Боярд — каменная крепость, факелы, ключи и сундук с золотом', position: 'center center', accent: '#FFB82E' },
    { slug: 'hogwarts', title: 'Двери в Хогвартс', genre: 'Магическое приключение', description: 'По ту сторону обычного мира. Ваша история волшебства начинается здесь.', src: 'images/hd/quest-02-hogwarts.jpg', alt: 'Двери в Хогвартс — готический зал магии с парящими свечами и изумрудным порталом', position: 'center center', accent: '#1EE698' },
    { slug: 'circus', title: 'Цирк ужасов', genre: 'Иммерсивный хоррор', description: 'Представление 1926 года. Билет в один конец — или всё-таки нет?', src: 'images/hd/quest-03-circus.jpg', alt: 'Цирк ужасов — ночной шатёр с огнями и ведущий в красном фраке', position: '74% center', accent: '#FF2E4C' },
    { slug: 'bosporus', title: 'Золото Боспора', genre: 'Историческое приключение', description: 'Сокровища древнего царства достанутся тем, кто раскроет его тайны.', src: 'images/hd/quest-04-bosporus.jpg', alt: 'Золото Боспора — древний каменный храм с сундуком сокровищ и исследователями', position: '64% center', accent: '#FF922B' },
    { slug: 'sherlock', title: 'Тайны Шерлока Холмса', genre: 'Детективное расследование', description: 'У каждой улики есть история. Соберите их в одно безупречное решение.', src: 'images/hd/quest-05-sherlock.jpg', alt: 'Тайны Шерлока Холмса — туманный викторианский Лондон, Биг-Бен и лупа детектива', position: '56% center', accent: '#00E5FF' },
    { slug: 'alice', title: 'Алиса в стране чудес', genre: 'Сказочное путешествие', description: 'Следуйте за любопытством. Здесь невозможное — только начало.', src: 'images/hd/quest-06-alice.jpg', alt: 'Алиса в стране чудес — Белый Кролик за чайным столом и гигантские шахматы в лесу', position: '64% center', accent: '#FF3B9A' },
    { slug: 'squid-game', title: 'Игра в кальмара', genre: 'Квест', description: 'Новая история в каталоге — «Игра в кальмара». Подробности программы уточняются.', src: 'images/hd/quest-07-squid-game.jpg', alt: 'Игра в кальмара — неоновый треугольник и стражники в красных комбинезонах', position: 'center center', accent: '#FF2E7E' }
  ];
  var stories = document.querySelector('[data-testid="quest-stories"]');
  if (stories) {
    var q = function (sel) { return stories.querySelector(sel); };
    var cls = function (part) { var el = stories.querySelector('[class*="HomeQuestStories_' + part + '__"]'); if (!el) return null; var m = el.className.match(new RegExp('HomeQuestStories_' + part + '__\\S+')); return m ? m[0] : null; };
    var C_ACTIVE = 'HomeQuestStories_cardActive__kPiTd';
    var C_SEG_ACTIVE = 'HomeQuestStories_progressSegActive__Gk9gP';
    var tabs = Array.prototype.slice.call(stories.querySelectorAll('[role="tab"]'));
    var segs = Array.prototype.slice.call(stories.querySelectorAll('[class*="HomeQuestStories_progressSeg__"]'));
    var grid = q('[role="tablist"]');
    var panel = q('[role="tabpanel"]');
    var counter = q('[class*="HomeQuestStories_mobileCounter__"] strong');
    var active = 0;
    var select = function (i, focus) {
      i = (i + QUESTS.length) % QUESTS.length;
      active = i;
      var d = QUESTS[i];
      stories.style.setProperty('--world-accent', d.accent);
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.classList.toggle(C_ACTIVE, on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      segs.forEach(function (s, k) { s.classList.toggle(C_SEG_ACTIVE, k === i); });
      if (counter) counter.textContent = String(i + 1).padStart(2, '0');
      if (panel) {
        panel.id = 'portal-panel-' + d.slug;
        panel.setAttribute('aria-labelledby', 'portal-tab-' + d.slug);
        var img = panel.querySelector('img');
        if (img) {
          var n = img.cloneNode(false);
          n.src = ROOT + d.src; n.alt = d.alt; n.style.objectPosition = d.position;
          img.parentNode.replaceChild(n, img);
        }
        var t = panel.querySelector('h3'); if (t) t.textContent = d.title;
        var g = panel.querySelector('[class*="HomeQuestStories_spotlightGenre__"]'); if (g) g.textContent = d.genre;
        var p = panel.querySelector('[class*="HomeQuestStories_spotlightDesc__"]'); if (p) p.textContent = d.description;
        var links = panel.querySelectorAll('a');
        if (links[0]) links[0].href = url('/quests/' + d.slug);
        if (links[1]) links[1].href = bookingUrl(d.title);
      }
      var tab = tabs[i];
      if (grid && tab && grid.scrollWidth > grid.clientWidth) {
        grid.scrollTo({ left: Math.max(0, tab.offsetLeft - (grid.clientWidth - tab.clientWidth) / 2), behavior: reduced ? 'auto' : 'smooth' });
      }
      if (focus && tab) tab.focus();
    };
    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { select(k); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = k + 1; else if (e.key === 'ArrowLeft') n = k - 1;
        else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = QUESTS.length - 1;
        if (n === null) return;
        e.preventDefault(); select(n, true);
      });
    });
    Array.prototype.forEach.call(stories.querySelectorAll('[class*="HomeQuestStories_navBtn__"]'), function (b) {
      var prev = /Предыдущ/.test(b.getAttribute('aria-label') || '');
      b.addEventListener('click', function () { select(active + (prev ? -1 : 1)); });
    });
    if (panel) {
      var start = null;
      panel.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t) start = { x: t.clientX, y: t.clientY }; }, { passive: true });
      panel.addEventListener('touchend', function (e) {
        var a = start; start = null; var t = e.changedTouches[0];
        if (!a || !t) return;
        var dx = t.clientX - a.x, dy = t.clientY - a.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > 1.2 * Math.abs(dy)) select(dx < 0 ? active + 1 : active - 1);
      });
    }
  }

  /* ---------- Форма бронирования / вопроса (демо, ничего не отправляет) ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('form.booking-form'), function (form) {
    var status = form.querySelector('[role="status"]');
    var program = form.querySelector('select[name="program"]');
    var isContact = !program;
    var setStatus = function (msg) { if (!status) return; status.textContent = msg; status.className = msg ? 'form-status' : ''; };
    if (program) {
      var want = new URLSearchParams(location.search).get('program');
      if (want) Array.prototype.forEach.call(program.options, function (o) { if (o.value === want || o.text === want) program.value = o.value || o.text; });
    }
    var phone = form.querySelector('[name="phone"]');
    var name = form.querySelector('[name="name"]');
    if (name) name.addEventListener('input', function () { name.setCustomValidity(''); });
    var setPhoneError = function (on) {
      var err = form.querySelector('#phone-error');
      if (!phone) return;
      phone.setAttribute('aria-invalid', on ? 'true' : 'false');
      if (on && !err) {
        err = document.createElement('small'); err.id = 'phone-error'; err.className = 'field-error';
        err.textContent = 'Введите телефон: от 10 до 15 цифр.';
        phone.insertAdjacentElement('afterend', err);
        phone.setAttribute('aria-describedby', 'phone-error');
      } else if (!on && err) { err.remove(); phone.removeAttribute('aria-describedby'); }
    };
    form.addEventListener('change', function () { setStatus(''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      setPhoneError(false);
      var fd = new FormData(form);
      var digits = String(fd.get('phone') || '').replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) { setPhoneError(true); if (phone) phone.focus(); return; }
      if (!String(fd.get('name') || '').trim()) { name.setCustomValidity('Введите имя'); form.reportValidity(); return; }
      var now = new Date();
      var today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      if (!isContact && String(fd.get('date')) < today) { setStatus('Выберите сегодняшнюю или будущую дату.'); return; }
      setStatus('Поля заполнены корректно. Это демонстрация: данные не отправлены, место и время не забронированы. Для записи обратитесь к организатору на площадке: Сочи, Навагинская, 11, Magic Park.');
    });
    var date = form.querySelector('input[type="date"]');
    if (date) { var d = new Date(); date.min = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  });
})();

/* ---------- Неоновые фоновые искры на внутренних страницах ---------- */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var route = document.body.getAttribute('data-route') || '/';
  var colors = null;
  if (route === '/birthdays') colors = ['#FF3B9A', '#ff7cc0', '#ffd0ea'];
  else if (route.indexOf('/quests/') === 0) {
    var accEl = document.querySelector('[style*="--world-accent"]');
    var acc = accEl ? getComputedStyle(accEl).getPropertyValue('--world-accent').trim() : '#00F0FF';
    colors = [acc || '#00F0FF', '#ffffff'];
  } else if (route === '/booking') colors = ['#00F0FF', '#FF3B9A', '#FFB82E', '#1EE698'];
  else if (route === '/quests') colors = ['#00F0FF', '#7cf8ff'];
  if (!colors) return;

  var cv = document.createElement('canvas');
  cv.className = 'subpage-sparks';
  cv.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(cv, document.body.firstChild);
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, px = Math.min(window.devicePixelRatio || 1, 1.5);
  var resize = function () {
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * px; cv.height = H * px;
    ctx.setTransform(px, 0, 0, px, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  var N = W < 720 ? 28 : 48;
  var pts = [];
  for (var i = 0; i < N; i++) {
    pts.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 1.4 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.18 - Math.random() * 0.32,
      ph: Math.random() * Math.PI * 2,
      c: colors[i % colors.length]
    });
  }
  var running = true;
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) requestAnimationFrame(tick);
  });
  function tick(t) {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      p.x += p.vx + Math.sin(t * 0.0005 + p.ph) * 0.14;
      p.y += p.vy;
      if (p.y < -12) { p.y = H + 12; p.x = Math.random() * W; }
      if (p.x < -12) p.x = W + 12;
      if (p.x > W + 12) p.x = -12;
      var a = 0.28 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.0018 + p.ph));
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.5);
      g.addColorStop(0, p.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
