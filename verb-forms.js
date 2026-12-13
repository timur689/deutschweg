/* Формы глаголов из verbs.js: Präsens, Präteritum и Perfekt по лицам.
   Общие для тренажёра спряжения (practice.js) и «Моего плана» (autoplan.js). */
(() => {
  'use strict';

  const PRONOUNS = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'];
  const TENSES = { pres: 'Präsens', prat: 'Präteritum', perf: 'Perfekt' };
  const AUX = { hat: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'], ist: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'] };

  const VERBS = (window.DE_VERBS || []).map((s) => {
    const [inf, pres, prat, perf, ru, level] = s.split('|');
    return { inf, pres: pres.split(','), prat, perf, ru, level };
  });

  function pratForms(v) {
    const [head, ...rest] = v.prat.split(' ');
    const tail = rest.length ? ` ${rest.join(' ')}` : '';
    const weak = head.endsWith('e');
    const longDu = /[dtsßz]$/.test(head);
    const du = weak ? `${head}st` : `${head}${longDu ? 'est' : 'st'}`;
    const wir = weak ? `${head}n` : `${head}en`;
    const ihr = weak ? `${head}t` : `${head}${/[dt]$/.test(head) ? 'et' : 't'}`;
    return [head, du, head, wir, ihr, wir].map((f) => f + tail);
  }
  function perfForms(v) {
    const [aux, ...part] = v.perf.split(' ');
    return AUX[aux].map((a) => `${a} ${part.join(' ')}`);
  }
  const formsOf = (v, t) => (t === 'pres' ? v.pres : t === 'prat' ? pratForms(v) : perfForms(v));

  window.DW_VERBS = Object.freeze({ VERBS, PRONOUNS, TENSES, formsOf });
})();
