/* «Тетрадь»: чистая логика без DOM — записи, поиск и фильтры глаголов, объединение двух тетрадей.
   Используется в notebook.js, app.js (перенос прогресса) и в тестах (node). */
(() => {
  'use strict';

  const LIMITS = { de: 300, er: 80, prat: 80, perf: 80, ru: 300, mit: 80, ex: 300, exRu: 300, note: 1000 };
  const FIELDS = Object.keys(LIMITS);
  const KINDS = ['verb', 'note'];
  const MAX_SUGGEST = 4;
  const MIN_SUGGEST_QUERY = 2;

  const asObj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const clean = (value, max) => String(value == null ? '' : value).replace(/[ \t]+/g, ' ').trim().slice(0, max);
  const bare = (inf) => String(inf || '').toLowerCase().replace(/^sich\s+/, '').trim();
  const fold = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ё/g, 'е').trim();

  /* ---------- список полезных глаголов ---------- */
  function parseVerb(raw) {
    const [de, er, prat, perf, ru, level, mit, ex, exRu] = raw.split('|');
    return { de, er, prat, perf, ru, level, mit: mit.replace(/\{A\}/g, 'Akk').replace(/\{D\}/g, 'Dat'), ex, exRu };
  }
  const parseGroups = (source) => (Array.isArray(source) ? source : []).map((g) => ({ id: g.id, t: g.t, verbs: g.v.map(parseVerb) }));

  /** «steht auf», «zieht sich an» — отделяемая приставка; «freut sich» — нет. */
  const isSeparable = (v) => / /.test(v.er.replace(/ sich\b/, ''));
  const withSein = (v) => /^ist /.test(v.perf);
  const FILTERS = {
    all: () => true,
    A1: (v) => v.level === 'A1',
    A2: (v) => v.level === 'A2',
    B1: (v) => v.level === 'B1',
    sein: withSein,
    sep: isSeparable,
    mit: (v) => !!v.mit,
  };

  function matches(v, query) {
    const q = fold(query);
    if (!q) return true;
    const starts = [v.de, bare(v.de), v.er, v.prat, v.perf.replace(/^(hat|ist) (sich )?/, '')].map(fold);
    return starts.some((s) => s.startsWith(q)) || fold(v.ru).split(/[^а-яa-z]+/).some((w) => w.startsWith(q)) || fold(v.ru).startsWith(q);
  }
  function findVerbs(groups, { query = '', filter = 'all' } = {}) {
    const test = FILTERS[filter] || FILTERS.all;
    return groups.map((g) => ({ ...g, verbs: g.verbs.filter((v) => test(v) && matches(v, query)) })).filter((g) => g.verbs.length);
  }

  /** Подсказки при вводе инфинитива: точное совпадение первым, затем по началу слова. */
  function suggest(verbs, query) {
    const q = fold(bare(query));
    if (q.length < MIN_SUGGEST_QUERY) return [];
    const seen = new Set();
    return verbs.filter((v) => {
      const key = bare(v.de);
      if (seen.has(key) || !fold(key).startsWith(q)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => (fold(bare(b.de)) === q) - (fold(bare(a.de)) === q) || a.de.length - b.de.length).slice(0, MAX_SUGGEST);
  }

  /** Глагол из словаря курса: формы записаны как «er fährt, ist gefahren». */
  function fromCourseWord(w) {
    const parts = String(w.forms || '').split(',').map((p) => p.trim());
    const er = parts.find((p) => /^(er|es) /.test(p)) || '';
    return { de: w.de, er: er.replace(/^(er|es) /, ''), prat: '', perf: parts.find((p) => /^(hat|ist) /.test(p)) || '', ru: w.ru, mit: '', ex: '', exRu: '' };
  }

  /* ---------- записи ---------- */
  function normalizeItem(raw) {
    const o = asObj(raw);
    const de = clean(o.de, LIMITS.de);
    if (!o.id || !de) return null;
    const fields = Object.fromEntries(FIELDS.map((f) => [f, clean(o[f], LIMITS[f])]));
    const created = Number(o.t) || 0;
    return { ...fields, id: String(o.id), k: KINDS.includes(o.k) ? o.k : 'verb', t: created, u: Number(o.u) || created };
  }
  function normalize(raw) {
    const list = asObj(raw).items;
    return { items: (Array.isArray(list) ? list : []).map(normalizeItem).filter(Boolean) };
  }

  const newId = (now) => `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const findVerb = (nb, inf) => nb.items.find((it) => it.k === 'verb' && bare(it.de) === bare(inf)) || null;

  function add(nb, input, now) {
    const item = normalizeItem({ ...input, id: newId(now), t: now, u: now });
    return item ? { items: [...nb.items, item] } : nb;
  }
  function update(nb, id, input, now) {
    return { items: nb.items.map((it) => (it.id === id ? normalizeItem({ ...it, ...input, id, t: it.t, u: now }) || it : it)) };
  }
  const remove = (nb, id) => ({ items: nb.items.filter((it) => it.id !== id) });
  function restore(nb, item) {
    return nb.items.some((it) => it.id === item.id) ? nb : { items: [...nb.items, item].sort((a, b) => a.t - b.t) };
  }

  /** Две тетради в одну: записи складываются, из двух версий одной записи остаётся более новая. */
  function merge(a, b) {
    const byId = new Map();
    [...normalize(b).items, ...normalize(a).items].forEach((it) => {
      const twin = byId.get(it.id) || (it.k === 'verb' ? [...byId.values()].find((x) => x.k === 'verb' && bare(x.de) === bare(it.de)) : null);
      if (!twin) { byId.set(it.id, it); return; }
      const newer = it.u >= twin.u ? it : twin;
      byId.delete(twin.id);
      byId.set(newer.id, newer);
    });
    return { items: [...byId.values()].sort((x, y) => x.t - y.t) };
  }

  /** Страницы по дням: новый день сверху, внутри дня — в порядке записи. */
  function byDay(items, dayKey) {
    const pages = new Map();
    items.forEach((it) => {
      const key = dayKey(it.t);
      pages.set(key, [...(pages.get(key) || []), it]);
    });
    return [...pages.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([key, list]) => ({ key, t: list[0].t, items: list }));
  }
  const searchItems = (items, query) => {
    const q = fold(query);
    return q ? items.filter((it) => FIELDS.some((f) => fold(it[f]).includes(q))) : items;
  };

  const api = { LIMITS, FIELDS, FILTERS, parseGroups, findVerbs, suggest, fromCourseWord, normalize, findVerb, add, update, remove, restore, merge, byDay, searchItems };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'object') window.DW_NB = Object.freeze(api);
})();
