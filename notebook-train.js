/* Тренировка по «Моей тетради» (#nb-train): формы глаголов, предлог с падежом и фразы по переводу.
   Логика и сроки повторения — notebook-core.js, записи — через window.DW_NOTE (notebook.js). */
(() => {
  'use strict';
  const D = window.DW;
  const N = window.DW_NB;
  const NOTE = window.DW_NOTE;
  if (!D || !N || !NOTE) return;
  const { esc, plural, shuffle } = D;

  const HASH = '#nb-train';
  const TITLES = { er: 'er / sie / es', prat: 'Präteritum', perf: 'Perfekt', mit: 'Предлог и падеж', de: 'Вспомните по-немецки' };
  const TIPS = { perf: 'Вспомогательный глагол и причастие: например, «hat gemacht».', mit: 'Например: «mit Dat» или просто «Dat», если предлога нет.' };
  const records = (n) => `${n} ${plural(n, 'запись', 'записи', 'записей')}`;

  let run = null; // { items, i, phase: 'ask' | 'fb' | 'done', typed, hint, last, first: {id: без ошибок}, extra }

  const today = () => D.dayKey();
  const due = () => N.dueItems(NOTE.load(), today());
  const entry = (id) => NOTE.load().items.find((it) => it.id === id);

  function start(extra) {
    const pool = extra ? shuffle(N.trainable(NOTE.load())).sort((a, b) => (a.b || 0) - (b.b || 0)) : due();
    if (!pool.length) return;
    run = { items: N.makeRound(pool, shuffle), i: 0, phase: 'ask', typed: '', hint: '', last: null, first: {}, extra };
    if (location.hash === HASH) D.render(); else location.hash = HASH;
  }

  function answer() {
    const input = document.getElementById('ntInput');
    if (!run || run.phase !== 'ask' || !input) return;
    const q = run.items[run.i];
    const res = N.checkAnswer(entry(q.id), q.f, input.value);
    if (res.hint) { run = { ...run, typed: input.value, hint: res.hint }; D.render(); return; }
    D.countResult(res.ok);
    if (q.retry) D.commit(); else settleFirst(q, res.ok);
    const items = res.ok || q.retry ? run.items : [...run.items, { ...q, retry: true }];
    run = { ...run, items, phase: 'fb', typed: input.value, hint: '', last: res };
    D.render();
  }
  /** Срок записи ставим сразу после её последнего вопроса: если выйти посреди подхода, сделанное не пропадёт. */
  function settleFirst(q, ok) {
    const first = { ...run.first, [q.id]: run.first[q.id] !== false && ok };
    const more = run.items.slice(run.i + 1).some((x) => x.id === q.id && !x.retry);
    run = { ...run, first };
    if (more) D.commit(); else NOTE.save(N.gradeItem(NOTE.load(), q.id, first[q.id], today(), run.extra));
  }
  function next() {
    if (!run) return;
    run = run.i + 1 >= run.items.length ? { ...run, phase: 'done' } : { ...run, i: run.i + 1, phase: 'ask', typed: '', hint: '', last: null };
    D.render();
  }

  /* ---------- экраны ---------- */
  function promptHtml(it, f) {
    if (f === 'de') return `<span class="muted small">Напишите так, как записано в тетради</span><span class="ru-big">${esc(it.ru)}</span>`;
    const ask = f === 'mit'
      ? `<span class="huge" lang="de">${esc(it.de)}</span><span class="ru-big">${/[a-zäöü]+ (Akk|Dat|Gen)/i.test(it.mit.replace(/\S+\?/g, '')) ? 'С каким предлогом и падежом?' : 'С каким падежом?'}</span>${/·/.test(it.mit) ? '<span class="small muted">Подойдёт любой из вариантов.</span>' : ''}`
      : `<span class="huge"><span class="muted">er</span> ___</span><span class="ru-big" lang="de">${esc(it.de)}</span>`;
    return `<span class="muted small">${esc(it.ru || TITLES[f])}</span>${ask}`;
  }
  function feedbackHtml(it, f) {
    const { ok, near } = run.last;
    const full = f === 'mit' ? `${esc(it.de)} ${NOTE.caseBadges(it.mit)}` : f === 'de' ? esc(it.de) : `er ${esc(it[f])}`;
    const speech = f === 'mit' || f === 'de' ? it.de : `er ${it[f]}`;
    return `<div class="fb ${ok ? 'ok' : 'bad'}" role="status"><span class="verdict">${ok ? 'Верно!' : 'Не совсем'}</span>
        ${near ? '<span class="small">Засчитано. Пишите умлауты: ä, ö, ü, ß.</span>' : ''}
        <span class="answer"><span lang="de">${full}</span> ${D.speakBtn(speech)}</span>
        ${it.ex ? `<span class="small" lang="de">${esc(it.ex)}</span>` : ''}${it.note ? `<span class="small muted">${esc(it.note)}</span>` : ''}
        ${ok || run.items[run.i].retry ? '' : '<span class="small muted">Этот вопрос вернётся в конце.</span>'}</div>
      <div class="s-actions"><span></span><button class="btn primary" id="ntNext" data-act="nt-next">Дальше ↵</button></div>`;
  }
  function questionHtml() {
    const q = run.items[run.i];
    const it = entry(q.id);
    const asking = run.phase === 'ask';
    const pct = Math.round((run.i / run.items.length) * 100);
    return `<div class="session"><div class="s-top"><a class="icon-btn" href="#notebook" aria-label="Завершить">✕</a>
        <div class="track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="s-count">${run.i + 1} / ${run.items.length}</span></div>
      <p class="eyebrow">Моя тетрадь · ${TITLES[q.f]}</p>
      <div class="card"><div class="prompt">${promptHtml(it, q.f)}</div>
        <form class="stack" style="gap:10px" data-form="nt"><div class="type-row"><input id="ntInput" data-uml autocomplete="off" autocapitalize="off" spellcheck="false" lang="de" aria-label="Ваш ответ" maxlength="${N.LIMITS.de}" value="${esc(run.typed)}" ${asking ? '' : 'disabled'}>
          ${asking ? '<button class="btn primary" type="submit">Проверить</button>' : ''}</div>
          ${asking ? `<div class="umlauts">${['ä', 'ö', 'ü', 'ß'].map((c) => `<button type="button" data-act="pr-ins" data-c="${c}">${c}</button>`).join('')}</div>` : ''}
          ${asking && (run.hint || TIPS[q.f]) ? `<span class="small ${run.hint ? '' : 'muted'}" role="status">${run.hint || TIPS[q.f]}</span>` : ''}</form>
        ${asking ? '' : feedbackHtml(it, q.f)}</div></div>`;
  }
  function doneHtml() {
    const ids = Object.keys(run.first);
    const good = ids.filter((id) => run.first[id]).length;
    const missed = ids.filter((id) => !run.first[id]).map(entry).filter(Boolean);
    const left = due().length;
    return `<div class="session"><div class="card" style="align-items:flex-start"><p class="eyebrow">Моя тетрадь</p>
      <h1 class="done-title">${good === ids.length ? 'Отлично, без ошибок!' : 'Готово!'}</h1>
      <div class="row" style="align-items:baseline;gap:8px"><span class="num done-score">${good}</span><span class="muted">из ${ids.length} без ошибок</span></div>
      ${missed.length ? `<p class="small">Завтра повторим: <b lang="de">${missed.map((it) => esc(it.de)).join(', ')}</b></p>` : `<p class="muted small">${run.extra ? 'Это было сверх плана, сроки повторения не изменились.' : 'Записи вернутся через несколько дней, с каждым разом реже.'}</p>`}
      <div class="row">${left ? `<button class="btn primary" data-act="nt-start">Дальше: ещё ${records(left)}</button>` : ''}<a class="btn" href="#notebook">В тетрадь</a></div></div></div>`;
  }
  function render() {
    if (!run) return '<a class="back" href="#notebook">← Моя тетрадь</a><section class="panel empty"><p>Подход закончен. Следующий начинается из тетради.</p></section>';
    return run.phase === 'done' ? doneHtml() : questionHtml();
  }

  /* ---------- приглашения на других экранах ---------- */
  const button = (cls, act, text) => `<button class="btn ${cls}" data-act="${act}">${text}</button>`;
  function panel() {
    const nb = NOTE.load();
    if (!N.trainable(nb).length) return '';
    const n = due().length;
    if (n) return `<section class="panel nb-train"><div><h2>Пора вспомнить ${records(n)}</h2><p class="small muted">Формы, предлоги и фразы из вашей тетради. Ошибки вернутся завтра.</p></div>${button('primary', 'nt-start', 'Тренировать')}</section>`;
    const day = new Date(`${N.nextDay(nb)}T12:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    return `<section class="panel nb-train"><div><h2>На сегодня всё повторено</h2><p class="small muted">Следующая тренировка — ${day}.</p></div>${button('', 'nt-extra', 'Потренировать ещё')}</section>`;
  }
  window.DW_NOTE_TRAIN = Object.freeze({
    panel,
    reviewPanel: () => (due().length ? panel() : ''),
    normItems: () => { const n = due().length; return n ? [['#notebook', `Тетрадь: ${records(n)}`, 'Формы, предлоги и фразы, которые вы выписали', 'nt-start']] : []; },
  });

  D.register({
    views: { 'nb-train': render },
    nav: { 'nb-train': 'notebook' },
    actions: { 'nt-start': () => start(false), 'nt-extra': () => start(true), 'nt-next': () => next() },
    hooks: {
      submit: (ev) => { if (ev.target.matches('[data-form="nt"]')) { ev.preventDefault(); answer(); } },
      afterRender: () => {
        if (location.hash !== HASH || !run) return;
        const el = document.getElementById(run.phase === 'ask' ? 'ntInput' : 'ntNext');
        if (!el) return;
        el.focus();
        if (run.hint) el.setSelectionRange(el.value.length, el.value.length);
      },
    },
  });
  window.addEventListener('hashchange', () => { if (location.hash !== HASH) run = null; });
})();
