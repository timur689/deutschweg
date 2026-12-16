/* «Мой план» (#plan): приложение само подбирает следующие новые слова и глаголы по порядку курса,
   следит за дневной нормой новых слов и ведёт интервальное повторение глаголов (#vlearn).
   Логика — autoplan-core.js, формы глаголов — verb-forms.js. Состояние — ext.auto. */
(() => {
  'use strict';
  const D = window.DW;
  const A = window.DW_AUTO;
  const V = window.DW_VERBS;
  if (!D || !A || !V) return;
  const { esc, plural, shuffle } = D;

  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const PREVIEW_VERBS = 3;
  const EXTRA_VERBS = 3;
  const LEARN_PERSONS = { pres: [1, 2], prat: [0, 2, 3], perf: [0, 1, 2, 3, 4, 5] };
  const fold = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ').replace(/[.!]+$/, '');
  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const VERB = Object.fromEntries(V.VERBS.map((v) => [v.inf, v]));

  /* ---------- состояние ---------- */
  const auto = () => A.normalize(D.getExt('auto'));
  const day = () => D.dayKey();
  const save = (next) => { D.setExt('auto', next); D.commit(); };
  const started = (k) => (D.getState().words[k] || {}).b > 0;
  const words = (n) => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
  const verbsN = (n) => `${n} ${plural(n, 'глагол', 'глагола', 'глаголов')}`;

  function groupLabel(g) {
    const u = D.UNIT[g.id];
    if (u) return `${g.level} · Урок ${u.num} · ${u.t}`;
    const p = D.PACK[g.id];
    return p ? `${g.level} · Набор ${p.num} · ${p.t}` : g.t;
  }

  /** Что предложить из слов: остаток на сегодня и следующий набор (extra — сверх плана). */
  function wordOffer(extra = false) {
    const plan = A.wordPlan(auto(), day(), D.dueWords().length);
    const set = A.nextWordSet(D.GROUPS, started, extra ? A.SET_SIZE : plan.size);
    return { ...plan, set };
  }
  function verbOffer(extra = false) {
    const plan = A.verbPlan(auto(), day());
    return { ...plan, list: A.nextVerbSet(V.VERBS, auto(), extra ? EXTRA_VERBS : plan.left) };
  }
  const dueVerbList = () => A.dueVerbs(V.VERBS, auto(), day());
  const backHash = () => (location.hash && location.hash !== '#vlearn' ? location.hash : '#home');

  /* ---------- новые слова: сессия из app.js ---------- */
  function startWords(extra = false) {
    const o = wordOffer(extra);
    if (!o.set) return;
    D.startLearnWords(o.set.keys, { title: `Новые слова · ${o.set.from[0].t}`, back: backHash(), tag: 'auto', doneNext: nextAfterSession });
  }

  /** Кнопка следующего шага после любого подхода: ещё слова, глаголы или план. */
  function nextAfterSession() {
    const w = wordOffer();
    if (w.left > 0 && w.set) return `<button class="btn primary" data-act="plan-words">Ещё ${words(w.set.keys.length)}</button>`;
    const v = verbOffer();
    if (v.list.length) return `<button class="btn primary" data-act="plan-verbs">Новые глаголы: ${esc(v.list.map((x) => x.inf).join(', '))}</button>`;
    if (dueVerbList().length) return '<button class="btn primary" data-act="plan-vreview">Повторить глаголы</button>';
    return '<a class="btn" href="#plan" data-act="close">Мой план</a>';
  }

  /* ---------- глаголы: своя сессия ---------- */
  let vs = null;

  function questionsFor(inf, tenses) {
    return tenses.map((t) => ({ t: 'q', inf, tense: t, p: pickOne(LEARN_PERSONS[t]) }));
  }
  function openVerbs(next) {
    vs = { i: 0, phase: 'ask', typed: '', last: null, first: {}, ok: 0, back: backHash(), ...next };
    if (location.hash === '#vlearn') D.render(); else location.hash = '#vlearn';
  }
  function startVerbs(extra = false) {
    const list = verbOffer(extra).list;
    if (!list.length) return;
    const intro = list.map((v, n) => ({ t: 'intro', inf: v.inf, n: n + 1, of: list.length }));
    const qs = shuffle(list.flatMap((v) => questionsFor(v.inf, ['pres', 'prat', 'perf'])));
    openVerbs({ kind: 'learn', infs: list.map((v) => v.inf), items: [...intro, ...qs] });
  }
  function startVerbReview() {
    const list = dueVerbList();
    if (!list.length) return;
    const qs = shuffle(list.flatMap((v) => questionsFor(v.inf, shuffle(['pres', 'prat', 'perf']).slice(0, 2))));
    openVerbs({ kind: 'review', infs: list.map((v) => v.inf), items: qs });
  }

  /** Ответ засчитывается без учёта регистра; умлауты можно заменить на ae/oe/ue/ss; местоимение можно написать. */
  function judge(typed, right, pron) {
    const parts = clean(typed).split(' ');
    const prons = pron.toLowerCase().split('/');
    const body = parts.length > 1 && prons.includes(parts[0].toLowerCase()) ? parts.slice(1).join(' ') : parts.join(' ');
    const exact = body.toLowerCase() === right.toLowerCase();
    const near = !exact && fold(body) === fold(right);
    return { ok: exact || near, near };
  }

  function answerVerb() {
    const input = document.getElementById('vInput');
    if (!input || !vs || vs.phase !== 'ask') return;
    const it = vs.items[vs.i];
    const right = V.formsOf(VERB[it.inf], it.tense)[it.p];
    const res = judge(input.value, right, V.PRONOUNS[it.p]);
    D.countResult(res.ok);
    D.commit();
    const first = it.retry ? vs.first : { ...vs.first, [it.inf]: vs.first[it.inf] !== false && res.ok };
    const items = res.ok || it.retry ? vs.items : [...vs.items, { ...it, retry: true }];
    vs = { ...vs, items, first, phase: 'fb', typed: input.value, ok: vs.ok + (res.ok && !it.retry ? 1 : 0), last: { ...res, right } };
    D.render();
  }

  function finishVerbs() {
    const d = day();
    let next = auto();
    vs.infs.forEach((inf) => {
      const clean1 = vs.first[inf] !== false;
      next = vs.kind === 'learn' ? A.learnVerb(next, inf, clean1, d) : A.gradeVerb(next, inf, clean1, d);
    });
    if (vs.kind === 'learn') next = A.addDone(next, d, 'v', vs.infs.length);
    save(next);
    vs = { ...vs, phase: 'done' };
    D.render();
  }

  function nextVerbItem() {
    if (!vs) return;
    if (vs.i + 1 >= vs.items.length) { finishVerbs(); return; }
    vs = { ...vs, i: vs.i + 1, phase: 'ask', typed: '', last: null };
    D.render();
  }

  function verbTable(v) {
    const cols = ['pres', 'prat', 'perf'].map((t) => V.formsOf(v, t));
    return `<div class="tbl"><table><tr><th></th><th>Präsens</th><th>Präteritum</th><th>Perfekt</th></tr>
      ${V.PRONOUNS.map((p, i) => `<tr><td class="muted">${p}</td>${cols.map((c) => `<td>${esc(c[i])}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }

  function sessionTop(pct, label) {
    return `<div class="s-top"><a class="icon-btn" href="${esc(vs.back)}" aria-label="Завершить">✕</a>
      <div class="track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <span class="s-count">${label}</span></div>`;
  }

  function renderVerbIntro(it) {
    const v = VERB[it.inf];
    const last = it.n === it.of;
    return `<div class="session">${sessionTop(Math.round(((it.n - 1) / it.of) * 100), `${it.n} / ${it.of}`)}
      <p class="eyebrow">Новые глаголы · сначала посмотрите</p>
      <div class="card"><div class="prompt"><span class="muted small">Новый глагол — прочитайте формы и послушайте</span>
          <div class="row" style="gap:6px"><span class="huge" lang="de">${esc(v.inf)}</span>${D.speakBtn(v.inf)}${D.noteBtn(v.inf, v.ru)}</div>
          <span class="ru-big">${esc(v.ru)}</span>
          <span class="small muted" lang="de">er ${esc(v.pres[2])} · er ${esc(V.formsOf(v, 'prat')[2])} · er ${esc(v.perf)}</span></div>
        ${verbTable(v)}
        <div class="s-actions"><span></span><button class="btn primary" data-act="v-next" id="vNext">${last ? 'Начать упражнения ↵' : 'Дальше ↵'}</button></div>
      </div></div>`;
  }

  function renderVerbQ(it) {
    const v = VERB[it.inf];
    const skip = vs.items.filter((x) => x.t === 'intro').length;
    const pct = Math.round(((vs.i - skip) / (vs.items.length - skip)) * 100);
    const fb = vs.phase === 'fb' ? `<div class="fb ${vs.last.ok ? 'ok' : 'bad'}"><span class="verdict">${vs.last.ok ? 'Верно!' : 'Не совсем'}</span>
        ${vs.last.near ? '<span class="small">Засчитано. Пишите умлауты: ä, ö, ü, ß.</span>' : ''}
        <span class="answer" lang="de">${esc(V.PRONOUNS[it.p])} ${esc(vs.last.right)}</span>
        ${vs.last.ok ? '' : '<span class="small muted">Этот вопрос вернётся в конце.</span>'}</div>
        <details class="small"><summary>Вся таблица «${esc(v.inf)}»</summary>${verbTable(v)}</details>
        <div class="s-actions"><span></span><button class="btn primary" id="vNext" data-act="v-next">Дальше ↵</button></div>` : '';
    return `<div class="session">${sessionTop(pct, `${vs.i - skip + 1} / ${vs.items.length - skip}`)}
      <p class="eyebrow">${vs.kind === 'learn' ? 'Новые глаголы' : 'Повторение глаголов'} · ${V.TENSES[it.tense]}</p>
      <div class="card"><div class="prompt"><span class="muted small">${V.TENSES[it.tense]} · ${esc(v.ru)}</span>
          <span class="huge"><span class="muted">${esc(V.PRONOUNS[it.p])}</span> ___</span><span class="ru-big" lang="de">${esc(v.inf)}</span></div>
        <form class="stack" style="gap:10px" data-form="vq"><div class="type-row"><input id="vInput" data-uml autocomplete="off" autocapitalize="off" spellcheck="false" lang="de" aria-label="Форма глагола" value="${esc(vs.typed)}" ${vs.phase === 'fb' ? 'disabled' : ''}>
          ${vs.phase === 'ask' ? '<button class="btn primary" type="submit">Проверить</button>' : ''}</div>
          ${vs.phase === 'ask' ? `<div class="umlauts">${['ä', 'ö', 'ü', 'ß'].map((c) => `<button type="button" data-act="pr-ins" data-c="${c}">${c}</button>`).join('')}</div>` : ''}
          ${it.tense === 'perf' && vs.phase === 'ask' ? '<span class="small muted">Напишите вспомогательный глагол и причастие: например, «hat gemacht».</span>' : ''}</form>
        ${fb}</div></div>`;
  }

  function renderVerbDone() {
    const total = vs.infs.length;
    const clean1 = vs.infs.filter((inf) => vs.first[inf] !== false).length;
    return `<div class="session"><div class="card" style="align-items:flex-start">
      <p class="eyebrow">${vs.kind === 'learn' ? 'Новые глаголы' : 'Повторение глаголов'}</p>
      <h1 class="done-title">${clean1 === total ? 'Отлично, без ошибок!' : 'Готово!'}</h1>
      <div class="row" style="align-items:baseline;gap:8px"><span class="num done-score">${clean1}</span><span class="muted">из ${verbsN(total)} без ошибок</span></div>
      <p class="muted small">${vs.kind === 'learn' ? 'Глаголы добавлены в повторение — приложение само напомнит о них.' : 'Следующее повторение приложение назначит само.'}</p>
      <div class="row">${nextAfterSession()}<a class="btn" href="${esc(vs.back)}">Готово</a></div>
    </div></div>`;
  }

  function renderVerbSession() {
    if (!vs) return '<a class="back" href="#plan">← Мой план</a><section class="panel"><p class="muted">Подход закончен. Следующие глаголы — в «Моём плане».</p></section>';
    if (vs.phase === 'done') return renderVerbDone();
    const it = vs.items[vs.i];
    return it.t === 'intro' ? renderVerbIntro(it) : renderVerbQ(it);
  }

  /* ---------- экран «Мой план» ---------- */
  function wordCards(keys) {
    return `<div class="words">${keys.map((k) => D.WORD[k]).filter(Boolean).map((w) => `<div class="word"><div>${D.wordHtml(w)}<div class="ru">${esc(w.ru)}</div></div><div class="word-acts">${D.speakBtn(w.de)}${D.noteBtn(w.de, w.ru)}</div></div>`).join('')}</div>`;
  }

  function reviewPanel() {
    const due = D.dueWords().length;
    const dv = dueVerbList().length;
    if (!due && !dv) return '';
    return `<section class="panel stack" style="gap:10px"><h3>Сначала повторение</h3>
      <p class="small muted" style="margin:0">То, что вот-вот забудется. Приложение само назначает, когда повторять.</p>
      <div class="row">${due ? `<button class="btn primary" data-act="review">Слова: ${due}</button>` : ''}${dv ? `<button class="btn ${due ? '' : 'primary'}" data-act="plan-vreview">Глаголы: ${dv}</button>` : ''}</div></section>`;
  }

  function wordsPanel() {
    const o = wordOffer();
    const head = `<div class="step-head"><h2>Новые слова</h2><span class="small muted">сегодня ${o.done} / ${o.goal}</span></div>`;
    if (!o.goal) return `<section class="panel stack">${head}<p class="small muted" style="margin:0">Новые слова выключены — включите ниже.</p></section>`;
    const extra = wordOffer(true);
    if (!extra.set) return `<section class="panel stack">${head}<p class="muted" style="margin:0">Все слова курса уже в повторении. Wunderbar!</p></section>`;
    if (!o.left) {
      return `<section class="panel stack">${head}<p class="muted" style="margin:0">План по новым словам на сегодня выполнен. Завтра приложение предложит следующие.</p>
        <div class="row"><button class="btn ghost" data-act="plan-words-extra">Учить ещё ${words(extra.set.keys.length)}</button></div></section>`;
    }
    const set = o.set;
    const heavy = o.heavy ? `<p class="small muted" style="margin:0">К повторению больше ${A.DUE_LIMIT} слов, поэтому новых пока по ${A.SMALL_SET} за подход — лучше чередовать с повторением.</p>` : '';
    return `<section class="panel stack">${head}
      <p class="small muted" style="margin:0">Следующие по курсу: ${esc(set.from.map(groupLabel).join('; '))}</p>
      ${wordCards(set.keys)}${heavy}
      <div class="row"><button class="btn primary" data-act="plan-words">Учить ${words(set.keys.length)} ${ARROW}</button></div></section>`;
  }

  function verbsPanel() {
    const o = verbOffer();
    const st = A.verbStats(V.VERBS, auto());
    const head = `<div class="step-head"><h2>Новые глаголы</h2><span class="small muted">сегодня ${o.done} / ${o.goal}</span></div>`;
    if (!o.goal) return `<section class="panel stack">${head}<p class="small muted" style="margin:0">Новые глаголы выключены — включите ниже.</p></section>`;
    const extra = verbOffer(true).list;
    if (!extra.length) return `<section class="panel stack">${head}<p class="muted" style="margin:0">Все ${st.total} глаголов уже в повторении.</p></section>`;
    if (!o.list.length) {
      return `<section class="panel stack">${head}<p class="muted" style="margin:0">Глаголы на сегодня выучены. Завтра будут следующие.</p>
        <div class="row"><button class="btn ghost" data-act="plan-verbs-extra">Учить ещё: ${esc(extra.map((v) => v.inf).join(', '))}</button></div></section>`;
    }
    return `<section class="panel stack">${head}
      <p class="small muted" style="margin:0">Формы Präsens, Präteritum и Perfekt — сначала таблица, потом упражнения.</p>
      <div class="words">${o.list.map((v) => `<div class="word"><div><span class="wd" lang="de">${esc(v.inf)}</span><div class="pl">er ${esc(v.pres[2])} · ${esc(v.perf)}</div><div class="ru">${esc(v.ru)}</div></div><div class="word-acts">${D.speakBtn(v.inf)}${D.noteBtn(v.inf, v.ru)}</div></div>`).join('')}</div>
      <div class="row"><button class="btn primary" data-act="plan-verbs">Учить ${verbsN(o.list.length)} ${ARROW}</button></div></section>`;
  }

  function wherePanel() {
    const st = D.getState();
    const all = D.GROUPS.flatMap((g) => g.keys);
    const uniq = [...new Set(all)];
    const startedN = uniq.filter(started).length;
    const nextSet = A.nextWordSet(D.GROUPS, started, 1);
    const vst = A.verbStats(V.VERBS, auto());
    const next = D.nextUnit();
    const unitsDone = D.UNITS.filter((u) => D.unitDone(u)).length;
    const packsDone = D.GROUPS.filter((g) => g.isPack && (st.units[g.id] || {}).w).length;
    const packsAll = D.GROUPS.filter((g) => g.isPack).length;
    return `<section class="panel stack" style="gap:8px"><h3>Где вы сейчас</h3>
      <p class="small" style="margin:0">Слова: в повторении ${startedN} из ${uniq.length}${nextSet ? ` · новые берутся с уровня <b>${esc(nextSet.level)}</b>` : ''}.</p>
      <p class="small" style="margin:0">Глаголы: учите ${vst.started} из ${vst.total}, выучено ${vst.known}.</p>
      <p class="small" style="margin:0">Уроки: пройдено ${unitsDone} из ${D.UNITS.length}${next ? ` · дальше <a href="#unit-${next.id}">${esc(next.level)} · ${esc(next.t)}</a>` : ''}. Наборы слов: ${packsDone} из ${packsAll}.</p>
      <p class="small muted" style="margin:0">Когда все слова урока или набора уже в повторении, приложение само отмечает их пройденными. Закончились слова уровня — переходит на следующий.</p></section>`;
  }

  function settingsPanel() {
    const a = auto();
    const chips = (kind, list, cur, label) => `<div class="seg2" role="group" aria-label="${label}">${list.map((n) => `<button class="chip-t" data-act="plan-goal" data-kind="${kind}" data-n="${n}" aria-pressed="${cur === n}">${n || 'выкл.'}</button>`).join('')}</div>`;
    return `<section class="panel stack"><h3>Сколько нового в день</h3>
      <span class="small muted">Новых слов</span>${chips('words', A.WORD_GOALS, a.words, 'Новых слов в день')}
      <span class="small muted">Новых глаголов</span>${chips('verbs', A.VERB_GOALS, a.verbs, 'Новых глаголов в день')}</section>`;
  }

  function renderPlan() {
    return `<a class="back" href="#practice">← Практика</a>
      <div class="page-head"><p class="eyebrow">Мой план</p><h1>Новое на сегодня</h1>
        <p class="muted">Приложение само подбирает следующие слова и глаголы по порядку курса и двигает вас дальше. Вам остаётся нажать «Учить».</p></div>
      ${reviewPanel()}${wordsPanel()}${verbsPanel()}${wherePanel()}${settingsPanel()}`;
  }

  /* ---------- предложения для главной и нормы дня ---------- */
  /** [заголовок, подпись, действие] — то, что приложение предлагает сейчас. */
  function offers() {
    const out = [];
    const w = wordOffer();
    if (w.left > 0 && w.set) out.push([`Новые слова: ${w.set.keys.length}`, `${w.set.from[0].level} · ${w.set.from[0].t}`, 'plan-words']);
    const v = verbOffer();
    if (v.list.length) out.push([`Новые глаголы: ${v.list.slice(0, PREVIEW_VERBS).map((x) => x.inf).join(', ')}`, 'Präsens, Präteritum, Perfekt', 'plan-verbs']);
    const dv = dueVerbList().length;
    if (dv) out.push([`Повторить ${verbsN(dv)}`, 'Спряжение, которое пора освежить', 'plan-vreview']);
    return out;
  }

  window.DW_PLAN = Object.freeze({
    homeLinks: () => offers().map(([t, sub, act]) => `<button class="home-due plan-step" data-act="${act}"><span><small>${esc(sub)}</small>${esc(t)}</span>${ARROW}</button>`).join(''),
    normItems: () => offers().map(([t, sub, act]) => ['#plan', t, sub, act]),
  });

  D.register({
    views: { plan: renderPlan, vlearn: renderVerbSession },
    nav: { plan: 'practice', vlearn: 'practice' },
    actions: {
      'plan-words': () => startWords(false),
      'plan-words-extra': () => startWords(true),
      'plan-verbs': () => startVerbs(false),
      'plan-verbs-extra': () => startVerbs(true),
      'plan-vreview': () => startVerbReview(),
      'plan-goal': (el) => { save(A.setGoal(auto(), el.dataset.kind, Number(el.dataset.n))); D.render(); },
      'v-next': () => nextVerbItem(),
    },
    hooks: {
      sessionDone: (s) => { if (s.tag === 'auto') D.setExt('auto', A.addDone(auto(), day(), 'w', Object.keys(s.first).length)); },
      submit: (ev) => { if (ev.target.matches('[data-form="vq"]')) { ev.preventDefault(); answerVerb(); } },
      afterRender: () => {
        if (location.hash !== '#vlearn' || !vs) return;
        const el = document.getElementById(vs.phase === 'ask' && vs.items[vs.i].t === 'q' ? 'vInput' : 'vNext');
        if (el) el.focus();
      },
    },
  });

  window.addEventListener('hashchange', () => { if (location.hash !== '#vlearn') vs = null; });
})();
