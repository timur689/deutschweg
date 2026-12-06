/* «Грамматика вперемешку» (#grx, в «Практике»): 11 тем — артикли и падежи, окончания прилагательных,
   предлоги, местоимения, Präsens, Perfekt, Präteritum, порядок слов, степени сравнения, род, мн. число.
   Задания каждый раз собираются заново (grammar-gen.js из grammar-data.js), ошибка возвращается
   через несколько заданий. Настройки и статистика по темам — в ext.grx. */
(() => {
  'use strict';
  const D = window.DW;
  const G = window.DE_GRAMMAR;
  if (!D || !G || !G.TOPICS.length) return;
  const { esc } = D;
  const { TOPICS, pick } = G;
  const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
  const EXT_KEY = 'grx';
  const MIX = 'mix';
  const ROUND = 12;
  const RETRY_AFTER = 3;
  const GEN_TRIES = 12;
  const UMLAUTS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];
  const PRAISE = ['Richtig!', 'Genau!', 'Super!', 'Sehr gut!'];

  const norm = (v) => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const saved = () => D.getExt(EXT_KEY) || {};
  const save = (patch) => { D.setExt(EXT_KEY, { ...saved(), ...patch }); D.commit(); };
  const selected = () => {
    const sel = (saved().sel || []).filter((id) => TOPIC[id]);
    return sel.length ? sel : TOPICS.map((t) => t.id);
  };
  const typing = () => Boolean(saved().typing);
  const rerender = () => { const y = window.scrollY; D.render(); window.scrollTo(0, y); };

  /* ---------- раунд ---------- */
  let lastInput = null;
  let s = null; // { id, topics, step, newLeft, retry: [{ q, due }], used, q, phase, fb, order, firstOk, fresh, done }

  function generate(topics, used) {
    for (let i = 0; i < GEN_TRIES; i += 1) {
      const topic = pick(topics);
      const q = { ...TOPIC[topic].gen(), topic };
      if (!used.has(q.key) || i === GEN_TRIES - 1) return q;
    }
    return null;
  }

  function start(id) {
    const topics = id === MIX ? selected() : [id];
    s = { id, topics, step: 0, newLeft: ROUND, retry: [], used: new Set(), firstOk: 0, fresh: 0, done: false };
    advance();
  }

  function advance() {
    const dueIdx = s.retry.findIndex((r) => r.due <= s.step);
    const takeRetry = dueIdx >= 0 || (s.newLeft === 0 && s.retry.length);
    if (takeRetry) {
      const idx = dueIdx >= 0 ? dueIdx : 0;
      s = { ...s, q: { ...s.retry[idx].q, isRetry: true }, retry: s.retry.filter((_, i) => i !== idx) };
    } else if (s.newLeft > 0) {
      const q = generate(s.topics, s.used);
      s = { ...s, q, newLeft: s.newLeft - 1, used: new Set([...s.used, q.key]) };
    } else {
      finish();
      return;
    }
    s = { ...s, phase: 'ask', fb: null, order: [], pool: s.q.kind === 'order' ? shuffledPool(s.q.chunks.length) : null };
  }

  function shuffledPool(n) {
    const idx = [...Array(n).keys()];
    for (let i = 0; i < 10; i += 1) {
      const out = G.shuffle(idx);
      if (out.some((v, j) => v !== j)) return out;
    }
    return idx.reverse();
  }

  function finish() {
    const best = saved().best || {};
    const prev = best[s.id];
    s = { ...s, done: true };
    if (prev === undefined || s.firstOk > prev) save({ best: { ...best, [s.id]: s.firstOk } });
  }

  /* ---------- проверка ---------- */
  const blankOk = (blank, value) => blank.answers.some((a) => norm(a) === norm(value));

  function isCorrect(q, values) {
    if (q.kind === 'order') return norm(values[0]) === norm(q.answer);
    return q.blanks.every((b, i) => blankOk(b, values[i]));
  }

  function settle(values) {
    const { q } = s;
    const ok = isCorrect(q, values);
    D.countResult(ok);
    const st = saved().st || {};
    const prev = st[q.topic] || { r: 0, t: 0 };
    save({ st: { ...st, [q.topic]: { r: prev.r + (ok ? 1 : 0), t: prev.t + 1 } } });
    const retry = ok ? s.retry : [...s.retry, { q: { ...q, isRetry: false }, due: s.step + RETRY_AFTER }];
    s = {
      ...s,
      phase: 'fb',
      fb: { ok, values },
      retry,
      fresh: s.fresh + (q.isRetry ? 0 : 1),
      firstOk: s.firstOk + (ok && !q.isRetry ? 1 : 0),
    };
    rerender();
    const nb = document.getElementById('grxNext');
    if (nb) nb.focus({ preventScroll: true });
  }

  function checkTyped() {
    if (!s || s.phase !== 'ask') return;
    if (s.q.kind === 'order') {
      if (s.order.length !== s.q.chunks.length) return;
      settle([s.order.map((i) => s.q.chunks[i]).join(' ')]);
      return;
    }
    const inputs = [...document.querySelectorAll('.gr-blank')];
    const values = inputs.map((i) => i.value);
    const empty = inputs.find((i) => !i.value.trim());
    if (empty) { empty.focus(); return; }
    settle(values);
  }

  function next() {
    s = { ...s, step: s.step + 1 };
    advance();
    D.render();
    window.scrollTo(0, 0);
  }

  /* ---------- вид: задание ---------- */
  const useChoices = (q) => q.kind !== 'order' && q.choices && !typing();

  function sentenceHtml(q) {
    const parts = q.text.split('___');
    const values = s.fb ? s.fb.values : [];
    return parts.map((part, i) => {
      if (i === parts.length - 1) return esc(part);
      const b = q.blanks[i];
      if (useChoices(q)) {
        const cls = s.fb ? (s.fb.ok ? ' ok' : ' bad') : '';
        return `${esc(part)}<span class="gr-slot${cls}">${s.fb ? esc(b.show) : '…'}</span>`;
      }
      const size = Math.max(4, b.show.length + 2);
      const state = s.fb ? (blankOk(b, values[i]) ? ' ok' : ' bad') : '';
      return `${esc(part)}<input class="gr-blank${state}" data-i="${i}" size="${size}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="de"
        aria-label="Пропуск ${i + 1}" value="${esc(values[i] || '')}" ${s.fb ? 'disabled' : ''}>`;
    }).join('');
  }

  function choicesHtml(q) {
    const picked = s.fb ? s.fb.values[0] : null;
    return `<div class="choices gr-choices">${q.choices.map((c, i) => {
      let cls = '';
      if (s.fb && norm(c) === norm(q.blanks[0].show)) cls = ' right';
      else if (s.fb && norm(c) === norm(picked)) cls = ' wrong';
      return `<button type="button" class="opt${cls}" data-act="grx-pick" data-v="${esc(c)}" ${s.fb ? 'disabled' : ''} lang="de"><kbd>${i + 1}</kbd>${esc(c)}</button>`;
    }).join('')}</div>`;
  }

  function orderHtml(q) {
    const used = new Set(s.order);
    const cls = s.fb ? (s.fb.ok ? ' ok' : ' bad') : '';
    const line = s.order.length
      ? s.order.map((i) => `<button type="button" class="chip" data-act="grx-unpick" data-i="${i}" ${s.fb ? 'disabled' : ''}>${esc(q.chunks[i])}</button>`).join('')
      : '<span class="muted small">Нажимайте на слова по порядку…</span>';
    const pool = s.fb ? '' : `<div class="bank" lang="de">${s.pool.map((i) => (used.has(i)
      ? `<span class="chip gr-used" aria-hidden="true">${esc(q.chunks[i])}</span>`
      : `<button type="button" class="chip" data-act="grx-word" data-i="${i}">${esc(q.chunks[i])}</button>`)).join('')}</div>`;
    return `<div class="gr-line${cls}" lang="de">${line}</div>${pool}`;
  }

  function answerHtml(q) {
    if (q.kind === 'order') return `${esc(q.answer)}${esc(q.punct)}`;
    const parts = q.text.split('___');
    return parts.map((p, i) => esc(p) + (i < q.blanks.length ? `<b class="gr-mark">${esc(q.blanks[i].show)}</b>` : '')).join('');
  }

  function feedbackHtml(q) {
    const { ok } = s.fb;
    const answer = ok && q.kind !== 'order' ? '' : `<span class="answer" lang="de">${answerHtml(q)} ${D.speakBtn(answerSpeech(q))}</span>`;
    const later = ok ? '' : '<span class="small muted">Это задание вернётся через пару вопросов.</span>';
    return `<div class="fb ${ok ? 'ok' : 'bad'}" role="status">
        <span class="verdict">${ok ? pick(PRAISE) : 'Не совсем.'}</span>${answer}
        <span class="small">${q.explain}</span>${later}</div>
      <div class="s-actions"><span></span><button type="button" class="btn primary" data-act="grx-next" id="grxNext">Дальше ↵</button></div>`;
  }

  function answerSpeech(q) {
    if (q.kind === 'order') return q.answer + q.punct;
    const parts = q.text.split('___');
    return parts.map((p, i) => p + (i < q.blanks.length ? q.blanks[i].show : '')).join('').replace(/→/g, ',');
  }

  function controlsHtml(q) {
    if (s.fb) return feedbackHtml(q);
    const canCheck = q.kind !== 'order' || s.order.length === q.chunks.length;
    const keys = q.kind === 'order' || useChoices(q) ? '' : `<div class="umlauts">${UMLAUTS.map((c) => `<button type="button" data-act="grx-ins" data-c="${c}">${c}</button>`).join('')}</div>`;
    const check = useChoices(q) ? '' : `<button class="btn primary" type="submit" ${canCheck ? '' : 'disabled'}>Проверить</button>`;
    return `${keys}<div class="s-actions"><button type="button" class="btn ghost small" data-act="grx-skip">Пропустить</button>${check}</div>`;
  }

  function renderTask() {
    const { q } = s;
    const total = s.step + 1 + s.newLeft + s.retry.length;
    const label = `${TOPIC[q.topic].name}${q.isRetry ? ' · повтор ошибки' : ''}`;
    return `<div class="session">
      <div class="s-top"><a class="icon-btn" href="#grx" aria-label="Выйти">✕</a>
        <div class="track"><i style="width:${Math.round((s.step / total) * 100)}%"></i></div>
        <span class="s-count">${s.step + 1} / ${total}</span></div>
      <form class="card stack" data-form="grx" style="gap:14px">
        <div class="prompt"><span class="muted small">${esc(label)} · ${esc(q.instr)}</span>
          ${q.kind === 'order' ? '' : `<div class="gr-sent" lang="de">${sentenceHtml(q)}</div>`}
          ${q.hint ? `<span class="muted small">(${esc(q.hint)})</span>` : ''}</div>
        ${q.kind === 'order' ? orderHtml(q) : ''}
        ${useChoices(q) ? choicesHtml(q) : ''}
        ${controlsHtml(q)}
      </form></div>`;
  }

  function renderDone() {
    const total = s.fresh;
    return `<section class="panel hero stack"><p class="eyebrow">Раунд завершён</p>
        <h1 class="done-title">${total && s.firstOk === total ? 'Все с первого раза!' : 'Готово!'}</h1>
        <div class="row" style="align-items:baseline"><span class="num done-score">${s.firstOk}</span><span class="muted">из ${total} ${D.plural(total, 'задания', 'заданий', 'заданий')} с первого раза</span></div>
        <div class="row"><button class="btn primary" data-act="grx-again">Ещё раунд</button><a class="btn ghost" href="#grx">Все темы</a></div></section>`;
  }

  const roundTitle = (id) => (id === MIX ? 'Вперемешку' : TOPIC[id].name);

  function renderRound(id) {
    if (id !== MIX && !TOPIC[id]) return renderList();
    if (!s || s.id !== id) start(id);
    const body = s.done ? renderDone() : renderTask();
    return `<div class="page-head"><p class="eyebrow">Грамматика вперемешку</p><h1>${esc(roundTitle(id))}</h1></div>${body}`;
  }

  /* ---------- вид: список тем ---------- */
  const COLORS = ['der', 'die', 'das'];
  function topicCard(t, i) {
    const st = (saved().st || {})[t.id];
    const best = (saved().best || {})[t.id];
    const pct = st && st.t ? `верно ${Math.round((100 * st.r) / st.t)}% из ${st.t}` : 'ещё не пробовали';
    const bestTxt = best === undefined ? '' : ` · лучший раунд ${best}/${ROUND}`;
    return `<a class="pane pack" href="#grx-${t.id}"><span class="hub-dot" style="background:var(--${COLORS[i % COLORS.length]})"></span>
      <span class="pane-big">${esc(t.name)}</span><span class="count">${pct}${bestTxt}</span></a>`;
  }

  function renderList() {
    const sel = new Set(selected());
    const best = (saved().best || {})[MIX];
    return `<a class="back" href="#practice">← Практика</a>
      <div class="page-head"><h1>Грамматика вперемешку</h1><p class="muted">Задания каждый раз новые: слова, падежи, лица и предложения подбираются случайно. После ответа — правило коротко. Ошибка возвращается через пару заданий. Раунд — ${ROUND} заданий.</p></div>
      <section class="panel stack" style="gap:12px">
        <h3>Вперемешку</h3>
        <p class="small muted">Выберите темы — задания пойдут вперемешку из всех отмеченных.${best === undefined ? '' : ` Лучший раунд: ${best}/${ROUND}.`}</p>
        <div class="row gr-topics" role="group" aria-label="Темы">${TOPICS.map((t) => `<button class="chip-t" data-act="grx-topic" data-id="${t.id}" aria-pressed="${sel.has(t.id)}">${esc(t.name)}</button>`).join('')}</div>
        <div class="row" style="gap:8px"><button class="chip-t" data-act="grx-all">Все темы</button>
          <button class="chip-t" data-act="grx-typing" aria-pressed="${typing()}">Печатать ответ вместо кнопок</button></div>
        <div class="row"><a class="btn primary" href="#grx-${MIX}">Начать · ${sel.size} ${D.plural(sel.size, 'тема', 'темы', 'тем')}</a></div>
      </section>
      <div class="sec-head"><h2>По одной теме</h2></div>
      <section class="packs">${TOPICS.map(topicCard).join('')}</section>`;
  }

  /* ---------- действия ---------- */
  function toggleTopic(id) {
    const sel = new Set(selected());
    if (sel.has(id) && sel.size > 1) sel.delete(id); else sel.add(id);
    save({ sel: TOPICS.map((t) => t.id).filter((x) => sel.has(x)) });
    rerender();
  }

  function insertChar(c) {
    const input = document.activeElement && document.activeElement.classList.contains('gr-blank')
      ? document.activeElement
      : (lastInput && lastInput.isConnected ? lastInput : document.querySelector('.gr-blank:not(:disabled)'));
    if (!input) return;
    const a = input.selectionStart != null ? input.selectionStart : input.value.length;
    const b = input.selectionEnd != null ? input.selectionEnd : input.value.length;
    input.value = input.value.slice(0, a) + c + input.value.slice(b);
    input.focus();
    input.setSelectionRange(a + 1, a + 1);
  }

  const withOrder = (order) => { s = { ...s, order }; rerender(); };

  D.register({
    views: { grx: renderList, grxr: (id) => renderRound(id || '') },
    prefixes: [['grx-', 'grxr']],
    nav: { grx: 'practice', grxr: 'practice' },
    actions: {
      'grx-topic': (el) => toggleTopic(el.dataset.id),
      'grx-all': () => { save({ sel: TOPICS.map((t) => t.id) }); rerender(); },
      'grx-typing': () => { save({ typing: !typing() }); rerender(); },
      'grx-pick': (el) => { if (s && s.phase === 'ask') settle([el.dataset.v]); },
      'grx-word': (el) => { if (s && s.phase === 'ask') withOrder([...s.order, Number(el.dataset.i)]); },
      'grx-unpick': (el) => { if (s && s.phase === 'ask') withOrder(s.order.filter((i) => i !== Number(el.dataset.i))); },
      'grx-ins': (el) => insertChar(el.dataset.c),
      'grx-skip': () => next(),
      'grx-next': () => next(),
      'grx-again': () => { start(s.id); D.render(); window.scrollTo(0, 0); },
    },
    hooks: {
      submit: (ev) => { if (ev.target.matches('[data-form="grx"]')) { ev.preventDefault(); checkTyped(); } },
      keydown: (ev) => {
        if (!s || s.done || !location.hash.startsWith('#grx-')) return;
        if (ev.target.closest('input, textarea')) return;
        if (ev.key === 'Enter' && !ev.target.closest('button')) {
          const btn = document.getElementById('grxNext');
          if (btn) { ev.preventDefault(); btn.click(); } else if (s.q.kind === 'order') { ev.preventDefault(); checkTyped(); }
          return;
        }
        if (s.phase !== 'ask') return;
        const n = Number(ev.key);
        const opts = document.querySelectorAll('.gr-choices .opt');
        if (n >= 1 && n <= opts.length) { ev.preventDefault(); opts[n - 1].click(); }
        if (ev.key === 'Backspace' && s.q.kind === 'order' && s.order.length) { ev.preventDefault(); withOrder(s.order.slice(0, -1)); }
      },
      afterRender: () => {
        if (!s || s.phase !== 'ask' || !location.hash.startsWith('#grx-')) return;
        const input = document.querySelector('.gr-blank:not(:disabled)');
        if (input) input.focus({ preventScroll: true });
      },
    },
  });

  document.addEventListener('focusin', (ev) => {
    if (ev.target.classList && ev.target.classList.contains('gr-blank')) lastInput = ev.target;
  });

  /* Новый заход в раунд начинается заново. */
  window.addEventListener('hashchange', () => {
    if (s && location.hash !== `#grx-${s.id}`) s = null;
  });
})();
