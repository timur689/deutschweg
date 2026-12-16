/* «Тетрадь»: #notebook — свои записи по дням, #nb-verbs — список полезных глаголов, откуда их можно выписать.
   Данные — notebook-data.js, логика — notebook-core.js (window.DW_NB). Записи хранятся в ext.nb. */
(() => {
  'use strict';
  const D = window.DW;
  const N = window.DW_NB;
  if (!D || !N) return;
  const { esc, plural } = D;

  const EXT_KEY = 'nb';
  const UNDO_MS = 7000;
  const SEARCH_FROM = 8; // поиск по своей тетради нужен, когда записей уже много
  const GROUPS = N.parseGroups(window.DE_NOTEBOOK);
  const VERBS = GROUPS.flatMap((g) => g.verbs);
  const VERB_BY = Object.fromEntries(VERBS.map((v) => [v.de, v]));
  const FILTERS = [['all', 'Все'], ['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['sein', 'с sein'], ['sep', 'с приставкой'], ['mit', 'с предлогом или падежом']];
  const COVERS = [['', 'Всё открыто'], ['ru', 'Закрыть перевод'], ['forms', 'Закрыть формы']];
  const HEADS = ['Infinitiv', 'er / sie / es', 'Präteritum', 'Perfekt'];
  const NOUN = /^(der|die|das) ([A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]*)$/;
  const UMLAUTS = ['ä', 'ö', 'ü', 'ß'];
  const BLANK = Object.fromEntries(N.FIELDS.map((f) => [f, '']));

  /* Поля формы: [поле, подпись, пример в поле, немецкий ли текст]. */
  const VERB_FIELDS = [
    ['de', 'Глагол', 'anrufen', true], ['ru', 'Перевод', 'звонить', false],
    ['er', 'er / sie / es', 'ruft an', true], ['prat', 'Präteritum', 'rief an', true], ['perf', 'Perfekt', 'hat angerufen', true],
    ['mit', 'Предлог и падеж', 'auf + Akk', true],
    ['ex', 'Пример', 'Ich rufe dich morgen an.', true], ['exRu', 'Перевод примера', 'Я позвоню тебе завтра.', false],
  ];
  const NOTE_FIELDS = [['de', 'Фраза или слово', 'Das kommt darauf an.', true], ['ru', 'Перевод', 'Смотря по обстоятельствам.', false]];

  let list = { query: '', filter: 'all' };
  let mine = { query: '', cover: '', peeked: new Set() };
  let form = null; // { id, k, msg, ...поля } — открытая форма; id пустой у новой записи
  let lastField = 'nbF-de';
  let undoTimer = null;

  const notebook = () => N.normalize(D.getExt(EXT_KEY));
  const save = (nb) => { D.setExt(EXT_KEY, nb); D.commit(); };

  /** Перерисовка без прыжка страницы; фокус остаётся на той же кнопке или поле. */
  function rerender() {
    const y = window.scrollY;
    const el = document.activeElement;
    const act = el && el.dataset ? el.dataset.act : '';
    const sel = act ? `[data-act="${act}"]${el.dataset.id ? `[data-id="${CSS.escape(el.dataset.id)}"]` : ''}` : el && el.id ? `#${CSS.escape(el.id)}` : '';
    D.render();
    const again = sel ? document.querySelector(sel) : null;
    if (again) again.focus({ preventScroll: true });
    window.scrollTo(0, y);
  }

  /* ---------- значки ---------- */
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLUS = svg('M12 5v14M5 12h14');
  const CHECK = svg('M5 12.5l4.5 4.5L19 7.5');
  const PEN = svg('M4 20l4.2-1L19 8.2a2.1 2.1 0 0 0-3-3L5.2 16z');

  /* ---------- общие куски записи ---------- */
  const caseBadges = (text) => esc(text).replace(/(\+\s*)?\b(Akk|Dat|Gen)\b\.?/g, (_, plus, c) => `<span class="cs cs-${c[0].toLowerCase()}">${c}</span>`);
  const perfHtml = (perf) => esc(perf).replace(/^ist\b/, '<b class="nb-ist">ist</b>');

  function cell(it, field, html, coverable) {
    if (!html) return '';
    const covered = coverable && mine.cover === (field === 'ru' ? 'ru' : 'forms') && !mine.peeked.has(`${it.id}:${field}`);
    if (!covered) return html;
    return `<button class="nb-cover" data-act="nb-peek" data-id="${esc(it.id)}:${field}" aria-label="Показать"><span aria-hidden="true">${html}</span></button>`;
  }
  /** Строка глагола: четыре формы, перевод, управление, пример. mineRow — запись из своей тетради. */
  function verbBody(v, mineRow) {
    const show = (field, html) => cell(v, field, html, mineRow);
    const forms = ['er', 'prat', 'perf'].map((f) => [f, f === 'perf' ? perfHtml(v.perf) : esc(v[f])]);
    const example = v.ex ? `<p class="nb-ex"><span lang="de">${esc(v.ex)}</span>${v.exRu ? ` <span class="nb-ex-ru">${show('ru', esc(v.exRu))}</span>` : ''}</p>` : '';
    return `<div class="nb-forms${forms.some(([, html]) => html) ? '' : ' is-bare'}" lang="de"><span class="nb-inf">${esc(v.de)}</span>
        ${forms.map(([f, html]) => `<span class="nb-f">${show(f, html)}</span>`).join('')}</div>
      <p class="nb-ru">${v.ru ? show('ru', esc(v.ru)) : ''}${v.mit ? `<span class="nb-mit" lang="de">${caseBadges(v.mit)}</span>` : ''}</p>${example}`;
  }
  const headRow = () => `<div class="nb-heads" aria-hidden="true">${HEADS.map((h) => `<span>${h}</span>`).join('')}</div>`;

  /* ---------- список глаголов ---------- */
  function catalogRow(v, nb) {
    const on = !!N.findVerb(nb, v.de);
    const label = on ? `Убрать ${v.de} из тетради` : `Выписать ${v.de} в тетрадь`;
    return `<li class="nb-row${on ? ' is-on' : ''}"><button class="nb-mark" data-act="nb-toggle" data-id="${esc(v.de)}" aria-pressed="${on}" aria-label="${esc(label)}" title="${on ? 'Уже в тетради' : 'Выписать в тетрадь'}">${on ? CHECK : PLUS}</button>
      <div class="nb-body">${verbBody(v, false)}</div>${D.speakBtn(v.de)}</li>`;
  }
  function catalogPages() {
    const nb = notebook();
    const found = N.findVerbs(GROUPS, list);
    if (!found.length) {
      return `<section class="panel empty"><p>Такого глагола здесь нет. Его можно записать самому.</p><button class="btn primary" data-act="nb-own">Записать${list.query.trim() ? ` «${esc(list.query.trim())}»` : ''}</button></section>`;
    }
    return found.map((g) => `<section class="panel nb-page"><header class="nb-head"><h2>${esc(g.t)}</h2><span class="small muted">${g.verbs.length} ${plural(g.verbs.length, 'глагол', 'глагола', 'глаголов')}</span></header>
      ${headRow()}<ul class="nb-list">${g.verbs.map((v) => catalogRow(v, nb)).join('')}</ul></section>`).join('');
  }
  const filterChips = () => FILTERS.map(([id, t]) => `<button class="chip-t" data-act="nb-filter" data-id="${id}" aria-pressed="${list.filter === id}">${t}</button>`).join('');

  function renderCatalog() {
    return `${D.subnav('notebook', 'nb-verbs')}
      <div class="page-head"><h1>Полезные глаголы</h1><p class="muted">Нажмите <b>+</b> на полях — глагол со всеми формами и примером появится в вашей тетради.</p></div>
      <div class="toolbar"><input id="nbFind" type="search" placeholder="Найти: warten, ging, ждать…" aria-label="Поиск глагола" autocomplete="off" spellcheck="false" value="${esc(list.query)}"></div>
      <div class="seg2" role="group" aria-label="Какие глаголы показать">${filterChips()}</div>
      <div id="nbPages" class="stack">${catalogPages()}</div>`;
  }

  /* ---------- форма записи ---------- */
  function suggestions() {
    if (!form || form.k !== 'verb') return '';
    const course = D.WORDS.filter((w) => w.pos === 'verb').map(N.fromCourseWord);
    const found = N.suggest([...VERBS, ...course], form.de).filter((v) => !(form.er && v.de === form.de)); // уже подставлен
    if (!found.length) return '';
    return `<span class="small muted">Подставить формы:</span>${found.map((v) => `<button type="button" class="chip-t nb-sug" data-act="nb-fill" data-id="${esc(v.de)}"><span lang="de">${esc(v.de)}</span> <span class="nb-sug-ru">${esc(v.ru)}</span></button>`).join('')}`;
  }
  const field = ([name, label, sample, de]) => `<label class="nb-field nb-field-${name}"><span${de && name !== 'de' && name !== 'mit' && name !== 'ex' ? ' lang="de"' : ''}>${label}</span>
    <input id="nbF-${name}" data-nb-field="${name}" maxlength="${N.LIMITS[name]}" autocomplete="off" ${de ? 'lang="de" autocapitalize="off" spellcheck="false"' : ''} placeholder="${esc(sample)}" value="${esc(form[name])}"></label>`;

  function formHtml() {
    const isVerb = form.k === 'verb';
    const kinds = form.id ? '' : `<div class="seg2" role="group" aria-label="Что записать">${[['verb', 'Глагол'], ['note', 'Фраза или заметка']].map(([id, t]) => `<button type="button" class="chip-t" data-act="nb-kind" data-id="${id}" aria-pressed="${form.k === id}">${t}</button>`).join('')}</div>`;
    const [first, ...others] = isVerb ? VERB_FIELDS : NOTE_FIELDS;
    return `<form class="nb-form" data-form="nb">${kinds}
      <div class="nb-fields ${isVerb ? '' : 'is-note'}">${field(first)}${isVerb ? `<div id="nbSug" class="nb-sugs">${suggestions()}</div>` : ''}${others.map(field).join('')}
        <label class="nb-field nb-field-note"><span>Моя заметка</span><textarea id="nbF-note" data-nb-field="note" rows="2" maxlength="${N.LIMITS.note}" placeholder="Как запомнить, с чем не путать">${esc(form.note)}</textarea></label></div>
      <div class="row nb-form-foot"><button class="btn primary" type="submit">${form.id ? 'Сохранить' : 'Записать'}</button><button class="btn ghost" type="button" data-act="nb-cancel">Отмена</button>
        ${form.id ? `<button class="btn ghost nb-del" type="button" data-act="nb-del" data-id="${esc(form.id)}">Убрать из тетради</button>` : ''}
        <div class="umlauts" role="group" aria-label="Немецкие буквы">${UMLAUTS.map((c) => `<button type="button" data-act="nb-char" data-id="${c}">${c}</button>`).join('')}</div></div>
      <p class="small nb-msg" role="alert">${esc(form.msg || '')}</p></form>`;
  }
  function openForm(next, focusId = 'nbF-de') {
    form = { ...BLANK, id: '', k: 'verb', msg: '', ...next };
    lastField = 'nbF-de';
    rerender();
    const el = document.getElementById(focusId);
    if (el) el.focus();
  }
  function submitForm() {
    if (!form.de.trim()) { form = { ...form, msg: form.k === 'verb' ? 'Напишите глагол.' : 'Напишите фразу или слово.' }; rerender(); return; }
    const nb = notebook();
    const twin = form.k === 'verb' ? N.findVerb(nb, form.de) : null;
    if (twin && twin.id !== form.id) { form = { ...form, msg: `«${twin.de}» уже есть в тетради.` }; rerender(); return; }
    const { id, msg, ...input } = form;
    save(id ? N.update(nb, id, input, Date.now()) : N.add(nb, input, Date.now()));
    form = null;
    if (!id) mine = { ...mine, query: '' };
    rerender();
    const btn = document.querySelector(id ? `[data-act="nb-edit"][data-id="${CSS.escape(id)}"]` : '[data-act="nb-new"]');
    if (btn) btn.focus({ preventScroll: true });
    const items = notebook().items;
    const row = id ? null : document.querySelector(`[data-act="nb-edit"][data-id="${CSS.escape(items[items.length - 1].id)}"]`);
    if (row) row.closest('.nb-row').scrollIntoView({ block: 'center' });
  }
  function fillFrom(inf) {
    const word = D.WORD[inf];
    const v = VERB_BY[inf] || (word ? N.fromCourseWord(word) : null);
    if (!v) return;
    const filled = Object.fromEntries(N.FIELDS.filter((f) => v[f]).map((f) => [f, v[f]]));
    form = { ...form, ...filled, msg: '' };
    rerender();
    const el = document.getElementById('nbF-note');
    if (el) el.focus();
  }
  function insertChar(c) {
    const el = document.getElementById(lastField);
    if (!el) return;
    el.setRangeText(c, el.selectionStart, el.selectionEnd, 'end');
    el.focus();
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* ---------- моя тетрадь ---------- */
  function dateDe(t) {
    const sameYear = new Date(t).getFullYear() === new Date().getFullYear();
    return new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
  }
  function myRow(it) {
    if (form && form.id === it.id) return `<li class="nb-row is-edit">${formHtml()}</li>`;
    const body = it.k === 'verb' ? verbBody(it, true) : `<p class="nb-phrase" lang="de">${esc(it.de).replace(NOUN, '<span class="a-$1">$1</span> $2')}</p>${it.ru ? `<p class="nb-ru">${cell(it, 'ru', esc(it.ru), true)}</p>` : ''}`;
    return `<li class="nb-row"><button class="nb-mark" data-act="nb-edit" data-id="${esc(it.id)}" aria-label="Изменить: ${esc(it.de)}" title="Изменить">${PEN}</button>
      <div class="nb-body">${body}${it.note ? `<p class="nb-note">${esc(it.note)}</p>` : ''}</div>${D.speakBtn(it.de)}</li>`;
  }
  function myPages() {
    const found = N.searchItems(notebook().items, mine.query);
    if (!found.length) return '<section class="panel empty"><p>В тетради такого нет.</p></section>';
    return N.byDay(found, D.dayKey).map((p) => `<section class="panel nb-page"><header class="nb-head"><h2 lang="de">${dateDe(p.t)}</h2><span class="small muted">${p.items.length} ${plural(p.items.length, 'запись', 'записи', 'записей')}</span></header>
      ${p.items.some((it) => it.k === 'verb') ? headRow() : ''}<ul class="nb-list">${p.items.map(myRow).join('')}</ul></section>`).join('');
  }
  const emptyPage = () => `<section class="panel nb-page nb-blank"><header class="nb-head"><h2 lang="de">${dateDe(Date.now())}</h2></header>
    <div class="nb-blank-body"><p>Первая страница ещё пустая.</p><p class="muted">Выберите глаголы из готового списка или запишите то, что встретили сами.</p>
      <div class="row"><a class="btn primary" href="#nb-verbs">Выбрать глаголы</a><button class="btn" data-act="nb-new">Записать своё</button></div></div></section>`;

  function renderMine() {
    const total = notebook().items.length;
    const adding = form && !form.id;
    const tools = `<div class="nb-tools">${total >= SEARCH_FROM ? `<input id="nbMine" type="search" placeholder="Найти в тетради" aria-label="Найти в тетради" autocomplete="off" value="${esc(mine.query)}">` : ''}
      <div class="seg2" role="group" aria-label="Проверить себя">${COVERS.map(([id, t]) => `<button class="chip-t" data-act="nb-cover" data-id="${id || 'none'}" aria-pressed="${mine.cover === id}">${t}</button>`).join('')}</div></div>`;
    return `${D.subnav('notebook', 'notebook')}
      <div class="nb-title"><div class="page-head"><h1>Моя тетрадь</h1><p class="muted">${total ? `${total} ${plural(total, 'запись', 'записи', 'записей')}. Закройте перевод или формы и проверьте себя.` : 'Глаголы, фразы и заметки, которые нужны именно вам.'}</p></div>
        ${total && !adding ? `<button class="btn primary" data-act="nb-new">${PLUS} Записать</button>` : ''}</div>
      ${adding ? `<section class="panel nb-page is-form">${formHtml()}</section>` : ''}
      ${total && !adding && window.DW_NOTE_TRAIN ? window.DW_NOTE_TRAIN.panel() : ''}
      ${total ? `${tools}<div id="nbPages" class="stack">${myPages()}</div>` : (adding ? '' : emptyPage())}`;
  }

  /* ---------- убрать и вернуть ---------- */
  function hideUndo() {
    clearTimeout(undoTimer);
    const el = document.getElementById('nbUndo');
    if (el) el.remove();
  }
  function showUndo(item, after = rerender) {
    hideUndo();
    const el = document.createElement('div');
    el.id = 'nbUndo';
    el.className = 'toast nb-undo';
    el.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = `Убрано: ${item.de}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Вернуть';
    btn.addEventListener('click', () => { save(N.restore(notebook(), item)); hideUndo(); after(); });
    el.append(text, btn);
    document.body.appendChild(el);
    undoTimer = setTimeout(hideUndo, UNDO_MS);
  }
  function removeItem(item) {
    save(N.remove(notebook(), item.id));
    if (form && form.id === item.id) form = null;
    rerender();
    showUndo(item);
  }
  function toggleVerb(inf) {
    const nb = notebook();
    const item = N.findVerb(nb, inf);
    if (item) { removeItem(item); return; }
    hideUndo();
    save(N.add(nb, { ...VERB_BY[inf], k: 'verb' }, Date.now()));
    rerender();
  }

  /* ---------- события ---------- */
  function onInput(ev) {
    const { id, value, dataset } = ev.target;
    if (id === 'nbFind') { list = { ...list, query: value }; document.getElementById('nbPages').innerHTML = catalogPages(); return; }
    if (id === 'nbMine') { mine = { ...mine, query: value }; document.getElementById('nbPages').innerHTML = myPages(); return; }
    if (!form || !dataset.nbField) return;
    lastField = id;
    form = { ...form, [dataset.nbField]: value };
    const sug = dataset.nbField === 'de' ? document.getElementById('nbSug') : null;
    if (sug) sug.innerHTML = suggestions();
  }
  function peek(id) {
    mine = { ...mine, peeked: new Set([...mine.peeked, id]) };
    rerender();
  }
  document.addEventListener('focusin', (ev) => { if (ev.target.dataset && ev.target.dataset.nbField) lastField = ev.target.id; });

  /* Для тренировки (notebook-train.js) и кнопок «В тетрадь» (notebook-take.js). */
  window.DW_NOTE = Object.freeze({ load: notebook, save, VERB_BY, caseBadges, showUndo, hideUndo });

  D.register({
    views: { notebook: renderMine, 'nb-verbs': renderCatalog },
    nav: { notebook: 'notebook', 'nb-verbs': 'notebook' },
    actions: {
      'nb-toggle': (el) => toggleVerb(el.dataset.id),
      'nb-filter': (el) => { list = { ...list, filter: el.dataset.id }; rerender(); },
      'nb-own': () => { const de = list.query.trim(); list = { ...list, query: '' }; form = { ...BLANK, id: '', k: 'verb', msg: '', de }; location.hash = '#notebook'; },
      'nb-new': () => openForm({}),
      'nb-edit': (el) => { const it = notebook().items.find((x) => x.id === el.dataset.id); if (it) openForm(it); },
      'nb-kind': (el) => { form = { ...form, k: el.dataset.id, msg: '' }; rerender(); },
      'nb-fill': (el) => fillFrom(el.dataset.id),
      'nb-char': (el) => insertChar(el.dataset.id),
      'nb-cancel': () => { form = null; rerender(); },
      'nb-del': (el) => { const it = notebook().items.find((x) => x.id === el.dataset.id); if (it) removeItem(it); },
      'nb-cover': (el) => { mine = { ...mine, cover: el.dataset.id === 'none' ? '' : el.dataset.id, peeked: new Set() }; rerender(); },
      'nb-peek': (el) => peek(el.dataset.id),
    },
    hooks: {
      input: onInput,
      submit: (ev) => { if (form && ev.target.matches('[data-form="nb"]')) { ev.preventDefault(); submitForm(); } },
      keydown: (ev) => { if (form && ev.key === 'Escape' && ev.target.closest('[data-form="nb"]')) { form = null; rerender(); } },
    },
  });
})();
