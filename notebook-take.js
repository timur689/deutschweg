/* Кнопка «В тетрадь» рядом со словами и фразами по всему приложению (D.noteBtn в app.js).
   Меняет только сами кнопки, без перерисовки экрана: в упражнениях не пропадает набранный ответ. */
(() => {
  'use strict';
  const D = window.DW;
  const N = window.DW_NB;
  const NOTE = window.DW_NOTE;
  if (!D || !N || !NOTE) return;
  const { esc } = D;

  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10.5A1.5 1.5 0 0 1 19 4.5v15a1.5 1.5 0 0 1-1.5 1.5H7zM4.5 8H7M4.5 12H7M4.5 16H7"/><path d="M13 9v6M10 12h6"/></svg>';
  const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10.5A1.5 1.5 0 0 1 19 4.5v15a1.5 1.5 0 0 1-1.5 1.5H7zM4.5 8H7M4.5 12H7M4.5 16H7"/><path d="m10 12.2 2 2 3.8-4.2"/></svg>';
  const label = (de, on) => (on ? `Убрать из тетради: ${de}` : `Записать в тетрадь: ${de}`);

  /* Тетрадь читается один раз на отрисовку: в словаре таких кнопок больше тысячи. */
  let cache = { raw: null, keys: new Set() };
  const keyOf = (de) => String(de || '').toLowerCase().replace(/^sich\s+/, '').trim();
  function taken() {
    const raw = D.getExt('nb');
    if (raw !== cache.raw) cache = { raw, keys: new Set(NOTE.load().items.map((it) => keyOf(it.de))) };
    return cache.keys;
  }

  function btn(de, ru) {
    const on = taken().has(keyOf(de));
    return `<button type="button" class="icon-btn nb-take" data-act="nb-take" data-de="${esc(de)}" data-ru="${esc(ru || '')}" aria-pressed="${on}" aria-label="${esc(label(de, on))}" title="${on ? 'Уже в тетради' : 'В тетрадь'}">${on ? ICON_ON : ICON}</button>`;
  }
  function refresh() {
    document.querySelectorAll('[data-act="nb-take"]').forEach((el) => {
      const on = taken().has(keyOf(el.dataset.de));
      if (el.getAttribute('aria-pressed') === String(on)) return;
      el.setAttribute('aria-pressed', String(on));
      el.setAttribute('aria-label', label(el.dataset.de, on));
      el.title = on ? 'Уже в тетради' : 'В тетрадь';
      el.innerHTML = on ? ICON_ON : ICON;
    });
  }

  /** Глагол записываем со всеми известными формами, существительное — с множественным числом, остальное — как фразу. */
  function entryFor(de, ru) {
    if (NOTE.VERB_BY[de]) return { ...NOTE.VERB_BY[de], k: 'verb' };
    const t = ((window.DW_VERBS || {}).VERBS || []).find((v) => v.inf === de);
    if (t) return { k: 'verb', de, er: t.pres[2], prat: t.prat, perf: t.perf, ru: t.ru };
    const w = D.WORD[de];
    if (w && w.pos === 'verb') return { ...N.fromCourseWord(w), k: 'verb' };
    const plural = w && w.art && w.pl && w.pl !== '-' ? (w.pl === 'Pl' ? 'только мн. ч.' : `мн. ч.: die ${w.pl}`) : '';
    return { k: 'note', de, ru: w ? w.ru : ru, note: plural };
  }
  function toggle(el) {
    const { de, ru } = el.dataset;
    const nb = NOTE.load();
    const item = N.findEntry(nb, de);
    if (item) {
      NOTE.save(N.remove(nb, item.id));
      NOTE.showUndo(item, refresh);
    } else {
      NOTE.hideUndo();
      NOTE.save(N.add(nb, entryFor(de, ru), Date.now()));
    }
    refresh();
  }

  window.DW_TAKE = Object.freeze({ btn });
  D.register({ actions: { 'nb-take': toggle } });
})();
