/* «Тетрадь»: чистая логика без DOM — записи, поиск и фильтры глаголов, объединение двух тетрадей.
   Используется в notebook*.js, app.js (перенос прогресса) и в тестах (node). */
(() => {
  'use strict';
  /* Те же промежутки повторения, что у слов и глаголов «Моего плана». */
  const { INTERVALS, shiftKey } = typeof module === 'object' && module.exports ? require('./autoplan-core.js') : window.DW_AUTO;

  const LIMITS = { de: 300, er: 80, prat: 80, perf: 80, ru: 300, mit: 80, ex: 300, exRu: 300, note: 1000 };
  const FIELDS = Object.keys(LIMITS);
  const KINDS = ['verb', 'note'];
  const MAX_SUGGEST = 4;
  const MIN_SUGGEST_QUERY = 2;
  const ROUND_SIZE = 8; // записей за один подход
  const QUESTIONS_PER_VERB = 2;
  const MAX_PHRASE_WORDS = 8; // длиннее — уже не вспомнить слово в слово
  const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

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
    const box = Number.isInteger(o.b) && o.b > 0 && DAY_KEY.test(o.d) ? { b: Math.min(o.b, INTERVALS.length - 1), d: o.d } : {};
    return { ...fields, id: String(o.id), k: KINDS.includes(o.k) ? o.k : 'verb', t: created, u: Number(o.u) || created, ...box };
  }
  function normalize(raw) {
    const list = asObj(raw).items;
    return { items: (Array.isArray(list) ? list : []).map(normalizeItem).filter(Boolean) };
  }

  const newId = (now) => `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const findVerb = (nb, inf) => nb.items.find((it) => it.k === 'verb' && bare(it.de) === bare(inf)) || null;

  /** Есть ли уже такая запись — глагол, слово или фраза. */
  const findEntry = (nb, de) => nb.items.find((it) => bare(it.de) === bare(de)) || null;

  function add(nb, input, now) {
    const item = normalizeItem({ ...input, id: newId(now), t: now, u: now });
    return item ? { items: [...nb.items, item] } : nb;
  }
  function update(nb, id, input, now) {
    return { items: nb.items.map((it) => (it.id === id ? normalizeItem({ ...it, ...input, id, t: it.t, u: now, b: it.b, d: it.d }) || it : it)) };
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
      const trained = (it.b || 0) >= (twin.b || 0) ? it : twin; // из двух тренировок берём лучшую
      byId.delete(twin.id);
      byId.set(newer.id, normalizeItem({ ...newer, b: trained.b, d: trained.d }));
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

  /* ---------- тренировка ---------- */
  /** О чём можно спросить: 'prat' | 'perf' | 'mit' | 'er' — формы глагола, 'de' — вспомнить по переводу. */
  function askable(it) {
    if (it.k === 'verb') {
      const main = ['prat', 'perf', 'mit'].filter((f) => it[f]);
      if (main.length) return main;
      if (it.er) return ['er'];
    }
    return it.ru && it.de.split(/\s+/).length <= MAX_PHRASE_WORDS ? ['de'] : [];
  }
  const trainable = (nb) => nb.items.filter((it) => askable(it).length);
  /** Пора спросить: новые записи и те, у которых подошёл срок; давно ждущие — первыми. */
  function dueItems(nb, today) {
    return trainable(nb).filter((it) => !it.b || it.d <= today).sort((a, b) => (a.d || today).localeCompare(b.d || today) || a.t - b.t);
  }
  const nextDay = (nb) => trainable(nb).map((it) => it.d).filter(Boolean).sort()[0] || '';

  /** Вопросы подхода. shuffle передаётся снаружи, чтобы логику можно было проверить без случайности. */
  function makeRound(items, shuffle) {
    return shuffle(items.slice(0, ROUND_SIZE).flatMap((it) => shuffle(askable(it)).slice(0, QUESTIONS_PER_VERB).map((f) => ({ id: it.id, f }))));
  }

  /** Итог записи: первый раз без ошибок — через 3 дня, дальше реже; ошибка — завтра. extra — сверх плана, срок не отодвигает. */
  function gradeItem(nb, id, ok, today, extra = false) {
    return { items: nb.items.map((it) => {
      if (it.id !== id || (extra && ok)) return it;
      const b = ok ? Math.min(it.b ? it.b + 1 : 2, INTERVALS.length - 1) : 1;
      return { ...it, b, d: shiftKey(today, INTERVALS[b]) };
    }) };
  }

  const foldAnswer = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const tidy = (s) => String(s || '').replace(/[’`]/g, "'").replace(/[.,!?…;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tidyMit = (s) => tidy(s.replace(/\S+\?/g, ' ').replace(/\+/g, ' ')).toLowerCase()
    .replace(/\bakk[a-z]*/g, 'akk').replace(/\bdat[a-z]*/g, 'dat').replace(/\bgen[a-z]*/g, 'gen');
  const CASE_END = / ?\b(akk|dat|gen)$/;

  /** { ok, near, hint }: near — верно, но без умлаутов; hint — почти, ответ ещё не засчитан и не провален. */
  function checkAnswer(it, f, typed) {
    const same = (a, b) => (a.toLowerCase() === b.toLowerCase() ? { ok: true, near: false } : foldAnswer(a) === foldAnswer(b) ? { ok: true, near: true } : null);
    const wrong = { ok: false, near: false };
    if (f === 'mit') {
      const mine = tidyMit(typed);
      const variants = it.mit.split(/[·;,/]/).map(tidyMit).filter(Boolean);
      const hit = variants.map((v) => same(mine, v)).find(Boolean);
      if (hit) return hit;
      const half = mine && variants.some((v) => CASE_END.test(v) && same(mine, v.replace(CASE_END, '')));
      return half ? { ...wrong, hint: 'Предлог верный. Допишите падеж: Akk или Dat.' } : wrong;
    }
    const right = tidy(it[f]);
    const mine = f === 'de' || /^(er|sie|es) /i.test(right) ? tidy(typed) : tidy(typed).replace(/^(er\/sie\/es|er|sie|es) /i, '');
    const hit = same(mine, right);
    if (hit) return hit;
    if (f === 'perf' && mine && same(mine, right.replace(/^(hat|ist) /, ''))) return { ...wrong, hint: 'Причастие верное. Допишите вспомогательный глагол: hat или ist.' };
    return wrong;
  }

  const api = { LIMITS, FIELDS, FILTERS, parseGroups, findVerbs, suggest, fromCourseWord, normalize, findVerb, findEntry, ROUND_SIZE, askable, trainable, dueItems, nextDay, makeRound, gradeItem, checkAnswer, add, update, remove, restore, merge, byDay, searchItems };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'object') window.DW_NB = Object.freeze(api);
})();
