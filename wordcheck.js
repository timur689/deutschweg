/* «Проверка всех слов»: по одному проходит все слова курса (или уровня) и запоминает,
   какие вы знаете. Результат сохраняется после каждого ответа, поэтому проверку можно
   прервать и продолжить. Незнакомые слова — список, тренировка и кнопка «в повторение».
   Интервальное повторение сама проверка не трогает. */
(() => {
  'use strict';
  const D = window.DW;
  if (!D || !D.WORDS || !D.WORDS.length) return;
  const { esc, shuffle, wordHtml, wordExtra, speakBtn, plural } = D;

  const EXT_KEY = 'wc';
  const OPTIONS = 4;
  const NEAR_MIN = 6;
  const TRAIN_SIZE = 20;
  const MY = 'my';
  const MODES = [
    ['de2ru', 'Узнаю', 'немецкий → русский'],
    ['ru2de', 'Вспоминаю', 'русский → немецкий'],
    ['type', 'Пишу', 'по-немецки сам'],
  ];
  const ONLY = [['new', 'Непроверенные'], ['bad', 'С ошибками'], ['all', 'Все подряд']];
  const UMLAUTS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

  /* ---------- сохранённое ---------- */
  const saved = () => D.getExt(EXT_KEY) || {};
  const results = () => saved().r || {};
  const setting = (k, def) => (saved()[k] !== undefined ? saved()[k] : def);
  function save(patch) { D.setExt(EXT_KEY, { ...saved(), ...patch }); D.commit(); }

  /* ---------- слова ---------- */
  const levelIds = () => D.LEVELS.map((l) => l.id);
  const levelName = (id) => (id === MY ? 'Мои слова' : id);
  const hasMine = () => D.WORDS.some((w) => w.level === MY);
  const inScope = (scope) => D.WORDS.filter((w) => scope === 'all' || w.level === scope);
  function matches(only, w) {
    const r = results()[w.key];
    if (only === 'new') return r === undefined;
    if (only === 'bad') return r === 0;
    return true;
  }
  /** Очередь: уровни по порядку, внутри уровня — вперемешку. */
  function buildQueue(scope, only) {
    const list = inScope(scope).filter((w) => matches(only, w));
    return [...levelIds(), MY].flatMap((id) => shuffle(list.filter((w) => w.level === id))).map((w) => w.key);
  }
  function tally(words) {
    const r = results();
    const checked = words.filter((w) => r[w.key] !== undefined).length;
    const known = words.filter((w) => r[w.key] === 1).length;
    return { total: words.length, checked, known };
  }
  const badWords = () => D.WORDS.filter((w) => results()[w.key] === 0);

  /** Неверные варианты: того же вида (существительное или нет), по возможности того же уровня. */
  function options(w, field) {
    const same = D.WORDS.filter((x) => x.key !== w.key && !!x.art === !!w.art && x.ru !== w.ru && x[field] !== w[field]);
    const near = same.filter((x) => x.level === w.level);
    const pool = near.length >= NEAR_MIN ? near : same;
    const seen = new Set([w[field]]);
    const out = [];
    shuffle(pool).some((x) => { if (!seen.has(x[field])) { seen.add(x[field]); out.push(x[field]); } return out.length >= OPTIONS - 1; });
    return shuffle([w[field], ...out]);
  }

  /* ---------- прохождение ---------- */
  let run = null; // { mode, keys, i, phase: 'ask'|'fb', opts, fb, ok, bad }
  let last = null; // итог последнего прохождения для экрана результатов
  let confirmReset = false;

  const current = () => (run ? D.WORD[run.keys[run.i]] : null);
  const field = (mode) => (mode === 'de2ru' ? 'ru' : 'de');
  const withOpts = (r) => {
    const w = D.WORD[r.keys[r.i]];
    return { ...r, phase: 'ask', fb: null, opts: w && r.mode !== 'type' ? options(w, field(r.mode)) : [] };
  };
  const go = (hash) => { if (location.hash === hash) { window.scrollTo(0, 0); D.render(); } else location.hash = hash; };

  function start() {
    const keys = buildQueue(setting('scope', 'all'), setting('only', 'new')).filter((k) => D.WORD[k]);
    if (!keys.length) return;
    last = null;
    run = withOpts({ mode: setting('mode', 'de2ru'), keys, i: 0, ok: 0, bad: 0 });
    go('#wc-run');
  }

  function answer(ok, extra) {
    const w = current();
    if (!w || run.phase !== 'ask') return;
    D.countResult(ok);
    save({ r: { ...results(), [w.key]: ok ? 1 : 0 } });
    run = { ...run, phase: 'fb', fb: { ok, ...extra }, ok: run.ok + (ok ? 1 : 0), bad: run.bad + (ok ? 0 : 1) };
  }

  /** Написанный ответ засчитывается и для слова с тем же переводом (синонимы). */
  function checkWritten(typed, w) {
    const own = D.checkTyped(typed, w);
    if (own.ok) return own;
    const twin = D.WORDS.find((x) => x.key !== w.key && x.ru === w.ru && D.checkTyped(typed, x).ok);
    return twin ? { ok: true, msg: `Засчитано: «${twin.de}» тоже так переводится.` } : own;
  }

  function finish() {
    if (run && run.ok + run.bad > 0) last = { ok: run.ok, bad: run.bad, left: run.keys.length - run.i - (run.phase === 'fb' ? 1 : 0) };
    run = null;
    go(last ? '#wc-res' : '#wordcheck');
  }

  function next() {
    if (!run || run.phase !== 'fb') return;
    if (run.i + 1 >= run.keys.length) { run = { ...run, i: run.keys.length }; finish(); return; }
    run = withOpts({ ...run, i: run.i + 1 });
    D.render();
  }

  /* ---------- экран вопроса ---------- */
  function optButton(val, oi, w) {
    const right = val === w[field(run.mode)];
    const cls = run.phase === 'fb' ? (right ? 'right' : (run.fb.pick === val ? 'wrong' : '')) : '';
    const html = run.mode === 'ru2de' ? wordHtml(D.WORDS.find((x) => x.de === val) || { de: val }) : esc(val);
    return `<button class="opt ${cls}" data-act="wc-pick" data-v="${esc(val)}" ${run.phase === 'ask' ? '' : 'disabled'}${run.mode === 'ru2de' ? ' lang="de"' : ''}><kbd>${oi + 1}</kbd>${html}</button>`;
  }

  function askHtml(w) {
    const asking = run.phase === 'ask';
    const dontKnow = asking ? '<div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost small" data-act="wc-skip">Не знаю</button></div>' : '';
    if (run.mode === 'de2ru') {
      return `<div class="prompt"><span class="muted small">Что это значит?</span>
          <div class="row" style="gap:6px"><span class="huge" lang="de">${wordHtml(w)}</span>${speakBtn(w.de)}</div>
          ${w.forms ? `<span class="muted small" lang="de">${esc(w.forms)}</span>` : ''}</div>
        <div class="choices">${run.opts.map((o, i) => optButton(o, i, w)).join('')}</div>${dontKnow}`;
    }
    if (run.mode === 'ru2de') {
      return `<div class="prompt"><span class="muted small">Как это по-немецки?</span><span class="ru-big">${esc(w.ru)}</span></div>
        <div class="choices">${run.opts.map((o, i) => optButton(o, i, w)).join('')}</div>${dontKnow}`;
    }
    const typed = run.fb ? run.fb.typed || '' : '';
    return `<div class="prompt"><span class="muted small">Напишите по-немецки${w.art ? ' — с артиклем' : ''}</span><span class="ru-big">${esc(w.ru)}</span></div>
      <form class="stack" style="gap:10px" data-form="wc-type">
        <div class="type-row"><input id="typeInput" autocomplete="off" autocapitalize="off" spellcheck="false" lang="de" aria-label="Ответ" value="${esc(typed)}" ${asking ? '' : 'disabled'}>
          ${asking ? '<button class="btn primary" type="submit">Проверить</button>' : ''}</div>
        ${asking ? `<div class="row" style="justify-content:space-between"><div class="umlauts">${UMLAUTS.map((c) => `<button type="button" data-act="ins" data-c="${c}">${c}</button>`).join('')}</div>
          <button type="button" class="btn ghost small" data-act="wc-skip">Не знаю</button></div>` : ''}
      </form>`;
  }

  function feedbackHtml(w) {
    if (run.phase !== 'fb') return '';
    const { ok, msg } = run.fb;
    const extra = wordExtra(w);
    return `<div class="fb ${ok ? 'ok' : 'bad'}" role="status"><span class="verdict">${ok ? 'Верно!' : 'Не совсем.'}</span>
        ${msg ? `<span class="small">${esc(msg)}</span>` : ''}
        <span class="answer" lang="de">${wordHtml(w)} ${speakBtn(w.de)}${D.noteBtn(w.de, w.ru)}</span>
        <span class="small muted">${extra}${extra ? ' · ' : ''}${esc(w.ru)}</span></div>
      <div class="s-actions"><span class="small muted">Верно ${run.ok} · ошибок ${run.bad}</span><button class="btn primary" data-act="wc-next" id="wcNext">Дальше ↵</button></div>`;
  }

  function renderRun() {
    const w = current();
    if (!w) { run = null; return renderHome(); }
    const n = run.keys.length;
    const pct = Math.round((run.i / n) * 100);
    return `<div class="session">
      <div class="s-top"><button class="icon-btn" data-act="wc-exit" aria-label="Закончить проверку" title="Закончить — результат сохранится">✕</button>
        <div class="track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
        <span class="s-count">${run.i + 1} / ${n}</span></div>
      <p class="eyebrow">Проверка всех слов · ${esc(levelName(w.level))}</p>
      <div class="card">${askHtml(w)}${feedbackHtml(w)}</div>
    </div>`;
  }

  /* ---------- обзор и настройки ---------- */
  function levelRows() {
    const ids = [...levelIds(), ...(hasMine() ? [MY] : [])];
    return ids.map((id) => {
      const t = tally(inScope(id));
      return `<div class="lvrow"><b>${esc(id === MY ? 'Мои' : id)}</b><div class="meter"><i class="m-s" style="width:${(t.checked / t.total) * 100}%"></i><i class="m-k" style="width:${(t.known / t.total) * 100}%"></i></div>
        <span class="small muted">${t.known} / ${t.checked} / ${t.total}</span></div>`;
    }).join('');
  }

  const chips = (label, act, items, cur) => `<div class="stack" style="gap:6px"><span class="small muted">${label}</span>
    <div class="levels lv-wide" role="group" aria-label="${esc(label)}">${items.map(([id, t, sub]) => `<button class="lv" data-act="${act}" data-id="${esc(id)}" aria-pressed="${cur === id}">${esc(t)}${sub !== undefined ? `<span>${esc(String(sub))}</span>` : ''}</button>`).join('')}</div></div>`;

  function setupPanel() {
    const scope = setting('scope', 'all');
    const only = setting('only', 'new');
    const mode = setting('mode', 'de2ru');
    const pool = inScope(scope);
    const count = (o) => pool.filter((w) => matches(o, w)).length;
    const n = count(only);
    const scopes = [['all', 'Все', D.WORDS.length], ...levelIds().map((id) => [id, id, inScope(id).length]), ...(hasMine() ? [[MY, 'Мои', inScope(MY).length]] : [])];
    const startText = n ? `Начать · ${n} ${plural(n, 'слово', 'слова', 'слов')}` : 'Нет слов для проверки';
    const hint = !n && only === 'new' ? '<p class="small muted">Все слова здесь уже проверены. Выберите «С ошибками» или «Все подряд».</p>' : '';
    return `<section class="panel stack" style="gap:14px">
      ${chips('Какие уровни', 'wc-scope', scopes, scope)}
      ${chips('Какие слова', 'wc-only', ONLY.map(([id, t]) => [id, t, count(id)]), only)}
      ${chips('Как проверять', 'wc-mode', MODES, mode)}
      ${hint}<div class="row"><button class="btn primary" data-act="wc-start" ${n ? '' : 'disabled'}>${startText}</button></div>
    </section>`;
  }

  function renderHome() {
    const all = tally(D.WORDS);
    const bad = badWords().length;
    const pct = all.checked ? Math.round((all.known / all.checked) * 100) : 0;
    const reset = confirmReset
      ? '<span class="small">Стереть результаты проверки? Прогресс уроков и повторения останется.</span><button class="btn small" data-act="wc-reset-yes">Стереть</button><button class="btn ghost small" data-act="wc-reset-no">Отмена</button>'
      : '<button class="btn ghost small" data-act="wc-reset">Сбросить результаты</button>';
    return `<a class="back" href="#practice">← Практика</a>
      <div class="page-head"><h1>Проверка всех слов</h1><p class="muted">Все ${all.total} ${plural(all.total, 'слово', 'слова', 'слов')} курса по одному. Результат сохраняется после каждого ответа — можно остановиться в любой момент и продолжить потом с непроверенных.</p></div>
      <section class="panel stack" style="gap:12px">
        <div class="row" style="align-items:baseline;gap:8px"><span class="num done-score">${all.known}</span><span class="muted">${plural(all.known, 'слово знаете', 'слова знаете', 'слов знаете')} · проверено ${all.checked} из ${all.total}${all.checked ? ` · ${pct}% верно` : ''}</span></div>
        <div class="stack" style="gap:8px">${levelRows()}</div>
        <span class="small muted">Знаю / проверено / всего</span>
        ${bad ? `<div class="row"><a class="btn" href="#wc-res">Незнакомые слова · ${bad}</a></div>` : ''}
      </section>
      ${setupPanel()}
      ${all.checked ? `<div class="row" style="gap:8px">${reset}</div>` : ''}`;
  }

  /* ---------- незнакомые слова ---------- */
  function renderResults() {
    const bad = badWords();
    const inReview = (w) => (D.getState().words[w.key] || {}).b > 0;
    const notInReview = bad.filter((w) => !inReview(w)).length;
    const summary = last ? `<section class="fb ${last.bad ? 'bad' : 'ok'}" role="status"><span class="verdict">Верно ${last.ok} из ${last.ok + last.bad}</span>
        <span class="small">${last.left ? `Осталось ${last.left} — продолжите, когда будет время.` : 'Проверка пройдена до конца.'}</span></section>` : '';
    const groups = [...levelIds(), MY].map((id) => [id, bad.filter((w) => w.level === id)]).filter(([, list]) => list.length);
    const list = groups.map(([id, ws]) => `<div class="lvl-head">${esc(levelName(id))} <span>${ws.length}</span></div>
      <section class="panel dict">${ws.map((w) => `<div class="drow"><div class="wd" lang="de">${wordHtml(w)}</div><div class="ru small">${esc(w.ru)}</div><div class="acts">${speakBtn(w.de)}${D.noteBtn(w.de, w.ru)}</div></div>`).join('')}</section>`).join('');
    const actions = bad.length ? `<div class="row" style="gap:8px">
        <button class="btn primary" data-act="wc-train">Тренировать${bad.length > TRAIN_SIZE ? ` ${TRAIN_SIZE}` : ''}</button>
        <button class="btn" data-act="wc-again">Проверить ещё раз</button>
        ${notInReview ? `<button class="btn" data-act="wc-review">В повторение · ${notInReview}</button>` : '<span class="pill ok">Все в повторении</span>'}</div>` : '';
    return `<a class="back" href="#wordcheck">← Проверка всех слов</a>
      <div class="page-head"><h1>Незнакомые слова</h1><p class="muted">${bad.length ? `${bad.length} ${plural(bad.length, 'слово', 'слова', 'слов')} с ошибкой в последней проверке. Когда ответите верно, слово уйдёт из списка.` : 'Ошибок нет — все проверенные слова вы знаете.'}</p></div>
      ${summary}${actions}${list}
      <div class="row"><a class="btn" href="#wordcheck">${last && last.left ? 'Продолжить проверку' : 'К проверке'}</a></div>`;
  }

  /* ---------- события ---------- */
  const rerender = () => { const y = window.scrollY; D.render(); window.scrollTo(0, y); };
  const onRun = () => run && location.hash === '#wc-run';

  D.register({
    views: { wordcheck: renderHome, wc: (id) => (id === 'run' && run ? renderRun() : id === 'res' ? renderResults() : renderHome()) },
    prefixes: [['wc-', 'wc']],
    nav: { wordcheck: 'practice', wc: 'practice' },
    actions: {
      'wc-scope': (el) => { save({ scope: el.dataset.id }); rerender(); },
      'wc-only': (el) => { save({ only: el.dataset.id }); rerender(); },
      'wc-mode': (el) => { save({ mode: el.dataset.id }); rerender(); },
      'wc-start': start,
      'wc-pick': (el) => { const w = current(); if (w) { answer(el.dataset.v === w[field(run.mode)], { pick: el.dataset.v }); D.render(); } },
      'wc-skip': () => { const input = document.getElementById('typeInput'); answer(false, { typed: input ? input.value : '', msg: 'Ничего страшного — запомните:' }); D.render(); },
      'wc-next': next,
      'wc-exit': finish,
      'wc-train': () => D.startWordSession(shuffle(badWords()).slice(0, TRAIN_SIZE), 'Незнакомые слова', '#wc-res'),
      'wc-again': () => { save({ scope: 'all', only: 'bad' }); start(); },
      'wc-review': () => { badWords().forEach((w) => D.addToReview(w.key)); rerender(); },
      'wc-reset': () => { confirmReset = true; rerender(); },
      'wc-reset-no': () => { confirmReset = false; rerender(); },
      'wc-reset-yes': () => { confirmReset = false; last = null; save({ r: {} }); rerender(); },
    },
    hooks: {
      submit: (ev) => {
        if (!ev.target.matches('[data-form="wc-type"]')) return;
        ev.preventDefault();
        const w = current();
        const input = document.getElementById('typeInput');
        if (!w || !input || run.phase !== 'ask') return;
        const res = checkWritten(input.value, w);
        answer(res.ok, { typed: input.value, msg: res.msg });
        D.render();
      },
      keydown: (ev) => {
        if (!onRun()) return;
        if (run.phase === 'fb' && ev.key === 'Enter' && !ev.target.closest('button')) { ev.preventDefault(); next(); return; }
        if (run.phase === 'ask' && ev.target.tagName !== 'INPUT' && /^[1-4]$/.test(ev.key)) {
          const btn = document.querySelectorAll('[data-act="wc-pick"]')[Number(ev.key) - 1];
          if (btn) { ev.preventDefault(); btn.click(); }
        }
      },
      afterRender: () => {
        if (!onRun()) return;
        const el = run.phase === 'fb' ? document.getElementById('wcNext') : document.getElementById('typeInput');
        if (el) el.focus({ preventScroll: true });
      },
    },
  });

  /* Ушли со страниц проверки — прохождение закрывается (ответы уже сохранены). */
  window.addEventListener('hashchange', () => {
    const h = location.hash;
    if (h !== '#wc-run') run = null;
    if (h !== '#wordcheck' && !h.startsWith('#wc-')) { last = null; confirmReset = false; }
  });
})();
