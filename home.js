/* Отдельный стартовый экран (#home, пустой адрес): приветствие по времени суток, имя, следующий урок, разделы и поговорка дня.
   Фон — цветочное поле из field.js. */
(() => {
  'use strict';
  const D = window.DW;
  if (!D) return;
  const { esc, plural } = D;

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
    const C = window.DW_DISC;
    const norm = C ? C.status(D.getExt('disc'), st.days || {}, D.dayKey()) : null;
    const goal = norm && norm.on ? norm.target : D.DAILY_GOAL;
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
        ${window.DW_PLAN ? window.DW_PLAN.homeLinks() : ''}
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
