/* «Строгий режим» (#norm): норма ответов на день, долг за пропуски, справочники закрыты до выполнения нормы.
   Логика долга — discipline-core.js (window.DW_DISC), здесь экран, замки и плашка в шапке. Состояние — ext.disc. */
(() => {
  'use strict';
  const D = window.DW;
  const C = window.DW_DISC;
  if (!D || !C) return;
  const { esc, plural } = D;

  const EXT_KEY = 'disc';
  const PEEK_MINUTES = 10;
  const CAL_DAYS = 28;
  const QUIT_PHRASE = 'Ich habe heute keine Lust, Deutsch zu lernen.';
  const LOCKED = new Set(['dict', 'translate', 'guide', 'tables', 'achievements']);
  const LOCKED_PREFIXES = ['gd-', 'tbl-'];
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  let quitOpen = false;
  let quitError = '';

  const today = () => D.dayKey();
  const days = () => D.getState().days || {};
  const disc = () => C.normalize(D.getExt(EXT_KEY));
  const status = () => C.status(disc(), days(), today());
  const hash = () => (location.hash || '').replace(/^#/, '');
  const answers = (n) => `${n} ${plural(n, 'ответ', 'ответа', 'ответов')}`;
  const foldPhrase = (s) => String(s || '').toLowerCase().replace(/[^a-zäöüß]+/g, ' ').trim();

  function save(next) { D.setExt(EXT_KEY, next); D.commit(); }

  /** Первый запуск — режим включён сразу; потом подводим итоги прошедших дней.
      Только в памяти, без commit: иначе метка «обновлено» при открытии станет новее облака,
      и старый локальный прогресс перезапишет облачный (app.js, connectRemote). Сохранится с первым ответом. */
  function settle() {
    const raw = D.getExt(EXT_KEY);
    if (!raw) { D.setExt(EXT_KEY, C.enable({}, today(), C.DEFAULT_GOAL)); return; }
    const cur = C.normalize(raw);
    const next = C.settle(cur, days(), today());
    if (next.upto !== cur.upto || next.goal !== cur.goal || next.debt !== cur.debt) D.setExt(EXT_KEY, next);
  }

  const isLocked = (h) => LOCKED.has(h) || LOCKED_PREFIXES.some((p) => h.startsWith(p));
  const passOpen = () => disc().pass > Date.now();
  const blocked = (h) => { const s = status(); return s.on && !s.met && isLocked(h) && !passOpen(); };
  const isHome = (h) => h === '' || h === 'home';

  /* ---------- экран нормы ---------- */
  function examLine() {
    const date = (D.getExt('a2') || {}).date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
    const [y, m, d] = date.split('-').map(Number);
    const left = Math.round((new Date(y, m - 1, d) - new Date(D.startOfDay())) / 86400000);
    if (left < 0) return '';
    return `<p class="norm-exam"><b>${left}</b> ${plural(left, 'день', 'дня', 'дней')} до экзамена A2. Каждый пропущенный день — минус к баллам.</p>`;
  }

  function planItems() {
    const due = D.dueWords().length;
    const next = D.nextUnit();
    const mist = Object.keys(D.getExt('mist') || {}).length;
    return [
      due ? ['#review', `Повторить ${due} ${plural(due, 'слово', 'слова', 'слов')}`, 'Сначала то, что вот-вот забудется'] : null,
      ...(window.DW_PLAN ? window.DW_PLAN.normItems() : []),
      ...(window.DW_NOTE_TRAIN ? window.DW_NOTE_TRAIN.normItems() : []),
      next ? [`#unit-${next.id}`, `Урок: ${next.t}`, `${next.level} · урок ${next.num}`] : null,
      ['#grx', 'Грамматика вперемешку', 'Раунд из 12 заданий'],
      mist ? ['#mistakes', `Мои ошибки · ${mist}`, 'Исправить то, что уже не получалось'] : null,
      (D.getExt('a2') || {}).date ? ['#a2', 'Экзамен A2', 'Одна часть экзамена'] : null,
    ].filter(Boolean);
  }

  function calendar() {
    const d = disc();
    const cells = Array.from({ length: CAL_DAYS }, (_, i) => {
      const k = C.shiftKey(today(), i - CAL_DAYS + 1);
      const mark = k === today() ? (status().met ? 'met' : 'now') : C.dayMark(d, days(), k);
      const title = `${k.split('-').reverse().join('.')}: ${answers(days()[k] || 0)}${d.hist[k] ? ` из ${d.hist[k]}` : ''}`;
      return `<i class="nc nc-${mark}" title="${esc(title)}"></i>`;
    }).join('');
    const missed = Object.keys(d.hist).filter((k) => k > C.shiftKey(today(), -CAL_DAYS) && C.dayMark(d, days(), k) === 'miss').length;
    return `<section class="pane stack" style="gap:10px"><span class="pane-title">Последние 4 недели</span>
      <div class="norm-cal" role="img" aria-label="Календарь нормы за 28 дней">${cells}</div>
      <p class="small muted" style="margin:0"><i class="nc nc-met"></i> норма · <i class="nc nc-part"></i> не добрал · <i class="nc nc-miss"></i> пропуск${missed ? ` — пропусков: ${missed}` : ''}</p></section>`;
  }

  function settings() {
    const d = disc();
    const s = status();
    const chips = C.GOALS.map((g) => `<button class="btn small ${g === d.goal ? 'primary' : 'ghost'}" data-act="disc-goal" data-g="${g}" aria-pressed="${g === d.goal}">${g}</button>`).join('');
    const pend = d.pending ? `<p class="small muted" style="margin:0">С завтрашнего дня норма — ${d.pending.goal}. Понизить сразу нельзя.</p>` : '';
    let quit = '';
    if (s.met) quit = '<button class="btn ghost small" data-act="disc-off">Выключить строгий режим</button>';
    else if (quitOpen) {
      quit = `<form class="stack" data-form="disc-quit" style="gap:8px"><span class="small">Норма не выполнена. Чтобы выключить режим, напишите по-немецки:</span>
        <b lang="de">${esc(QUIT_PHRASE)}</b><input id="discQuit" lang="de" autocomplete="off" spellcheck="false" aria-label="Фраза для выключения">
        ${quitError ? `<span class="small norm-err">${esc(quitError)}</span>` : ''}
        <div class="row"><button class="btn ghost small" type="submit">Выключить</button><button class="btn primary small" type="button" data-act="disc-quit-no">Нет, буду заниматься</button></div></form>`;
    } else quit = '<button class="btn ghost small" data-act="disc-quit">Выключить строгий режим…</button>';
    return `<section class="pane stack" style="gap:10px"><span class="pane-title">Норма на день (ответов)</span>
      <div class="row">${chips}</div>${pend}
      <p class="small muted" style="margin:0">Что не сделано сегодня, переходит на завтра (не больше двух норм). Словарь, переводчик, шпаргалки и таблицы открываются после нормы.</p>
      ${quit}</section>`;
  }

  function renderOff() {
    return `<div class="page-head"><h1>Строгий режим выключен</h1><p class="muted">Без нормы легко «завтра начну». Включите — и приложение будет требовать ответы каждый день.</p></div>
      <section class="pane stack" style="gap:10px"><span class="pane-title">Сколько ответов в день</span>
      <div class="row">${C.GOALS.map((g) => `<button class="btn ${g === C.DEFAULT_GOAL ? 'primary' : 'ghost'} small" data-act="disc-on" data-g="${g}">${g}</button>`).join('')}</div></section>`;
  }

  function renderNorm() {
    const d = disc();
    if (!d.on) return renderOff();
    const s = status();
    const pct = Math.min(100, Math.round((s.done / s.target) * 100));
    const parts = [`норма ${s.goal}`, s.debt ? `долг ${s.debt} за прошлые дни` : '', s.peeks ? `${s.peeks * C.PEEK_COST} за справочники` : ''].filter(Boolean).join(' + ');
    const streak = D.streak();
    const head = s.met
      ? `<h1>Норма выполнена</h1><p class="muted">${answers(s.done)} сегодня. Справочники открыты. Gut gemacht! Можно сделать больше — завтра будет легче.</p>`
      : `<h1>Осталось ${answers(s.left)}</h1><p class="muted">Пока норма не сделана, справочники закрыты, а недобор перейдёт на завтра.</p>`;
    return `<div class="page-head"><p class="eyebrow">Норма дня</p>${head}</div>
      <section class="panel norm-hero ${s.met ? 'is-met' : ''}">
        <div class="norm-num"><b>${s.done}</b><span>/ ${s.target}</span></div>
        <div class="norm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${s.target}" aria-valuenow="${s.done}"><i style="width:${pct}%"></i></div>
        <p class="small muted" style="margin:0">${esc(parts)}${streak ? ` · серия ${streak} ${plural(streak, 'день', 'дня', 'дней')}` : ''}</p>
        ${examLine()}
      </section>
      <div class="sec-head"><h2>${s.met ? 'Если хочется ещё' : 'Что сделать сейчас'}</h2></div>
      <div class="stack" style="gap:10px">${planItems().map(([href, t, sub, act], i) => {
        const cls = i === 0 && !s.met ? 'home-cta' : 'home-due norm-step';
        const body = `<span><small>${esc(sub)}</small>${esc(t)}</span>${ARROW}`;
        return act ? `<button class="${cls}" data-act="${act}">${body}</button>` : `<a class="${cls}" href="${href}">${body}</a>`;
      }).join('')}</div>
      ${s.met ? '<div class="row" style="margin-top:12px"><a class="btn ghost" href="#home">На главную</a></div>' : ''}
      <div class="sec-head"><h2>Дисциплина</h2></div>
      <div class="stack" style="gap:12px">${calendar()}${settings()}</div>`;
  }

  /* ---------- замок на справочниках ---------- */
  function renderLock() {
    const s = status();
    return `<section class="panel hero stack norm-lock" style="gap:12px">
      <p class="eyebrow">Строгий режим</p>
      <h1>Сначала норма</h1>
      <p class="muted" style="margin:0">Справочники откроются, когда наберёте ${answers(s.target)} за сегодня. Осталось ${answers(s.left)}.</p>
      <div class="row"><a class="btn primary" href="#norm">Делать норму ${ARROW}</a>
      <button class="btn ghost" data-act="disc-peek">Открыть на ${PEEK_MINUTES} минут (+${C.PEEK_COST} к норме)</button></div></section>`;
  }

  /* ---------- плашка в шапке ---------- */
  function pill() {
    const top = document.querySelector('.top');
    if (!top) return;
    let el = document.getElementById('normPill');
    const s = status();
    if (!s.on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('a'); el.id = 'normPill'; el.href = '#norm'; top.insertBefore(el, document.getElementById('sync')); }
    el.className = `norm-pill${s.met ? ' is-met' : ''}`;
    el.textContent = s.met ? `✓ норма ${s.done}` : `норма ${s.done}/${s.target}`;
    el.setAttribute('aria-label', s.met ? 'Норма дня выполнена' : `Норма дня: ${s.done} из ${s.target}`);
  }

  function toast(text) {
    let el = document.getElementById('normToast');
    if (!el) { el = document.createElement('div'); el.id = 'normToast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = text;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 4500);
  }

  /** Поздравляем один раз в день, когда норма набрана. */
  function celebrate() {
    const d = disc();
    const s = status();
    if (!s.on || !s.met || s.done === 0 || d.done === today()) return;
    save({ ...d, done: today() });
    toast(`<span class="ach-ico">✓</span><span><b>Норма дня выполнена</b><br>${answers(s.done)}. Справочники открыты.</span>`);
  }

  function afterRender() {
    settle();
    const h = hash();
    if (isHome(h) && !status().met) { location.replace('#norm'); return; }
    if (blocked(h)) {
      const app = document.getElementById('app');
      if (app) app.innerHTML = renderLock();
      document.body.classList.remove('is-home');
    }
    pill();
    celebrate();
  }

  /* При открытии приложения с невыполненной нормой — сразу экран нормы, без лишней отрисовки главной. */
  if (isHome(hash())) {
    const s = C.status(C.normalize(D.getExt(EXT_KEY) || C.enable({}, today(), C.DEFAULT_GOAL)), days(), today());
    if (!s.met) history.replaceState(null, '', '#norm');
  }

  function quit(ev) {
    if (!ev.target.matches('[data-form="disc-quit"]')) return;
    ev.preventDefault();
    const input = document.getElementById('discQuit');
    if (foldPhrase(input && input.value) !== foldPhrase(QUIT_PHRASE)) { quitError = 'Фраза написана не так. Проверьте каждое слово.'; D.render(); return; }
    quitOpen = false; quitError = '';
    save(C.disable(disc()));
    D.render();
  }

  D.register({
    views: { norm: renderNorm },
    nav: { norm: 'practice' },
    actions: {
      'disc-goal': (el) => { save(C.setGoal(disc(), Number(el.dataset.g), today())); D.render(); },
      'disc-on': (el) => { save(C.enable(disc(), today(), Number(el.dataset.g))); D.render(); },
      'disc-off': () => { if (status().met) { save(C.disable(disc())); D.render(); } },
      'disc-quit': () => { quitOpen = true; quitError = ''; D.render(); const i = document.getElementById('discQuit'); if (i) i.focus(); },
      'disc-quit-no': () => { quitOpen = false; quitError = ''; D.render(); },
      'disc-peek': () => { save(C.peek(disc(), today(), Date.now() + PEEK_MINUTES * 60000)); D.render(); },
    },
    hooks: { afterRender, submit: quit },
  });
})();
