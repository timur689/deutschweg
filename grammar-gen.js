/* «Грамматика вперемешку»: генераторы заданий. Данные — grammar-data.js. Каждый генератор возвращает объект вопроса:
   { instr, text ('___' — пропуски), blanks: [{answers, show}], hint, choices?, explain, key }
   или для порядка слов: { kind: 'order', chunks, answer, punct, explain, key } */
(() => {
  'use strict';
  const G = window.DE_GRAMMAR_DATA;
  if (!G) return;
  const {
    NOUNS, MASS, CASE_NAME, CASE_RU, GEN_RU, DEF, EIN_END, ADJ_END, POSS, FRAMES, STRONG_FRAMES, ADJ_PERSON, ADJ_THING, ADJ_FOOD, VERBS, VERB_TYPE_RU, PERFEKT, HABEN, SEIN, PRAETERITUM, PRAET_END, PREP_ITEMS, CONTRACT, COLLOQUIAL, PRONOUNS, PRON_FRAMES, COMPARE, COMPARE_FRAMES, COMPARE_IRREG, WO_SUBJECTS, WO_VERBS, WO_MODALS, WO_TIME_NOW, WO_TIME_PAST, WO_MAIN,
  } = G;

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const chance = (p) => Math.random() < p;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const uniq = (arr) => [...new Set(arr)];
  const shuffle = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const CASES = ['nom', 'akk', 'dat'];
  const EIN_ENDINGS = ['', 'e', 'en', 'em', 'er'];
  const ADJ_ENDINGS = ['e', 'en', 'em', 'er', 'es'];
  // Лицо 0..5 → [местоимение, перевод]; перевод снимает путаницу sie / Sie в начале предложения
  const PERSON_LABEL = (p) => pick([
    [['ich', 'я']], [['du', 'ты']], [['er', 'он'], ['sie', 'она'], ['es', 'оно']],
    [['wir', 'мы']], [['ihr', 'вы']], [['sie', 'они'], ['Sie', 'Вы, вежл.']],
  ][p]);

  function einForm(stem, ending) {
    if (stem === 'euer' && ending) return `eur${ending}`;
    return stem + ending;
  }

  function nounForm(noun, c, num) {
    if (num === 'sg') return noun.de;
    if (c !== 'dat' || /[ns]$/.test(noun.pl)) return noun.pl;
    return `${noun.pl}n`;
  }

  // Если пропуск стоит в начале предложения — ответ с заглавной буквы
  function capIfStart(text, word) {
    return text.startsWith('___') ? cap(word) : word;
  }

  function pickFrame(c, noun, num, needKein) {
    const frames = FRAMES[c].filter((f) => {
      const whoOk = f.who === 'any' || (f.who === 'p') === noun.p;
      return whoOk && (!needKein || f.kein) && (num === 'sg' || c !== 'nom' || f.pl);
    });
    return pick(frames);
  }

  function frameText(frame, num) {
    return num === 'pl' && frame.pl ? frame.pl : frame.sg;
  }

  // ---------- 1. Артикли ----------
  function genArticle() {
    const type = pick(['def', 'def', 'ein', 'kein', 'poss', 'poss']);
    const num = type !== 'ein' && chance(0.3) ? 'pl' : 'sg';
    const c = pick(CASES);
    const noun = pick(NOUNS);
    const g = num === 'pl' ? 'pl' : noun.g;
    const frame = pickFrame(c, noun, num, type === 'kein');
    const text = frameText(frame, num).replace('{NP}', `___ ${nounForm(noun, c, num)}`);

    let art; let choices; let hint;
    if (type === 'def') {
      art = DEF[c][g];
      choices = ['der', 'die', 'das', 'den', 'dem'];
      hint = 'определённый артикль';
    } else {
      const poss = type === 'poss' ? pick(POSS) : null;
      const stem = poss ? poss.stem : type;
      art = einForm(stem, EIN_END[c][g]);
      choices = EIN_ENDINGS.map((e) => einForm(stem, e));
      hint = poss ? `${poss.ru} → ${stem}-` : (type === 'kein' ? 'отрицание kein-' : 'неопределённый артикль ein-');
    }
    const show = capIfStart(text, art);
    return {
      instr: 'Вставь артикль в правильной форме',
      text,
      blanks: [{ answers: [art], show }],
      hint: `${hint} · ${noun.de} — ${noun.ru}${num === 'pl' ? ' (мн. ч.)' : ''}`,
      choices: choices.map((ch) => capIfStart(text, ch)),
      explain: `<b>${CASE_NAME[c]}</b> (${CASE_RU[c]}) — ${frame.why}. ${cap(GEN_RU[g])} → <b>${show}</b>.`,
      key: `art-${type}-${c}-${noun.de}-${num}`,
    };
  }

  // ---------- 2. Окончания прилагательных ----------
  const DECL_RU = {
    weak: 'После der/die/das, dieser… (слабое склонение): почти везде -en, кроме Nom. ед. ч. и Akk. f/n (-e).',
    mixed: 'После ein/kein/mein… (смешанное склонение): где у артикля нет окончания, его «берёт» прилагательное (-er, -es).',
    strong: 'Без артикля (сильное склонение): прилагательное получает окончание определённого артикля (der → -er, dem → -em…).',
  };

  function adjNounPhrase(decl, c, noun, num) {
    const g = num === 'pl' ? 'pl' : noun.g;
    const nf = nounForm(noun, c, num);
    if (decl === 'weak') {
      const art = chance(0.7) ? DEF[c][g] : `dies${ADJ_END.strong[c][g]}`;
      return `${art} ___ ${nf}`;
    }
    const type = num === 'pl' ? pick(['kein', 'poss']) : pick(['ein', 'kein', 'poss']);
    const stem = type === 'poss' ? pick(POSS).stem : type;
    return `${einForm(stem, EIN_END[c][g])} ___ ${nf}`;
  }

  function genAdjective() {
    const decl = pick(['weak', 'mixed', 'strong']);
    const c = pick(CASES);
    let text; let g; let adj; let why; let gloss;

    if (decl === 'strong') {
      const useMass = chance(0.5);
      const noun = useMass ? pick(MASS) : pick(NOUNS);
      const num = useMass ? 'sg' : 'pl';
      g = useMass ? noun.g : 'pl';
      const frame = STRONG_FRAMES[useMass ? 'mass' : 'pl'][c];
      adj = useMass ? pick(ADJ_FOOD) : pick(noun.p ? ADJ_PERSON : ADJ_THING);
      text = frame.s.replace('{NP}', `___ ${useMass ? noun.de : nounForm(noun, c, num)}`);
      why = frame.why;
      gloss = `${noun.de} — ${noun.ru}`;
    } else {
      const noun = pick(NOUNS);
      const num = chance(0.3) ? 'pl' : 'sg';
      g = num === 'pl' ? 'pl' : noun.g;
      const frame = pickFrame(c, noun, num, false);
      let np = adjNounPhrase(decl, c, noun, num);
      if (frameText(frame, num).startsWith('{NP}')) np = cap(np);
      text = frameText(frame, num).replace('{NP}', np);
      adj = pick(noun.p ? ADJ_PERSON : ADJ_THING);
      why = frame.why;
      gloss = `${noun.de} — ${noun.ru}`;
    }
    const end = ADJ_END[decl][c][g];
    const answer = adj + end;
    const show = capIfStart(text, answer);
    return {
      instr: 'Вставь прилагательное с правильным окончанием',
      text,
      blanks: [{ answers: [answer], show }],
      hint: `${adj} · ${gloss}`,
      choices: ADJ_ENDINGS.map((e) => capIfStart(text, adj + e)),
      explain: `${DECL_RU[decl]}<br><b>${CASE_NAME[c]}</b> (${why}), ${GEN_RU[g]} → <b>-${end}</b>.`,
      key: `adj-${decl}-${c}-${g}-${adj}-${text}`,
    };
  }

  // ---------- 3. Предлоги ----------
  function combinePrep(p, art) {
    const plain = `${p} ${art}`;
    return CONTRACT[plain] || plain;
  }

  function acceptedPrep(p, art) {
    const plain = `${p} ${art}`;
    return uniq([combinePrep(p, art), plain, COLLOQUIAL[plain]].filter(Boolean));
  }

  function genPreposition() {
    const item = pick(PREP_ITEMS);
    const [word, g] = pick(item.set);
    const art = DEF[item.c][g];
    const other = item.c === 'akk' ? 'dat' : 'akk';
    const text = item.s.replace('{PP}', `___ ${word}`);
    const show = combinePrep(item.p, art);
    const distractors = ['m', 'f', 'n'].filter((x) => x !== g).map((x) => combinePrep(item.p, DEF[item.c][x]));
    return {
      instr: 'Вставь предлог + артикль (с слиянием, если нужно)',
      text,
      blanks: [{ answers: acceptedPrep(item.p, art), show }],
      hint: `предлог: ${item.p} · ${word} (${DEF.nom[g]})`,
      choices: shuffle(uniq([show, combinePrep(item.p, DEF[other][g]), ...distractors])).slice(0, 4),
      explain: `${item.rule} ${word} — ${DEF.nom[g]}, ${CASE_NAME[item.c]} → <b>${show}</b>.`,
      key: `prep-${item.p}-${item.c}-${word}`,
    };
  }

  // ---------- 4. Местоимения ----------
  function genPronoun() {
    const frame = pick(PRON_FRAMES);
    const pron = pick(PRONOUNS);
    const answer = pron[frame.c];
    const show = capIfStart(frame.s, answer);
    const label = pron.note ? `${pron.nom} — ${pron.note}` : pron.nom;
    return {
      instr: 'Поставь местоимение в нужный падеж',
      text: frame.s,
      blanks: [{ answers: [answer], show }],
      hint: label,
      choices: uniq([pron.nom, pron.akk, pron.dat, pick(PRONOUNS)[frame.c]]).map((x) => capIfStart(frame.s, x)),
      explain: `${frame.why} → ${CASE_NAME[frame.c]}: ${pron.nom} → <b>${answer}</b> (${pron.nom} / ${pron.akk} / ${pron.dat}).`,
      key: `pron-${frame.s}-${pron.nom}-${pron.note || ''}`,
    };
  }

  // ---------- 5. Präsens ----------
  function genPresent() {
    const verb = pick(VERBS);
    const person = Math.floor(Math.random() * 6);
    const [pron, ru] = PERSON_LABEL(person);
    const answer = verb.forms[person];
    return {
      instr: 'Проспрягай глагол в Präsens',
      text: `${cap(pron)} ___.`,
      blanks: [{ answers: [answer], show: answer }],
      hint: `${pron} = ${ru} · ${verb.inf} — ${verb.ru}`,
      explain: `${VERB_TYPE_RU[verb.type]}<br>${verb.inf}: ${verb.forms.join(', ')}.`,
      key: `praes-${verb.inf}-${person}`,
    };
  }

  // ---------- 6. Perfekt ----------
  const PERF_SUBJECTS = [
    { de: 'ich', p: 0 }, { de: 'du', p: 1 }, { de: 'er', p: 2 }, { de: 'sie', p: 2, ru: 'она' }, { de: 'wir', p: 3 },
    { de: 'ihr', p: 4 }, { de: 'sie', p: 5, ru: 'они' }, { de: 'mein Bruder', p: 2 }, { de: 'meine Eltern', p: 5 }, { de: 'Anna', p: 2 },
  ];
  const SEPARABLE = ['auf', 'ein', 'an', 'fern', 'um'];

  function participleRule(v) {
    if (v.inf.endsWith('ieren')) return 'Глаголы на -ieren: без ge- (studiert).';
    if (/^(be|ver|ent|er|zer|emp)/.test(v.inf)) return 'Неотделяемая приставка (be-, ver-…): без ge-.';
    if (SEPARABLE.some((s) => v.inf.startsWith(s))) return 'Отделяемая приставка: ge- встаёт после неё (auf<b>ge</b>standen).';
    return v.part.endsWith('t') ? 'Слабый глагол: ge- + основа + -t.' : 'Сильный глагол: ge- + основа + -en (часто с изменением корня).';
  }

  function genPerfekt() {
    const v = pick(PERFEKT);
    const subj = pick(PERF_SUBJECTS);
    const auxForm = (v.aux === 'h' ? HABEN : SEIN)[subj.p];
    const time = pick(['gestern', 'letzte Woche', 'am Wochenende']);
    const text = `${cap(subj.de)} ___ ${time} ${v.obj} ___.`;
    const auxRule = v.aux === 'h'
      ? 'Вспомогательный <b>haben</b> — большинство глаголов.'
      : 'Вспомогательный <b>sein</b> — движение или смена состояния (fahren, aufstehen, werden…), а также sein и bleiben.';
    return {
      instr: 'Поставь в Perfekt: вспомогательный глагол + Partizip II',
      text,
      blanks: [{ answers: [auxForm], show: auxForm }, { answers: [v.part], show: v.part }],
      hint: subj.ru ? `${subj.de} = ${subj.ru} · ${v.inf}` : v.inf,
      explain: `${auxRule}<br>${participleRule(v)} ${v.inf} → <b>${v.part}</b>.`,
      key: `perf-${v.inf}-${subj.de}-${subj.p}`,
    };
  }

  // ---------- 7. Präteritum ----------
  function genPraeteritum() {
    const v = pick(PRAETERITUM);
    const person = Math.floor(Math.random() * 6);
    const [pron, ru] = PERSON_LABEL(person);
    const forms = PRAET_END[v.type].map((e) => v.stem + e);
    const answer = forms[person];
    const rule = v.type === 'w'
      ? 'Окончания -e, -est, -e, -en, -et, -en (как у слабых глаголов: -te-).'
      : 'Сильный глагол: у ich и er/sie/es окончания нет; du -st, wir/sie -en, ihr -t.';
    return {
      instr: 'Поставь глагол в Präteritum',
      text: `${cap(pron)} ___.`,
      blanks: [{ answers: [answer], show: answer }],
      hint: `${pron} = ${ru} · ${v.inf} → Präteritum`,
      explain: `${rule}<br>${v.inf}: ${forms.join(', ')}.`,
      key: `praet-${v.inf}-${person}`,
    };
  }

  // ---------- 8. Порядок слов ----------
  const finite = (v, p) => v.forms[p];
  const joinedFinite = (v, p) => (v.sep ? v.sep + v.forms[p] : v.forms[p]);
  const auxOf = (v, p) => (v.aux === 'h' ? HABEN : SEIN)[p];

  const WO_PATTERNS = [
    {
      id: 'inv',
      rule: 'Если на первом месте обстоятельство времени, глагол остаётся на <b>2-м месте</b>, а подлежащее идёт после него (инверсия).',
      build: (v, s) => [pick(WO_TIME_NOW), finite(v, s.p), s.de, v.obj, v.sep].filter(Boolean),
    },
    {
      id: 'question',
      rule: 'Вопрос без вопросительного слова: глагол на <b>1-м месте</b>.',
      punct: '?',
      build: (v, s) => [cap(finite(v, s.p)), s.de, v.obj, v.sep].filter(Boolean),
    },
    {
      id: 'modal',
      rule: 'Модальный глагол на 2-м месте, инфинитив — в <b>самом конце</b> (рамочная конструкция).',
      build: (v, s) => {
        const m = pick(WO_MODALS);
        return [cap(s.de), m.forms[s.p], v.obj, v.inf];
      },
    },
    {
      id: 'perf',
      rule: 'Perfekt: haben/sein на 2-м месте, Partizip II — в <b>конце</b>.',
      build: (v, s) => [pick(WO_TIME_PAST), auxOf(v, s.p), s.de, v.obj, v.part],
    },
    {
      id: 'sub',
      rule: 'В придаточном (dass, ob, weil) спрягаемый глагол уходит в <b>самый конец</b>; отделяемая приставка снова пишется слитно.',
      build: (v, s) => {
        const m = pick(WO_MAIN);
        return [m.main, m.conj, s.de, v.obj, joinedFinite(v, s.p)];
      },
    },
    {
      id: 'sub-modal',
      rule: 'Придаточное с модальным глаголом: инфинитив, а за ним спрягаемый модальный — в конце.',
      build: (v, s) => {
        const m = pick(WO_MAIN);
        const mod = pick(WO_MODALS);
        return [m.main, m.conj, s.de, v.obj, v.inf, mod.forms[s.p]];
      },
    },
    {
      id: 'sub-perf',
      rule: 'Придаточное в Perfekt: Partizip II, а за ним haben/sein — в самом конце.',
      build: (v, s) => {
        const m = pick(WO_MAIN);
        return [m.main, m.conj, s.de, v.obj, v.part, auxOf(v, s.p)];
      },
    },
  ];

  function genWordOrder() {
    const pattern = pick(WO_PATTERNS);
    const v = pick(WO_VERBS);
    const s = pick(WO_SUBJECTS);
    const chunks = pattern.build(v, s);
    const punct = pattern.punct || '.';
    return {
      kind: 'order',
      instr: 'Составь предложение: нажимай на слова по порядку',
      chunks,
      answer: chunks.join(' '),
      punct,
      explain: pattern.rule,
      key: `order-${chunks.join(' ')}`,
    };
  }

  // ---------- 9. Степени сравнения ----------
  function genCompare() {
    const a = pick(COMPARE);
    const sup = chance(0.5);
    const text = COMPARE_FRAMES[a.frame][sup ? 1 : 0];
    const answer = sup ? a.sup : a.komp;
    const irregular = COMPARE_IRREG.includes(a.pos);
    const rule = sup
      ? 'Superlativ: am + прилагательное + -sten (после -t, -z, -ß, -d: -esten).'
      : 'Komparativ: прилагательное + -er; короткие часто с умлаутом (alt → älter).';
    return {
      instr: sup ? 'Поставь в Superlativ' : 'Поставь в Komparativ',
      text,
      blanks: [{ answers: [answer], show: answer }],
      hint: a.pos,
      explain: `${rule}${irregular ? ' <b>Исключение!</b>' : ''} ${a.pos} → ${a.komp} → am ${a.sup}.`,
      key: `komp-${a.pos}-${sup}`,
    };
  }

  // ---------- 10. Род ----------
  function genGenus() {
    const noun = pick(NOUNS);
    const art = DEF.nom[noun.g];
    return {
      instr: 'Выбери артикль (род существительного)',
      text: `___ ${noun.de}`,
      blanks: [{ answers: [art], show: cap(art) }],
      hint: noun.ru,
      choices: ['Der', 'Die', 'Das'],
      explain: `${noun.de} — ${GEN_RU[noun.g]}: <b>${art} ${noun.de}</b>, мн. ч.: die ${noun.pl}.`,
      key: `genus-${noun.de}`,
    };
  }

  // ---------- 11. Множественное число ----------
  function pluralRule(noun) {
    if (noun.pl === noun.de) return 'Без изменений (часто у слов на -er, -el, -en, -chen).';
    if (noun.pl.endsWith('s')) return 'Окончание -s — обычно у заимствованных слов и слов на гласную.';
    if (noun.pl.endsWith('innen')) return 'Слова на -in → -innen.';
    if (noun.pl.endsWith('er')) return 'Окончание -er (часто с умлаутом) — типично для среднего рода.';
    if (noun.pl.endsWith('n')) return 'Окончание -(e)n — типично для женского рода.';
    return 'Окончание -e (часто с умлаутом) — типично для мужского рода.';
  }

  function genPlural() {
    const noun = pick(NOUNS);
    return {
      instr: 'Напиши форму множественного числа',
      text: `${cap(DEF.nom[noun.g])} ${noun.de} → die ___`,
      blanks: [{ answers: [noun.pl], show: noun.pl }],
      hint: noun.ru,
      explain: `${pluralRule(noun)} ${DEF.nom[noun.g]} ${noun.de} → <b>die ${noun.pl}</b>.`,
      key: `plural-${noun.de}`,
    };
  }

  const TOPICS = Object.freeze([
    { id: 'art', name: 'Артикли и падежи', gen: genArticle },
    { id: 'adj', name: 'Окончания прилагательных', gen: genAdjective },
    { id: 'prep', name: 'Предлоги + падеж', gen: genPreposition },
    { id: 'pron', name: 'Местоимения: mich / mir', gen: genPronoun },
    { id: 'praes', name: 'Präsens', gen: genPresent },
    { id: 'perf', name: 'Perfekt', gen: genPerfekt },
    { id: 'praet', name: 'Präteritum', gen: genPraeteritum },
    { id: 'order', name: 'Порядок слов', gen: genWordOrder },
    { id: 'komp', name: 'Komparativ / Superlativ', gen: genCompare },
    { id: 'genus', name: 'Род: der / die / das', gen: genGenus },
    { id: 'plural', name: 'Множественное число', gen: genPlural },
  ]);

  window.DE_GRAMMAR = Object.freeze({ TOPICS, shuffle, pick });
})();
