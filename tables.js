/* Таблицы: список справочных таблиц, страница таблицы и поиск по всем строкам. Данные — tables-data.js. */
(() => {
  'use strict';
  const D = window.DW;
  const TABLES = Array.isArray(window.DE_TABLES) ? window.DE_TABLES : [];
  if (!D || !TABLES.length) return;
  const { esc } = D;

  const GROUPS = [
    { id: 'prep', t: 'Предлоги', s: 'am, im, ins, zum, zur, где и куда, время' },
    { id: 'case', t: 'Падежи', s: 'артикли и местоимения' },
  ];
  const BY = Object.fromEntries(TABLES.map((tb) => [tb.id, tb]));
  const GUIDE = Object.fromEntries((window.DE_GUIDE || []).map((g) => [g.id, g]));
  const CASES = { N: 'Nom', A: 'Akk', D: 'Dat', G: 'Gen' };
  const SEARCH_ID = 'tbSearch';
  const SHORT_QUERY = 3; // короткие запросы (im, am, zum) ищем только целым словом

  /* Метки {N} {A} {D} {G} → цветные значки падежа. Остальной HTML ячеек — из своих данных. */
  const cell = (html) => html.replace(/\{([NADG])\}/g, (_, c) => `<span class="cs cs-${c.toLowerCase()}">${CASES[c]}</span>`);
  const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/\{([NADG])\}/g, (_, c) => CASES[c]);

  const tableHtml = (part, rows = part.rows) => `${part.cap ? `<h3 class="tb-cap">${cell(part.cap)}</h3>` : ''}
    <div class="tbl"><table><tr>${part.head.map((h) => `<th>${cell(h)}</th>`).join('')}</tr>
    ${rows.map((r) => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="tb-first"' : ''}>${cell(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;

  const tableLink = (tb) => `<a class="rule-link" href="#tbl-${tb.id}"><span><b>${esc(tb.t)}</b><br><span class="small muted">${esc(tb.s)}</span></span><span class="pill">Таблица</span></a>`;

  function renderList() {
    return `<div class="stack">
      ${D.subnav('grammar', 'tables')}
      <div class="stack" style="gap:6px"><h1>Таблицы</h1>
        <p class="muted">Всё, что удобно держать перед глазами: когда <b>im</b>, а когда <b>ins</b>, <b>zum</b> или <b>zur</b>, <b>um</b>, <b>am</b> или <b>im</b>. В каждой таблице — подсказка и частые ошибки.</p></div>
      <input id="${SEARCH_ID}" type="search" placeholder="Найти: zum, ins, Montag, куда…" aria-label="Поиск по таблицам" autocomplete="off">
      <div id="tbResults" class="stack" aria-live="polite"></div>
      <div id="tbGroups" class="stack">
        ${GROUPS.map((g) => `<section class="stack" style="gap:10px">
          <div class="lvl-head">${esc(g.t)} <span>${esc(g.s)}</span></div>
          <div class="rule-links">${TABLES.filter((tb) => tb.grp === g.id).map(tableLink).join('')}</div></section>`).join('')}
      </div>
    </div>`;
  }

  function seeAlso(tb) {
    const links = (tb.see || []).filter((id) => GUIDE[id]).map((id) => `<a class="rule-link" href="#gd-${id}"><span><b>${esc(GUIDE[id].t)}</b></span><span class="pill">Шпаргалка</span></a>`);
    return links.length ? `<section class="stack" style="gap:10px"><h2>Подробнее</h2><div class="rule-links">${links.join('')}</div></section>` : '';
  }

  function renderTable(id) {
    const tb = BY[id];
    if (!tb) return renderList();
    const i = TABLES.indexOf(tb);
    const prev = TABLES[i - 1];
    const next = TABLES[i + 1];
    return `<div class="stack">
      <a class="back" href="#tables">← Все таблицы</a>
      <div class="stack" style="gap:6px"><p class="eyebrow">Таблица</p><h1>${esc(tb.t)}</h1></div>
      <section class="panel rule-body guide-body tb-body">
        <p class="gd-key">${cell(tb.key)}</p>
        ${tb.parts.map((p) => tableHtml(p)).join('')}
        ${tb.tips.length ? `<h3 class="tb-cap">Подсказки</h3><ul class="tb-tips">${tb.tips.map((t) => `<li>${cell(t)}</li>`).join('')}</ul>` : ''}
      </section>
      ${seeAlso(tb)}
      <div class="row" style="justify-content:space-between">
        ${prev ? `<a class="btn ghost" href="#tbl-${prev.id}">← ${esc(prev.t)}</a>` : '<span></span>'}
        ${next ? `<a class="btn ghost" href="#tbl-${next.id}">${esc(next.t)} →</a>` : ''}
      </div>
    </div>`;
  }

  /* Поиск: короткий запрос — целым словом (чтобы «im» не находил «Zimmer»), длинный — по началу слова. */
  function matcher(query) {
    const q = query.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!q) return null;
    const tail = q.length <= SHORT_QUERY ? '(?=$|[^\\p{L}])' : '';
    return new RegExp(`(^|[^\\p{L}])${q}${tail}`, 'iu');
  }

  function searchResults(query) {
    const re = matcher(query);
    if (!re) return '';
    const found = TABLES.flatMap((tb) => tb.parts.map((p) => ({ tb, p, rows: p.rows.filter((r) => re.test(plain(r.join(' ')))) })))
      .filter((x) => x.rows.length);
    if (!found.length) return '<p class="muted">Ничего не нашлось. Попробуйте другое слово: <i>zur, seit, nach Hause</i>.</p>';
    return found.map(({ tb, p, rows }) => `<section class="panel rule-body guide-body tb-body">
      <a class="eyebrow tb-from" href="#tbl-${tb.id}">${esc(tb.t)} →</a>${tableHtml(p, rows)}</section>`).join('');
  }

  function onInput(ev) {
    if (ev.target.id !== SEARCH_ID) return;
    const results = document.getElementById('tbResults');
    const groups = document.getElementById('tbGroups');
    if (!results || !groups) return;
    const query = ev.target.value;
    results.innerHTML = searchResults(query);
    groups.hidden = !!query.trim();
  }

  D.register({
    views: { tables: renderList, tb: (id) => renderTable(id || '') },
    prefixes: [['tbl-', 'tb']],
    nav: { tables: 'rules', tb: 'rules' },
    hooks: { input: onInput },
  });
})();
