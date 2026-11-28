/* Звёздное небо за всем приложением и отдельный стартовый экран с приветствием (#home, пустой адрес).
   Небо — один canvas: мерцающие звёзды трёх глубин, лёгкий параллакс при прокрутке и редкие падающие звёзды.
   При «уменьшить движение» звёзды рисуются один раз и не двигаются. */
(() => {
  'use strict';
  const D = window.DW;
  if (!D) return;
  const { esc, plural } = D;

  /* ---------- небо ---------- */
  const STAR_DENSITY = 1 / 2400;      // звёзд на квадратный пиксель
  const MAX_STARS = 720;
  const FRAME_MS = 33;                // ~30 кадров в секунду — хватает для мерцания и бережёт батарею
  const PARALLAX = 0.06;              // насколько дальние/ближние звёзды сдвигаются при прокрутке
  const METEOR_MIN_MS = 6000;
  const METEOR_SPREAD_MS = 10000;
  const METEOR_LIFE_MS = 1100;
  const TINTS = ['255,255,255', '206,218,255', '255,238,218', '222,230,255'];

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'sky';
  canvas.setAttribute('aria-hidden', 'true');
  const ambient = document.querySelector('.ambient');
  if (ambient) ambient.after(canvas); else document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  let W = 0;
  let H = 0;
  let stars = [];
  let meteor = null;
  let nextMeteor = performance.now() + 2500;
  let last = 0;
  let raf = 0;

  function makeStars() {
    const n = Math.min(MAX_STARS, Math.round(W * H * STAR_DENSITY));
    stars = Array.from({ length: n }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.45 + depth * depth * 1.55,
        a: 0.45 + Math.random() * 0.55,
        tw: 0.5 + Math.random() * 1.8,
        ph: Math.random() * Math.PI * 2,
        depth,
        tint: TINTS[Math.floor(Math.random() * TINTS.length)],
      };
    });
  }

  function resize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // На телефоне высота «прыгает» вместе с адресной строкой — тогда звёзды не пересоздаём.
    const regen = w !== W || Math.abs(h - H) > 140;
    W = w;
    H = h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (regen || !stars.length) makeStars();
    draw(performance.now());
  }

  function spawnMeteor(t) {
    const angle = (200 + Math.random() * 25) * (Math.PI / 180);
    meteor = { x: W * (0.35 + Math.random() * 0.6), y: H * Math.random() * 0.35, dx: Math.cos(angle), dy: -Math.sin(angle), len: 110 + Math.random() * 120, born: t };
    nextMeteor = t + METEOR_MIN_MS + Math.random() * METEOR_SPREAD_MS;
  }

  function drawMeteor(t) {
    const k = (t - meteor.born) / METEOR_LIFE_MS;
    if (k >= 1) { meteor = null; return; }
    const travel = k * 420;
    const hx = meteor.x + meteor.dx * travel;
    const hy = meteor.y + meteor.dy * travel;
    const tx = hx - meteor.dx * meteor.len;
    const ty = hy - meteor.dy * meteor.len;
    const fade = Math.sin(k * Math.PI);
    const g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }

  function draw(t) {
    const still = reduce.matches;
    const shift = still ? 0 : window.scrollY * PARALLAX;
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const twinkle = still ? 1 : 0.62 + 0.38 * Math.sin((t / 1000) * s.tw + s.ph);
      const y = (((s.y - shift * (0.3 + s.depth)) % H) + H) % H;
      ctx.fillStyle = `rgb(${s.tint})`;
      if (s.r > 1.15) {
        ctx.globalAlpha = s.a * twinkle * 0.14;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = s.a * twinkle;
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!still) {
      if (!meteor && t >= nextMeteor) spawnMeteor(t);
      if (meteor) drawMeteor(t);
    }
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < FRAME_MS) return;
    last = t;
    draw(t);
  }
  function start() {
    cancelAnimationFrame(raf);
    if (reduce.matches || document.hidden) { draw(performance.now()); return; }
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  resize();
  start();

  /* ---------- приветствие ---------- */
  const NAME_MAX = 24;
  const GREETINGS = {
    morning: ['Guten Morgen', 'Доброе утро'],
    day: ['Guten Tag', 'Добрый день'],
    evening: ['Guten Abend', 'Добрый вечер'],
    night: ['Gute Nacht', 'Доброй ночи'],
  };
  const DAYS_DE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const MONTHS_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const SAYINGS = [
    ['Übung macht den Meister.', 'Мастерство приходит с практикой.'],
    ['Aller Anfang ist schwer.', 'Любое начало трудно.'],
    ['Schritt für Schritt kommt man auch ans Ziel.', 'Шаг за шагом тоже доходишь до цели.'],
    ['Wer rastet, der rostet.', 'Кто отдыхает слишком долго, тот ржавеет.'],
    ['Morgenstund hat Gold im Mund.', 'Кто рано встаёт, тому бог подаёт.'],
    ['Ohne Fleiß kein Preis.', 'Без труда не выловишь и рыбку из пруда.'],
    ['Steter Tropfen höhlt den Stein.', 'Капля камень точит.'],
    ['Man lernt nie aus.', 'Век живи — век учись.'],
    ['Geduld bringt Rosen.', 'Терпение приносит розы.'],
    ['Wo ein Wille ist, ist auch ein Weg.', 'Где есть желание, там есть и путь.'],
    ['Auch kleine Schritte führen zum Ziel.', 'И маленькие шаги ведут к цели.'],
    ['Fehler sind Helfer.', 'Ошибки — помощники.'],
    ['Lieber spät als nie.', 'Лучше поздно, чем никогда.'],
    ['Die Sterne lügen nicht.', 'Звёзды не лгут.'],
  ];

  let editing = false;

  const partOfDay = (h) => (h < 5 || h >= 23 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'day' : 'evening');
  const dateDe = (d) => `${DAYS_DE[d.getDay()]}, ${d.getDate()}. ${MONTHS_DE[d.getMonth()]}`;
  const dayIndex = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const homeExt = () => { const v = D.getExt('home'); return v && typeof v === 'object' ? v : {}; };
  const cleanName = (raw) => String(raw || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

  function progressLine() {
    const st = D.getState();
    const today = (st.days || {})[D.dayKey()] || 0;
    const goal = D.DAILY_GOAL;
    const s = D.streak();
    if (today >= goal) return `Цель дня выполнена — ${today} ${plural(today, 'ответ', 'ответа', 'ответов')}. Wunderbar!`;
    const left = goal - today;
    const toGoal = `до цели дня ${left} ${plural(left, 'ответ', 'ответа', 'ответов')}`;
    if (s > 0) return `Вы занимаетесь ${s} ${plural(s, 'день', 'дня', 'дней')} подряд — ${toGoal}.`;
    return today ? `Хорошее начало: ${toGoal}.` : 'Начните с пяти минут — этого уже достаточно.';
  }

  function nameBlock(name) {
    if (editing) {
      return `<form class="greet-form" data-form="greet"><input id="greetName" maxlength="${NAME_MAX}" autocomplete="given-name" placeholder="Ваше имя" aria-label="Ваше имя" value="${esc(name)}">
        <button class="btn primary small" type="submit">Сохранить</button><button class="btn ghost small" type="button" data-act="greet-cancel">Отмена</button></form>`;
    }
    return name ? '' : '<button class="greet-ask" data-act="greet-edit">Как вас зовут?</button>';
  }

  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const TILES = [
    ['#path', 'Путь', 'Уроки по порядку', 'der'],
    ['#rules', 'Грамматика', 'Правила и тесты', 'die'],
    ['#dict', 'Словарь', 'Все слова курса', 'das'],
    ['#practice', 'Практика', 'Тренажёры и экзамен', 'gold'],
  ];

  /** Главная кнопка: следующий урок или, если всё пройдено, повторение. */
  function mainAction() {
    const next = D.nextUnit();
    if (!next) return { href: '#review', label: 'Повторить слова', sub: 'Все уроки пройдены' };
    const st = D.unitSteps(next);
    return {
      href: `#unit-${next.id}`,
      label: st.w || st.g || st.s ? 'Продолжить урок' : 'Начать урок',
      sub: `${next.level} · Урок ${next.num} · ${next.t}`,
    };
  }

  /** Отдельный стартовый экран: открытое небо, приветствие и вход в разделы. */
  function home() {
    const now = new Date();
    const [de, ru] = GREETINGS[partOfDay(now.getHours())];
    const name = cleanName(homeExt().name);
    const [sayDe, sayRu] = SAYINGS[dayIndex(now) % SAYINGS.length];
    const who = name ? `, <button class="greet-name" data-act="greet-edit" title="Изменить имя">${esc(name)}</button>` : '';
    const go = mainAction();
    const due = D.dueWords().length;
    return `<div class="home">
      <div class="home-brand"><span class="orb" aria-hidden="true"></span><b>Deutschweg</b></div>
      <section class="greet" aria-label="Приветствие">
        <p class="greet-date" lang="de">${dateDe(now)}</p>
        <h1 class="greet-hi"><span lang="de">${de}</span>${who}!</h1>
        <p class="greet-ru">${ru}${name ? `, ${esc(name)}` : ''}</p>
        <p class="greet-line">${progressLine()}</p>
        ${nameBlock(name)}
      </section>
      <div class="home-go">
        <a class="home-cta" href="${go.href}"><span><small>${esc(go.sub)}</small>${go.label}</span>${ARROW}</a>
        ${due ? `<a class="home-due" href="#review"><span>Повторить ${due} ${plural(due, 'слово', 'слова', 'слов')}</span>${ARROW}</a>` : ''}
      </div>
      <nav class="home-tiles" aria-label="Разделы">${TILES.map(([href, t, d, c]) => `<a class="home-tile" href="${href}"><span class="hub-dot" style="background:var(--${c})"></span><b>${t}</b><small>${d}</small></a>`).join('')}</nav>
      <figure class="greet-quote"><span class="greet-quote-k">Spruch des Tages</span>
        <blockquote lang="de">${esc(sayDe)}</blockquote>${D.speakBtn(sayDe)}
        <figcaption>${esc(sayRu)}</figcaption></figure>
    </div>`;
  }

  function saveName() {
    const input = document.getElementById('greetName');
    D.setExt('home', { ...homeExt(), name: cleanName(input ? input.value : '') });
    editing = false;
    D.commit();
    D.render();
  }

  D.register({
    views: { home },
    actions: {
      'greet-edit': () => {
        editing = true;
        D.render();
        const input = document.getElementById('greetName');
        if (input) { input.focus(); input.select(); }
      },
      'greet-cancel': () => { editing = false; D.render(); },
    },
    hooks: {
      submit: (ev) => {
        if (!ev.target.matches('[data-form="greet"]')) return;
        ev.preventDefault();
        saveName();
      },
      afterRender: () => { document.body.classList.toggle('is-home', !!document.querySelector('#app > .home')); },
      keydown: (ev) => {
        if (editing && ev.key === 'Escape' && ev.target.id === 'greetName') { editing = false; D.render(); }
      },
    },
  });
})();
