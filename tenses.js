/* «Времена»: ученик переписывает предложение из Präsens в Präteritum, Perfekt, Plusquamperfekt или Futur I.
   Схема рамки показывает, где стоят части глагола; ошибки разбираются без ИИ — вспомогательный глагол,
   haben или sein, причастие, место глагола. Данные — tenses-data.js. */
(() => {
  'use strict';
  const D = window.DW;
  const DATA = window.DE_TENSES;
  if (!D || !DATA || !Array.isArray(DATA.items) || !DATA.items.length) return;
  const { esc, shuffle } = D;
  const TENSES = DATA.list;
  const ITEMS = DATA.items;
  const TBY = Object.fromEntries(TENSES.map((t) => [t.id, t]));
  const NAME = { praes: 'Präsens', ...Object.fromEntries(TENSES.map((t) => [t.id, t.de])) };
  const EXT_KEY = 'tn';
  const ROUND_SIZE = 8;
  const CHAIN_SENTENCES = 3;
  const MIX = 'mix';
  const CHAIN = 'chain';
  const UMLAUTS = ['ä', 'ö', 'ü', 'ß'];
  const TYPO_MAX_DIST = 2;

  /* ---------- формы ---------- */
  const PERSON = { ich: 0, du: 1, er: 2, es: 2, man: 2, wir: 3, ihr: 4, Sie: 5 };
  const PERSON_LABEL = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'];
  const AUX = {
    haben: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'],
    sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'],
    hatte: ['hatte', 'hattest', 'hatte', 'hatten', 'hattet', 'hatten'],
    war: ['war', 'warst', 'war', 'waren', 'wart', 'waren'],
    werden: ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'],
  };
  const AUX_FAMILY = { perf: { h: 'haben', s: 'sein' }, plusq: { h: 'hatte', s: 'war' } };
  const V_LABEL = { perf: 'haben / sein', plusq: 'hatte / war', fut: 'werden' };
  const E_LABEL = { perf: 'Partizip II', plusq: 'Partizip II', fut: 'Infinitiv' };

  const person = (item) => (item.p !== undefined ? item.p : (PERSON[item.s] !== undefined ? PERSON[item.s] : 2));
  const split = (form) => form.split('|');
  const isCompound = (tid) => Boolean(V_LABEL[tid]);

  /** Части предложения в нужном времени: [{ t, r: s|v|o|e, fam? }]. */
  function parts(item, tid) {
    const head = [{ t: item.s, r: 's' }];
    const mid = { t: item.mid, r: 'o' };
    if (!isCompound(tid)) {
      const [v, prefix] = split(tid === 'praet' ? item.pt : item.pr);
      return [...head, { t: v, r: 'v' }, mid, ...(prefix ? [{ t: prefix, r: 'e' }] : [])];
    }
    const fam = tid === 'fut' ? 'werden' : AUX_FAMILY[tid][item.aux];
    return [...head, { t: AUX[fam][person(item)], r: 'v', fam }, mid, { t: tid === 'fut' ? item.inf : item.pp, r: 'e' }];
  }

  const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const sentence = (item, tid) => `${capital(parts(item, tid).map((p) => p.t).join(' '))}.`;
  const boxLabel = (part, tid, i) => {
    if (part.r === 's') return `${i + 1} · Кто`;
    if (part.r === 'v') return `${i + 1} · ${V_LABEL[tid] || 'Глагол'}`;
    if (part.r === 'e') return `Конец · ${E_LABEL[tid] || 'приставка'}`;
    return 'Остальное';
  };

  /* ---------- сравнение текста (как в «Строим предложение») ---------- */
  const words = (text) => text.toLowerCase().replace(/[.,!?;:«»"„“]/g, ' ').split(/\s+/).filter(Boolean);
  const fold = (w) => w.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
  const foldE = (w) => w.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const same = (a, b) => a !== undefined && b !== undefined && (a === b || foldE(a) === foldE(b));
  const has = (typed, w) => typed.some((t) => same(w.toLowerCase(), t));
  const at = (typed, w) => typed.findIndex((t) => same(w.toLowerCase(), t));
  const tokens = (ps) => ps.flatMap((p) => words(p.t));

  function distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const tmp = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return row[b.length];
  }

  /* ---------- разбор ошибок: каждая проверка возвращает текст или null ---------- */
  const formula = (tid) => `${NAME[tid]}: ${TBY[tid].f}.`;

  function umlautSlip(task, ps, typed) {
    const want = tokens(ps);
    const slip = typed.find((t) => !want.some((w) => same(w, t)) && want.some((w) => fold(w) === fold(t)));
    return slip ? `Почти: проверьте умлаут или ß в «${slip}».` : null;
  }

  /** Глагол остался в Präsens или поставлен в другое простое время. */
  function otherSimpleTense(task, ps, typed) {
    const { item, tid } = task;
    const fin = ps[1].t;
    const end = isCompound(tid) ? ps[ps.length - 1].t : null;
    const found = [['praes', item.pr], ['praet', item.pt]]
      .filter(([id]) => id !== tid)
      .map(([id, form]) => [id, split(form)[0]])
      .find(([, v]) => !same(v, fin) && has(typed, v) && !has(typed, fin) && !(end && has(typed, end)));
    return found ? `«${found[1]}» — это ${NAME[found[0]]}. ${formula(tid)}` : null;
  }

  function auxForms(fam) {
    return AUX[fam].map((f, i) => `${PERSON_LABEL[i].split('/')[0]} ${f}`).join(', ');
  }

  function wrongFamily(task, fam, other) {
    const { item, tid } = task;
    if (tid === 'fut') return `Futur I строится с werden: ${auxForms('werden')}.`;
    if (other === 'werden') return `werden — это Futur. ${formula(tid)}`;
    const sibling = AUX_FAMILY[tid].h === other || AUX_FAMILY[tid].s === other;
    if (sibling && item.aux === 's') return `«${item.inf}» образует ${NAME[tid]} с sein: движение, перемена состояния, а также sein и bleiben.`;
    if (sibling) return `«${item.inf}» образует ${NAME[tid]} с haben. sein — только у глаголов движения и перемены состояния (gehen, fahren, aufstehen) и у sein, bleiben.`;
    if (tid === 'perf') return `${other === 'war' ? 'war' : 'hatte'} + причастие — это Plusquamperfekt. В Perfekt haben или sein стоят в Präsens: habe, bin…`;
    return `Так получился Perfekt. В Plusquamperfekt haben или sein нужны в Präteritum: ${fam === 'war' ? 'war, warst, waren…' : 'hatte, hattest, hatten…'}`;
  }

  function auxCheck(task, ps, typed) {
    if (!isCompound(task.tid)) return null;
    const { fam, t: fin } = ps[1];
    if (has(typed, fin)) return null;
    const own = AUX[fam].find((f) => has(typed, f));
    const label = PERSON_LABEL[person(task.item)];
    const who = label === task.item.s ? `«${label}»` : `«${task.item.s}» (${label})`;
    if (own) return `«${own}» не подходит к ${who}. Формы: ${auxForms(fam)}.`;
    const other = Object.keys(AUX).find((k) => k !== fam && AUX[k].some((f) => has(typed, f)));
    if (other) return wrongFamily(task, fam, other);
    return `Не хватает вспомогательного глагола на 2-м месте. ${formula(task.tid)}`;
  }

  function simpleVerbCheck(task, ps, typed) {
    if (isCompound(task.tid)) return null;
    const { item } = task;
    const fin = ps[1].t;
    if (has(typed, fin)) return null;
    if (has(typed, item.pp)) return `Это Perfekt. Präteritum — одно слово на 2-м месте, без haben/sein и причастия.`;
    const t = typed[words(item.s).length] || '';
    const weakStyle = /te(st|n|t)?$/.test(t) && !/te(st|n|t)?$/.test(fin);
    if (weakStyle) return `«${item.inf}» — сильный глагол: в Präteritum меняется корень, а -te не добавляется.`;
    if (typed.some((w) => w !== foldE(fin) && foldE(w).includes(foldE(fin)))) return 'Приставка отделяется: глагол — на 2-м месте, приставка — в самом конце.';
    if (t && distance(foldE(t), foldE(fin)) <= TYPO_MAX_DIST) return `Почти: проверьте форму «${t}».`;
    return `Нужна форма Präteritum глагола «${item.inf}». Слабые глаголы: + -te (kaufte), сильные меняют корень (ging, aß).`;
  }

  function participleTip(item, t) {
    const pp = item.pp;
    if (!pp.startsWith('ge') && t.startsWith('ge')) {
      return pp.includes('ge')
        ? 'У глаголов с отделяемой приставкой ge- стоит после неё: ab-ge-holt, ein-ge-kauft.'
        : 'У глаголов на -ieren и с приставками be-, ver-, er-, ent- причастие без ge-: studiert, besucht, verstanden.';
    }
    if (pp.startsWith('ge') && !t.startsWith('ge')) return 'Не хватает ge-: причастие обычно ge…t или ge…en.';
    if (pp.endsWith('en') && t.endsWith('t')) return `«${item.inf}» — сильный глагол: причастие на -en, часто с другим корнем.`;
    if (pp.endsWith('t') && t.endsWith('en')) return `У «${item.inf}» причастие на -t.`;
    if (distance(foldE(t), foldE(pp)) <= TYPO_MAX_DIST) return `Почти: проверьте написание причастия «${t}».`;
    return `В конце нужно причастие (Partizip II) глагола «${item.inf}».`;
  }

  /** Вторая часть глагола: причастие, инфинитив или отделяемая приставка — в самом конце. */
  function endCheck(task, ps, typed) {
    const last = ps[ps.length - 1];
    if (last.r !== 'e') return null;
    const { item, tid } = task;
    const pos = at(typed, last.t);
    if (pos >= 0) return pos === typed.length - 1 ? null : `«${last.t}» стоит в самом конце предложения.`;
    const known = tokens(ps.slice(0, -1));
    const t = typed[typed.length - 1] || '';
    const extra = !known.some((w) => same(w, t));
    if (tid === 'fut') {
      return extra && t !== item.inf ? 'После werden в конце нужен инфинитив — глагол в начальной форме, как в словаре.' : 'В конце не хватает инфинитива.';
    }
    if (isCompound(tid)) return extra ? participleTip(item, t) : `В конце не хватает причастия (Partizip II) глагола «${item.inf}».`;
    return `Приставка «${last.t}» отделяется и уходит в самый конец.`;
  }

  function positionCheck(task, ps, typed) {
    const want = words(task.item.s).length;
    const pos = at(typed, ps[1].t);
    return pos >= 0 && pos !== want ? `Спрягаемый глагол «${ps[1].t}» — на 2-м месте, сразу после «${task.item.s}».` : null;
  }

  function orderCheck(task, ps, typed) {
    const a = tokens(ps).map(foldE).sort();
    const b = typed.map(foldE).sort();
    return a.length === b.length && a.every((w, i) => w === b[i]) ? `Все слова верные, но порядок другой. ${formula(task.tid)}` : null;
  }

  function wordsCheck(task, ps, typed) {
    const shown = ps.flatMap((p) => p.t.split(/\s+/));
    const missing = shown.find((w) => !has(typed, w));
    const extra = typed.find((t) => !shown.some((w) => same(w.toLowerCase(), t)));
    if (missing && extra && distance(foldE(extra), foldE(missing.toLowerCase())) <= TYPO_MAX_DIST) return `Почти: проверьте написание «${extra}».`;
    if (missing) return `Не хватает «${missing}».`;
    return extra ? `Лишнее слово «${extra}».` : null;
  }

  const CHECKS = [umlautSlip, otherSimpleTense, auxCheck, simpleVerbCheck, endCheck, positionCheck, orderCheck, wordsCheck];

  function diagnose(task, typed) {
    const ps = parts(task.item, task.tid);
    for (const step of CHECKS) {
      const msg = step(task, ps, typed);
      if (msg) return msg;
    }
    return `Сравните с формулой. ${formula(task.tid)}`;
  }

  /* ---------- сохранённые результаты ---------- */
  const saved = () => D.getExt(EXT_KEY) || {};
  function saveBest(id, ok) {
    const best = { ...(saved().best || {}) };
    best[id] = Math.max(best[id] || 0, ok);
    D.setExt(EXT_KEY, { ...saved(), best });
    D.commit();
  }

  /* ---------- состояние раунда ---------- */
  let s = null;
  const randomTense = () => TENSES[Math.floor(Math.random() * TENSES.length)].id;

  function roundTasks(id) {
    if (id === CHAIN) return shuffle(ITEMS).slice(0, CHAIN_SENTENCES).flatMap((item) => TENSES.map((t) => ({ item, tid: t.id })));
    if (id === MIX) return shuffle(ITEMS).slice(0, ROUND_SIZE).map((item) => ({ item, tid: randomTense() }));
    return TBY[id] ? shuffle(ITEMS).slice(0, ROUND_SIZE).map((item) => ({ item, tid: id })) : [];
  }

  const freshTask = () => ({ draft: '', errs: 0, fb: null, shown: 0, solved: false, plain: false, gaveUp: false });

  function start(id) {
    const tasks = roundTasks(id);
    s = tasks.length ? { id, tasks, i: 0, ok: 0, done: false, ...freshTask() } : null;
  }

  const task = () => s.tasks[s.i];
  const readDraft = () => { const el = document.getElementById('tnInput'); return el ? el.value : s.draft; };
  /** Порядок подсказок: сначала спрягаемый глагол, потом конец — подлежащее и остальное видны в исходном предложении. */
  const hintOrder = (ps) => ps.map((p, i) => [p.r, i]).filter(([r]) => r === 'v' || r === 'e').map(([, i]) => i);

  function solve(extra) {
    const clean = s.errs === 0;
    D.countResult(clean);
    D.commit();
    s = { ...s, ...extra, solved: true, fb: null, ok: s.ok + (clean ? 1 : 0) };
  }

  function check() {
    if (!s || s.done || s.solved) return;
    const text = readDraft().trim();
    if (!text) return;
    const { item, tid } = task();
    const want = tokens(parts(item, tid));
    const typed = words(text);
    if (typed.length === want.length && want.every((w, i) => same(w, typed[i]))) {
      solve({ draft: text, plain: want.some((w, i) => w !== typed[i]) });
    } else {
      s = { ...s, draft: text, errs: s.errs + 1, fb: diagnose(task(), typed) };
    }
    D.render();
  }

  function hint() {
    if (!s || s.solved) return;
    const order = hintOrder(parts(task().item, task().tid));
    if (s.shown >= order.length) return;
    s = { ...s, draft: readDraft(), errs: s.errs + 1, shown: s.shown + 1 };
    D.render();
  }

  function giveUp() {
    if (!s || s.solved) return;
    s = { ...s, errs: s.errs + 1 };
    solve({ gaveUp: true });
    D.render();
  }

  function next() {
    if (!s || !s.solved) return;
    const i = s.i + 1;
    if (i < s.tasks.length) {
      s = { ...s, i, ...freshTask() };
    } else {
      saveBest(s.id, s.ok);
      s = { ...s, done: true };
    }
    D.render();
    window.scrollTo(0, 0);
  }

  /* ---------- отрисовка ---------- */
  function frame() {
    const { item, tid } = task();
    const ps = parts(item, tid);
    const open = hintOrder(ps).slice(0, s.shown);
    return `<div class="sb-scheme" aria-label="Схема предложения">${ps.map((p, i) => {
      const filled = s.solved || open.includes(i);
      const text = i === 0 ? capital(p.t) : p.t;
      return `<div class="sb-box r-${p.r}${filled ? ' on' : ''}"><small>${esc(boxLabel(p, tid, i))}</small><span lang="de">${filled ? esc(text) : '&nbsp;'}</span></div>`;
    }).join('')}</div>`;
  }

  function form() {
    const left = hintOrder(parts(task().item, task().tid)).length - s.shown;
    const fb = s.fb ? `<div class="fb bad" role="status"><span class="verdict">Не совсем</span><span class="small">${esc(s.fb)}</span></div>` : '';
    return `<form class="stack" style="gap:10px" data-form="tn">
        <div class="type-row"><input id="tnInput" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" lang="de"
          aria-label="Предложение в нужном времени" placeholder="Пишите по-немецки…" value="${esc(s.draft)}"></div>
        <div class="umlauts">${UMLAUTS.map((c) => `<button type="button" data-act="tn-ins" data-c="${c}">${c}</button>`).join('')}</div>
        ${fb}
        <div class="s-actions"><div class="row" style="gap:6px">${left > 0 ? '<button type="button" class="btn ghost small" data-act="tn-hint">Подсказка</button>' : ''}
          <button type="button" class="btn ghost small" data-act="tn-giveup">Показать ответ</button></div>
          <button class="btn primary" type="submit">Проверить</button></div>
      </form>`;
  }

  function rulesBlock(tid) {
    const list = (TBY[tid].rules || []).map((id) => D.RULE[id]).filter(Boolean);
    if (!list.length) return '';
    const body = (r) => r.b.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, '</table></div>');
    return `<div class="stack sb-rules" style="gap:8px"><span class="eyebrow">Правило по теме</span>${list.map((r) => `<details class="sb-rule-inline">
        <summary><span><span class="eyebrow">${esc(r.level)}</span><br><b>${esc(r.t)}</b></span><span class="pill">Читать</span></summary>
        <div class="rule-body">${body(r)}</div>
        <a class="btn small" href="#rule-${r.id}">Открыть правило с тестом →</a></details>`).join('')}</div>`;
  }

  function summary() {
    const { item, tid } = task();
    const text = sentence(item, tid);
    const last = s.i + 1 >= s.tasks.length;
    const verdict = s.gaveUp ? 'Вот как правильно' : s.errs ? `Получилось, неудачных попыток: ${s.errs}` : 'Отлично, с первого раза!';
    const plain = s.plain ? '<span class="small">Засчитано. Лучше писать умлауты: ä, ö, ü, ß — кнопки есть под полем ввода.</span>' : '';
    return `<div class="fb ${s.errs ? 'bad' : 'ok'}" role="status">
        <span class="verdict">${verdict}</span>
        <span class="answer"><span lang="de">${esc(text)}</span> ${D.speakBtn(text)}</span>${plain}</div>
      <section class="stack" style="gap:10px"><span class="eyebrow">Что здесь важно</span>
        <ul class="sb-notes"><li>${esc(item.note)}</li></ul>${rulesBlock(tid)}</section>
      <div class="s-actions"><span></span><button class="btn primary" data-act="tn-next" id="tnNext">${last ? 'Итог' : 'Дальше'} ↵</button></div>`;
  }

  function ruText(item, tid) {
    const ru = item.ru[TBY[tid].ru];
    return tid === 'plusq' ? `${ru} (ещё раньше другого события)` : ru;
  }

  function renderTask() {
    const { item, tid } = task();
    const base = sentence(item, 'praes');
    const t = TBY[tid];
    return `<div class="session">
      <div class="s-top"><a class="icon-btn" href="#tenses" aria-label="Выйти">✕</a>
        <div class="track"><i style="width:${Math.round((s.i / s.tasks.length) * 100)}%"></i></div>
        <span class="s-count">${s.i + 1} / ${s.tasks.length}</span></div>
      <div class="card">
        <div class="prompt"><span class="muted small">Перепишите в <b lang="de">${esc(t.de)}</b> · ${esc(t.t.toLowerCase())}</span>
          <span class="ru-big" lang="de">${esc(base)}</span><span class="muted small">${esc(ruText(item, tid))}</span></div>
        ${frame()}
        <details class="sb-rule"><summary>Как строится ${esc(t.de)}</summary><p>${t.how}</p></details>
        ${s.solved ? summary() : form()}
      </div></div>`;
  }

  function renderDone() {
    const total = s.tasks.length;
    const idx = TENSES.findIndex((t) => t.id === s.id);
    const nextT = idx >= 0 ? TENSES[idx + 1] : null;
    return `<section class="panel hero stack"><p class="eyebrow">Раунд завершён</p>
        <h1 class="done-title">${s.ok === total ? 'Все с первого раза!' : 'Готово!'}</h1>
        <div class="row" style="align-items:baseline"><span class="num done-score">${s.ok}</span><span class="muted">из ${total} предложений с первого раза</span></div>
        <div class="row"><button class="btn primary" data-act="tn-again">Ещё раз</button>
          ${nextT ? `<a class="btn" href="#tn-${nextT.id}">Дальше: ${esc(nextT.de)}</a>` : ''}<a class="btn ghost" href="#tenses">Все времена</a></div></section>`;
  }

  const roundTitle = (id) => (TBY[id] ? [`${TBY[id].lvl} · ${TBY[id].t}`, TBY[id].de] : id === CHAIN ? ['Одно предложение — все времена', 'Цепочка'] : ['Все времена', 'Вперемешку']);

  function renderRound(id) {
    if (!TBY[id] && id !== MIX && id !== CHAIN) return renderList();
    if (!s || s.id !== id) start(id);
    if (!s) return renderList();
    if (s.done) return renderDone();
    const [eyebrow, title] = roundTitle(id);
    return `<div class="page-head"><p class="eyebrow">${esc(eyebrow)}</p><h1 lang="de">${esc(title)}</h1></div>${renderTask()}`;
  }

  function card(id, title, sub, color, total) {
    const best = (saved().best || {})[id];
    const status = best === undefined ? `${total} предложений` : `с первого раза: ${best} из ${total}`;
    return `<a class="pane pack" href="#tn-${id}"><span class="hub-dot" style="background:var(--${color})"></span>
      <span class="pane-big">${esc(title)}</span><span class="count">${esc(sub)} · ${status}</span></a>`;
  }

  /** Шпаргалка: одно предложение во всех временах. */
  function cheatSheet() {
    const item = ITEMS[0];
    const rows = [['praes', 'Präsens'], ...TENSES.map((t) => [t.id, t.de])];
    return `<section class="panel stack" style="gap:10px"><h3>Одно предложение — пять времён</h3>
      <div class="tbl"><table>${rows.map(([id, name]) => `<tr><td>${esc(name)}</td><td lang="de">${esc(sentence(item, id))}</td></tr>`).join('')}</table></div>
      <p class="small muted">Во всех временах спрягаемый глагол — на 2-м месте. В Perfekt, Plusquamperfekt и Futur вторая часть глагола уходит в конец — получается «рамка».</p></section>`;
  }

  function renderList() {
    return `<a class="back" href="#practice">← Практика</a>
      <div class="page-head"><h1>Времена</h1><p class="muted">Вы видите предложение в Präsens и пишете его в другом времени. Схема показывает, где стоят части глагола. Если что-то не так, подсказка объяснит, что именно: вспомогательный глагол, haben или sein, причастие или порядок слов. Большие буквы и точка в конце не важны.</p></div>
      ${cheatSheet()}
      <div class="sec-head"><h2>По одному времени</h2></div>
      <section class="packs">${TENSES.map((t) => card(t.id, t.de, `${t.lvl} · ${t.t}`, 'die', ROUND_SIZE)).join('')}</section>
      <div class="sec-head"><h2>Все времена</h2></div>
      <section class="packs">${card(CHAIN, 'Цепочка', `${CHAIN_SENTENCES} предложения во всех временах`, 'der', CHAIN_SENTENCES * TENSES.length)}
        ${card(MIX, 'Вперемешку', 'случайное время у каждого предложения', 'gold', ROUND_SIZE)}</section>`;
  }

  function insertChar(c) {
    const input = document.getElementById('tnInput');
    if (!input) return;
    const a = input.selectionStart != null ? input.selectionStart : input.value.length;
    const b = input.selectionEnd != null ? input.selectionEnd : input.value.length;
    input.value = input.value.slice(0, a) + c + input.value.slice(b);
    input.focus();
    input.setSelectionRange(a + 1, a + 1);
    if (s) s = { ...s, draft: input.value };
  }

  D.register({
    views: { tenses: renderList, tn: (id) => renderRound(id || '') },
    prefixes: [['tn-', 'tn']],
    nav: { tenses: 'practice', tn: 'practice' },
    actions: {
      'tn-ins': (el) => insertChar(el.dataset.c),
      'tn-hint': () => hint(),
      'tn-giveup': () => giveUp(),
      'tn-next': () => next(),
      'tn-again': () => { start(s.id); D.render(); window.scrollTo(0, 0); },
    },
    hooks: {
      input: (ev) => { if (ev.target.id === 'tnInput' && s && !s.solved) s = { ...s, draft: ev.target.value }; },
      submit: (ev) => { if (ev.target.matches('[data-form="tn"]')) { ev.preventDefault(); check(); } },
      keydown: (ev) => {
        if (ev.key !== 'Enter' || ev.target.closest('button, input, textarea')) return;
        const btn = document.getElementById('tnNext');
        if (btn) { ev.preventDefault(); btn.click(); }
      },
      afterRender: () => {
        if (!location.hash.startsWith('#tn-') || !s || s.solved || s.done) return;
        const input = document.getElementById('tnInput');
        if (input && (s.draft || s.i > 0 || s.errs)) { input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length); }
      },
    },
  });

  /* Новый заход в раунд начинается заново; переход к правилу раунд не сбрасывает. */
  window.addEventListener('hashchange', () => {
    if (s && !location.hash.startsWith('#rule-') && location.hash !== `#tn-${s.id}`) s = null;
  });

  /* Для проверок в консоли и тестов. */
  window.DW_TENSES_TEST = { parts, sentence, diagnose, words };
})();
