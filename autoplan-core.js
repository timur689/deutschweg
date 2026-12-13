/* «Мой план»: чистая логика без DOM — какие новые слова и глаголы предложить сегодня,
   дневная норма новых слов и интервальное повторение глаголов. Используется в autoplan.js и в тестах (node). */
(() => {
  'use strict';

  const INTERVALS = [0, 1, 3, 7, 16, 35, 90]; // дни до следующего повторения по «коробкам», как у слов
  const KNOWN_BOX = 4;
  const WORD_GOALS = [0, 5, 10, 15, 20];
  const DEFAULT_WORDS = 10;
  const VERB_GOALS = [0, 2, 3, 5];
  const DEFAULT_VERBS = 3;
  const SET_SIZE = 8; // слов за один подход: столько удобно увидеть и запомнить за раз
  const DUE_LIMIT = 60; // если к повторению больше — новых слов за подход меньше, чтобы они не вытеснили старые
  const SMALL_SET = 4;
  const VERB_REVIEW_MAX = 10;
  const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2'];

  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
  function shiftKey(k, n) {
    const [y, m, d] = k.split('-').map(Number);
    return keyOf(new Date(y, m - 1, d + n));
  }
  const count = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  const box = (v) => Math.min(count(v), INTERVALS.length - 1);

  /** Приводит сохранённое состояние к ожидаемой форме: всё, что пришло из хранилища, проверяется. */
  function normalize(raw) {
    const o = raw && typeof raw === 'object' ? raw : {};
    const vbRaw = o.vb && typeof o.vb === 'object' ? o.vb : {};
    const vb = Object.fromEntries(Object.entries(vbRaw)
      .filter(([, v]) => v && typeof v === 'object' && box(v.b) > 0 && isKey(v.d))
      .map(([inf, v]) => [inf, { b: box(v.b), d: v.d }]));
    return {
      words: WORD_GOALS.includes(Number(o.words)) ? Number(o.words) : DEFAULT_WORDS,
      verbs: VERB_GOALS.includes(Number(o.verbs)) ? Number(o.verbs) : DEFAULT_VERBS,
      day: isKey(o.day) ? o.day : '',
      w: count(o.w),
      v: count(o.v),
      vb,
    };
  }

  /** Сколько новых слов и глаголов уже взято сегодня. Счётчики другого дня не считаются. */
  function today(raw, dayKey) {
    const a = normalize(raw);
    return a.day === dayKey ? { w: a.w, v: a.v } : { w: 0, v: 0 };
  }

  /** Записывает, что сегодня взято ещё n слов ('w') или глаголов ('v'). */
  function addDone(raw, dayKey, kind, n) {
    const a = normalize(raw);
    const t = today(a, dayKey);
    return { ...a, day: dayKey, w: t.w + (kind === 'w' ? count(n) : 0), v: t.v + (kind === 'v' ? count(n) : 0) };
  }

  function setGoal(raw, kind, n) {
    const a = normalize(raw);
    if (kind === 'words' && WORD_GOALS.includes(n)) return { ...a, words: n };
    if (kind === 'verbs' && VERB_GOALS.includes(n)) return { ...a, verbs: n };
    return a;
  }

  /**
   * Следующий набор новых слов по порядку курса.
   * groups — уроки и наборы в порядке прохождения: [{ id, t, level, keys }];
   * isStarted(key) — слово уже в повторении. Слова повторяются в разных группах — берём каждое один раз.
   */
  function nextWordSet(groups, isStarted, size = SET_SIZE) {
    if (size <= 0) return null;
    const seen = new Set();
    const keys = [];
    const from = [];
    for (const g of groups) {
      const fresh = g.keys.filter((k) => !seen.has(k) && !isStarted(k));
      g.keys.forEach((k) => seen.add(k));
      if (!fresh.length) continue;
      const take = fresh.slice(0, size - keys.length);
      keys.push(...take);
      from.push({ id: g.id, t: g.t, level: g.level });
      if (keys.length >= size) break;
    }
    return keys.length ? { keys, from, level: from[0].level } : null;
  }

  /** Сколько новых слов осталось на сегодня и сколько взять за подход (при большом повторении — меньше). */
  function wordPlan(raw, dayKey, due) {
    const a = normalize(raw);
    const done = today(a, dayKey).w;
    const left = Math.max(0, a.words - done);
    const heavy = due > DUE_LIMIT;
    return { goal: a.words, done, left, heavy, size: Math.min(heavy ? SMALL_SET : SET_SIZE, left) };
  }

  function verbPlan(raw, dayKey) {
    const a = normalize(raw);
    const done = today(a, dayKey).v;
    return { goal: a.verbs, done, left: Math.max(0, a.verbs - done) };
  }

  const levelRank = (level) => {
    const i = LEVEL_ORDER.indexOf(String(level || '').slice(0, 2));
    return i < 0 ? LEVEL_ORDER.length : i;
  };

  /** Глаголы в порядке изучения: сначала A1, потом A2, B1; внутри уровня — как в списке. */
  function verbOrder(verbs) {
    return verbs.map((v, i) => [v, i]).sort((x, y) => levelRank(x[0].level) - levelRank(y[0].level) || x[1] - y[1]).map(([v]) => v);
  }

  function nextVerbSet(verbs, raw, size) {
    const vb = normalize(raw).vb;
    return size > 0 ? verbOrder(verbs).filter((v) => !vb[v.inf]).slice(0, size) : [];
  }

  function dueVerbs(verbs, raw, dayKey, max = VERB_REVIEW_MAX) {
    const vb = normalize(raw).vb;
    return verbs.filter((v) => vb[v.inf] && vb[v.inf].d <= dayKey).slice(0, max);
  }

  /** Глагол выучен впервые: без ошибок — сразу во вторую коробку, иначе в первую. */
  function learnVerb(raw, inf, firstTry, dayKey) {
    const a = normalize(raw);
    const cur = a.vb[inf];
    const b = Math.max(cur ? cur.b : 0, firstTry ? 2 : 1);
    return { ...a, vb: { ...a.vb, [inf]: { b, d: shiftKey(dayKey, INTERVALS[b]) } } };
  }

  /** Повторение глагола: верно — следующая коробка, ошибка — снова первая. */
  function gradeVerb(raw, inf, ok, dayKey) {
    const a = normalize(raw);
    const cur = a.vb[inf] || { b: 0 };
    const b = ok ? Math.min(cur.b + 1, INTERVALS.length - 1) : 1;
    return { ...a, vb: { ...a.vb, [inf]: { b, d: shiftKey(dayKey, INTERVALS[b]) } } };
  }

  function verbStats(verbs, raw) {
    const vb = normalize(raw).vb;
    const started = verbs.filter((v) => vb[v.inf]).length;
    const known = verbs.filter((v) => vb[v.inf] && vb[v.inf].b >= KNOWN_BOX).length;
    return { started, known, total: verbs.length };
  }

  /** Группы, все слова которых уже в повторении: их шаг «Слова» можно отметить пройденным. */
  function completedGroups(groups, isStarted) {
    return groups.filter((g) => g.keys.length && g.keys.every(isStarted)).map((g) => g.id);
  }

  const api = {
    INTERVALS, KNOWN_BOX, WORD_GOALS, DEFAULT_WORDS, VERB_GOALS, DEFAULT_VERBS, SET_SIZE, SMALL_SET, DUE_LIMIT,
    normalize, today, addDone, setGoal, nextWordSet, wordPlan, verbPlan, verbOrder, nextVerbSet, dueVerbs,
    learnVerb, gradeVerb, verbStats, completedGroups, shiftKey, keyOf,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'object') window.DW_AUTO = Object.freeze(api);
})();
