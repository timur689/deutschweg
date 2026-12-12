/* «Строгий режим»: чистая логика нормы дня и долга, без DOM. Используется в discipline.js и в тестах (node). */
(() => {
  'use strict';

  const GOALS = [20, 30, 50, 80];
  const DEFAULT_GOAL = 30;
  const DEBT_CAP_FACTOR = 2; // долг не больше двух норм, чтобы его можно было отработать за день
  const PEEK_COST = 5; // ответов к норме за то, чтобы открыть справочник раньше времени
  const MAX_SETTLE_DAYS = 400;
  const HISTORY_DAYS = 60;

  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
  function shiftKey(k, n) {
    const [y, m, d] = k.split('-').map(Number);
    return keyOf(new Date(y, m - 1, d + n));
  }
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);

  /** Приводит сохранённое состояние к ожидаемой форме: всё, что пришло из хранилища, проверяется. */
  function normalize(raw) {
    const o = raw && typeof raw === 'object' ? raw : {};
    const goal = GOALS.includes(Number(o.goal)) ? Number(o.goal) : DEFAULT_GOAL;
    const pending = o.pending && GOALS.includes(Number(o.pending.goal)) && isKey(o.pending.from) ? { goal: Number(o.pending.goal), from: o.pending.from } : null;
    const hist = o.hist && typeof o.hist === 'object' ? Object.fromEntries(Object.entries(o.hist).filter(([k, v]) => isKey(k) && num(v) > 0).map(([k, v]) => [k, num(v)])) : {};
    return {
      on: o.on === true,
      goal,
      pending,
      since: isKey(o.since) ? o.since : null,
      upto: isKey(o.upto) ? o.upto : null,
      debt: num(o.debt),
      hist,
      peek: o.peek && isKey(o.peek.day) ? { day: o.peek.day, n: num(o.peek.n) } : null,
      pass: num(o.pass),
      done: isKey(o.done) ? o.done : null,
    };
  }

  /** Включает режим с сегодняшнего дня, без долга. */
  const enable = (disc, today, goal) => ({ ...normalize(disc), on: true, goal: GOALS.includes(goal) ? goal : normalize(disc).goal, pending: null, since: today, upto: shiftKey(today, -1), debt: 0, peek: null, pass: 0 });
  const disable = (disc) => ({ ...normalize(disc), on: false, debt: 0, pending: null, pass: 0 });

  const goalOn = (disc, k) => (disc.pending && k >= disc.pending.from ? disc.pending.goal : disc.goal);

  /**
   * Подводит итоги всех прошедших дней, которые ещё не учтены: недобор нормы становится долгом на следующий день.
   * days — ответы по дням ({ 'YYYY-MM-DD': n }), today — сегодняшний ключ.
   */
  function settle(raw, days, today) {
    const disc = normalize(raw);
    if (!disc.on || !disc.since) return disc;
    const yesterday = shiftKey(today, -1);
    let k = disc.upto && disc.upto >= disc.since ? shiftKey(disc.upto, 1) : disc.since;
    let { debt } = disc;
    const hist = { ...disc.hist };
    for (let i = 0; k <= yesterday && i < MAX_SETTLE_DAYS; i += 1) {
      const goal = goalOn(disc, k);
      const target = goal + debt;
      hist[k] = target;
      debt = Math.min(goal * DEBT_CAP_FACTOR, Math.max(0, target - num(days[k])));
      k = shiftKey(k, 1);
    }
    const keep = Object.keys(hist).sort().slice(-HISTORY_DAYS);
    const promote = disc.pending && disc.pending.from <= today;
    return {
      ...disc,
      debt,
      upto: yesterday >= disc.since ? yesterday : disc.upto,
      hist: Object.fromEntries(keep.map((d) => [d, hist[d]])),
      goal: promote ? disc.pending.goal : disc.goal,
      pending: promote ? null : disc.pending,
    };
  }

  /** Повысить норму можно сразу, понизить — только с завтрашнего дня. */
  function setGoal(raw, goal, today) {
    const disc = normalize(raw);
    if (!GOALS.includes(goal)) return disc;
    if (goal >= disc.goal) return { ...disc, goal, pending: null };
    return { ...disc, pending: { goal, from: shiftKey(today, 1) } };
  }

  const peeksToday = (disc, today) => (disc.peek && disc.peek.day === today ? disc.peek.n : 0);
  const targetToday = (raw, today) => { const d = normalize(raw); return d.goal + d.debt + peeksToday(d, today) * PEEK_COST; };

  /** Справочник раньше нормы: +PEEK_COST к сегодняшней норме и свободный доступ до untilMs. */
  function peek(raw, today, untilMs) {
    const disc = normalize(raw);
    return { ...disc, peek: { day: today, n: peeksToday(disc, today) + 1 }, pass: num(untilMs) };
  }

  /** Сводка на сегодня. */
  function status(raw, days, today) {
    const disc = normalize(raw);
    const done = num(days[today]);
    const target = targetToday(disc, today);
    return { on: disc.on, done, target, left: Math.max(0, target - done), met: !disc.on || done >= target, debt: disc.debt, goal: disc.goal, peeks: peeksToday(disc, today) };
  }

  /** Оценка прошедшего дня для календаря: met / part / miss / off. */
  function dayMark(raw, days, k) {
    const disc = normalize(raw);
    const target = disc.hist[k];
    if (!target) return 'off';
    const done = num(days[k]);
    if (done >= target) return 'met';
    return done > 0 ? 'part' : 'miss';
  }

  const api = { GOALS, DEFAULT_GOAL, PEEK_COST, DEBT_CAP_FACTOR, normalize, enable, disable, settle, setGoal, peek, status, dayMark, targetToday, shiftKey, keyOf };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'object') window.DW_DISC = Object.freeze(api);
})();
