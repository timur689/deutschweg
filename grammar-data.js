/* «Грамматика вперемешку»: словарь и грамматические таблицы для генератора заданий (grammar-gen.js).
   Все задания собираются из этих списков, поэтому новое слово сразу даёт десятки новых вариантов. */
(() => {
  'use strict';
  // Существительные: [слово, род, мн. число, перевод, человек?]
  const NOUNS = [
    ['Mann', 'm', 'Männer', 'мужчина', 1], ['Hund', 'm', 'Hunde', 'собака', 0],
    ['Tisch', 'm', 'Tische', 'стол', 0], ['Stuhl', 'm', 'Stühle', 'стул', 0],
    ['Lehrer', 'm', 'Lehrer', 'учитель', 1], ['Freund', 'm', 'Freunde', 'друг', 1],
    ['Bruder', 'm', 'Brüder', 'брат', 1], ['Apfel', 'm', 'Äpfel', 'яблоко', 0],
    ['Computer', 'm', 'Computer', 'компьютер', 0], ['Garten', 'm', 'Gärten', 'сад', 0],
    ['Schlüssel', 'm', 'Schlüssel', 'ключ', 0], ['Brief', 'm', 'Briefe', 'письмо', 0],
    ['Schrank', 'm', 'Schränke', 'шкаф', 0], ['Arzt', 'm', 'Ärzte', 'врач', 1],
    ['Nachbar', 'm', 'Nachbarn', 'сосед', 1], ['Koffer', 'm', 'Koffer', 'чемодан', 0],
    ['Frau', 'f', 'Frauen', 'женщина', 1], ['Katze', 'f', 'Katzen', 'кошка', 0],
    ['Lampe', 'f', 'Lampen', 'лампа', 0], ['Tür', 'f', 'Türen', 'дверь', 0],
    ['Schwester', 'f', 'Schwestern', 'сестра', 1], ['Lehrerin', 'f', 'Lehrerinnen', 'учительница', 1],
    ['Freundin', 'f', 'Freundinnen', 'подруга', 1], ['Stadt', 'f', 'Städte', 'город', 0],
    ['Tasche', 'f', 'Taschen', 'сумка', 0], ['Blume', 'f', 'Blumen', 'цветок', 0],
    ['Zeitung', 'f', 'Zeitungen', 'газета', 0], ['Wohnung', 'f', 'Wohnungen', 'квартира', 0],
    ['Mutter', 'f', 'Mütter', 'мать', 1], ['Uhr', 'f', 'Uhren', 'часы', 0],
    ['Jacke', 'f', 'Jacken', 'куртка', 0], ['Kollegin', 'f', 'Kolleginnen', 'коллега (ж)', 1],
    ['Kind', 'n', 'Kinder', 'ребёнок', 1], ['Buch', 'n', 'Bücher', 'книга', 0],
    ['Auto', 'n', 'Autos', 'машина', 0], ['Haus', 'n', 'Häuser', 'дом', 0],
    ['Fenster', 'n', 'Fenster', 'окно', 0], ['Bett', 'n', 'Betten', 'кровать', 0],
    ['Handy', 'n', 'Handys', 'мобильник', 0], ['Fahrrad', 'n', 'Fahrräder', 'велосипед', 0],
    ['Zimmer', 'n', 'Zimmer', 'комната', 0], ['Geschenk', 'n', 'Geschenke', 'подарок', 0],
    ['Mädchen', 'n', 'Mädchen', 'девочка', 1], ['Bild', 'n', 'Bilder', 'картина', 0],
    ['Glas', 'n', 'Gläser', 'стакан', 0], ['Heft', 'n', 'Hefte', 'тетрадь', 0],
  ].map(([de, g, pl, ru, p]) => ({ de, g, pl, ru, p: Boolean(p) }));

  // Неисчисляемые (для сильного склонения в ед. числе)
  const MASS = [
    ['Kaffee', 'm', 'кофе'], ['Tee', 'm', 'чай'], ['Wein', 'm', 'вино'], ['Saft', 'm', 'сок'],
    ['Käse', 'm', 'сыр'], ['Kuchen', 'm', 'пирог'], ['Milch', 'f', 'молоко'], ['Suppe', 'f', 'суп'],
    ['Schokolade', 'f', 'шоколад'], ['Butter', 'f', 'масло'], ['Wasser', 'n', 'вода'],
    ['Bier', 'n', 'пиво'], ['Brot', 'n', 'хлеб'], ['Obst', 'n', 'фрукты'],
  ].map(([de, g, ru]) => ({ de, g, ru }));

  const CASE_NAME = { nom: 'Nominativ', akk: 'Akkusativ', dat: 'Dativ' };
  const CASE_RU = { nom: 'именительный', akk: 'винительный', dat: 'дательный' };
  const GEN_RU = { m: 'мужской род', f: 'женский род', n: 'средний род', pl: 'множественное число' };

  const DEF = {
    nom: { m: 'der', f: 'die', n: 'das', pl: 'die' },
    akk: { m: 'den', f: 'die', n: 'das', pl: 'die' },
    dat: { m: 'dem', f: 'der', n: 'dem', pl: 'den' },
  };
  // Окончания ein-слов (ein, kein, mein …)
  const EIN_END = {
    nom: { m: '', f: 'e', n: '', pl: 'e' },
    akk: { m: 'en', f: 'e', n: '', pl: 'e' },
    dat: { m: 'em', f: 'er', n: 'em', pl: 'en' },
  };
  const ADJ_END = {
    weak: {
      nom: { m: 'e', f: 'e', n: 'e', pl: 'en' },
      akk: { m: 'en', f: 'e', n: 'e', pl: 'en' },
      dat: { m: 'en', f: 'en', n: 'en', pl: 'en' },
    },
    mixed: {
      nom: { m: 'er', f: 'e', n: 'es', pl: 'en' },
      akk: { m: 'en', f: 'e', n: 'es', pl: 'en' },
      dat: { m: 'en', f: 'en', n: 'en', pl: 'en' },
    },
    strong: {
      nom: { m: 'er', f: 'e', n: 'es', pl: 'e' },
      akk: { m: 'en', f: 'e', n: 'es', pl: 'e' },
      dat: { m: 'em', f: 'er', n: 'em', pl: 'en' },
    },
  };

  const POSS = [
    { stem: 'mein', ru: 'мой' }, { stem: 'dein', ru: 'твой' }, { stem: 'sein', ru: 'его' },
    { stem: 'ihr', ru: 'её' }, { stem: 'unser', ru: 'наш' }, { stem: 'euer', ru: 'ваш' },
    { stem: 'Ihr', ru: 'Ваш (вежл.)' },
  ];

  // Рамки предложений. who: any | p (люди) | t (предметы); kein: подходит для kein
  const FRAMES = {
    nom: [
      { who: 'any', sg: 'Wo ist {NP}?', pl: 'Wo sind {NP}?', why: 'подлежащее (кто? что?)' },
      { who: 'any', sg: 'Das ist {NP}.', pl: 'Das sind {NP}.', why: 'после «Das ist / Das sind»', kein: 1 },
      { who: 'any', sg: '{NP} ist hier.', pl: '{NP} sind hier.', why: 'подлежащее (кто? что?)' },
      { who: 'p', sg: '{NP} kommt heute.', pl: '{NP} kommen heute.', why: 'подлежащее (кто?)' },
    ],
    akk: [
      { who: 'any', sg: 'Ich sehe {NP}.', why: 'sehen + Akkusativ (кого? что?)', kein: 1 },
      { who: 't', sg: 'Ich brauche {NP}.', why: 'brauchen + Akkusativ' },
      { who: 't', sg: 'Wir kaufen {NP}.', why: 'kaufen + Akkusativ' },
      { who: 't', sg: 'Hast du {NP}?', why: 'haben + Akkusativ', kein: 1 },
      { who: 'p', sg: 'Ich kenne {NP}.', why: 'kennen + Akkusativ', kein: 1 },
      { who: 'p', sg: 'Wir besuchen {NP}.', why: 'besuchen + Akkusativ' },
      { who: 'any', sg: 'Ich warte auf {NP}.', why: 'warten auf + Akkusativ' },
    ],
    dat: [
      { who: 'p', sg: 'Ich helfe {NP}.', why: 'helfen + Dativ (кому?)', kein: 1 },
      { who: 'p', sg: 'Wir danken {NP}.', why: 'danken + Dativ' },
      { who: 'p', sg: 'Das Handy gehört {NP}.', why: 'gehören + Dativ' },
      { who: 'p', sg: 'Ich gebe {NP} ein Geschenk.', why: 'geben — кому? → Dativ' },
      { who: 't', sg: 'Was machst du mit {NP}?', why: 'mit всегда + Dativ' },
      { who: 't', sg: 'Ich stehe neben {NP}.', why: 'neben + где? → Dativ' },
      { who: 'any', sg: 'Ich arbeite nie mit {NP}.', why: 'mit всегда + Dativ', kein: 1 },
    ],
  };

  const STRONG_FRAMES = {
    mass: {
      nom: { s: 'Hier ist {NP}.', why: 'подлежащее' },
      akk: { s: 'Ich mag {NP}.', why: 'mögen + Akkusativ' },
      dat: { s: 'Ich koche mit {NP}.', why: 'mit + Dativ' },
    },
    pl: {
      nom: { s: 'Hier sind {NP}.', why: 'подлежащее' },
      akk: { s: 'Ich sehe {NP}.', why: 'sehen + Akkusativ' },
      dat: { s: 'Ich spreche oft mit {NP}.', why: 'mit + Dativ' },
    },
  };

  const ADJ_PERSON = ['nett', 'jung', 'alt', 'neu', 'lustig', 'freundlich', 'klug'];
  const ADJ_THING = ['neu', 'alt', 'klein', 'groß', 'schön', 'schwarz', 'weiß'];
  const ADJ_FOOD = ['frisch', 'kalt', 'warm', 'gut', 'süß', 'billig', 'heiß', 'lecker'];

  // Präsens: формы ich|du|er|wir|ihr|sie; тип для объяснения
  const VERBS = [
    ['machen', 'делать', 'mache|machst|macht|machen|macht|machen', 'reg'],
    ['spielen', 'играть', 'spiele|spielst|spielt|spielen|spielt|spielen', 'reg'],
    ['wohnen', 'жить', 'wohne|wohnst|wohnt|wohnen|wohnt|wohnen', 'reg'],
    ['lernen', 'учить', 'lerne|lernst|lernt|lernen|lernt|lernen', 'reg'],
    ['kaufen', 'покупать', 'kaufe|kaufst|kauft|kaufen|kauft|kaufen', 'reg'],
    ['fragen', 'спрашивать', 'frage|fragst|fragt|fragen|fragt|fragen', 'reg'],
    ['arbeiten', 'работать', 'arbeite|arbeitest|arbeitet|arbeiten|arbeitet|arbeiten', 'ins'],
    ['finden', 'находить', 'finde|findest|findet|finden|findet|finden', 'ins'],
    ['warten', 'ждать', 'warte|wartest|wartet|warten|wartet|warten', 'ins'],
    ['öffnen', 'открывать', 'öffne|öffnest|öffnet|öffnen|öffnet|öffnen', 'ins'],
    ['tanzen', 'танцевать', 'tanze|tanzt|tanzt|tanzen|tanzt|tanzen', 'sss'],
    ['heißen', 'зваться', 'heiße|heißt|heißt|heißen|heißt|heißen', 'sss'],
    ['reisen', 'путешествовать', 'reise|reist|reist|reisen|reist|reisen', 'sss'],
    ['fahren', 'ехать', 'fahre|fährst|fährt|fahren|fahrt|fahren', 'aä'],
    ['schlafen', 'спать', 'schlafe|schläfst|schläft|schlafen|schlaft|schlafen', 'aä'],
    ['laufen', 'бегать', 'laufe|läufst|läuft|laufen|lauft|laufen', 'aä'],
    ['tragen', 'носить', 'trage|trägst|trägt|tragen|tragt|tragen', 'aä'],
    ['waschen', 'мыть', 'wasche|wäschst|wäscht|waschen|wascht|waschen', 'aä'],
    ['lesen', 'читать', 'lese|liest|liest|lesen|lest|lesen', 'ei'],
    ['sehen', 'видеть', 'sehe|siehst|sieht|sehen|seht|sehen', 'ei'],
    ['essen', 'есть', 'esse|isst|isst|essen|esst|essen', 'ei'],
    ['geben', 'давать', 'gebe|gibst|gibt|geben|gebt|geben', 'ei'],
    ['sprechen', 'говорить', 'spreche|sprichst|spricht|sprechen|sprecht|sprechen', 'ei'],
    ['nehmen', 'брать', 'nehme|nimmst|nimmt|nehmen|nehmt|nehmen', 'ei'],
    ['helfen', 'помогать', 'helfe|hilfst|hilft|helfen|helft|helfen', 'ei'],
    ['treffen', 'встречать', 'treffe|triffst|trifft|treffen|trefft|treffen', 'ei'],
    ['vergessen', 'забывать', 'vergesse|vergisst|vergisst|vergessen|vergesst|vergessen', 'ei'],
    ['sein', 'быть', 'bin|bist|ist|sind|seid|sind', 'irr'],
    ['haben', 'иметь', 'habe|hast|hat|haben|habt|haben', 'irr'],
    ['werden', 'становиться', 'werde|wirst|wird|werden|werdet|werden', 'irr'],
    ['wissen', 'знать', 'weiß|weißt|weiß|wissen|wisst|wissen', 'irr'],
    ['können', 'мочь', 'kann|kannst|kann|können|könnt|können', 'mod'],
    ['müssen', 'быть должным', 'muss|musst|muss|müssen|müsst|müssen', 'mod'],
    ['wollen', 'хотеть', 'will|willst|will|wollen|wollt|wollen', 'mod'],
    ['dürfen', 'иметь право', 'darf|darfst|darf|dürfen|dürft|dürfen', 'mod'],
    ['sollen', 'быть должным (по указанию)', 'soll|sollst|soll|sollen|sollt|sollen', 'mod'],
    ['mögen', 'любить, нравиться', 'mag|magst|mag|mögen|mögt|mögen', 'mod'],
    ['möchten', 'хотел бы', 'möchte|möchtest|möchte|möchten|möchtet|möchten', 'reg'],
    ['aufstehen', 'вставать', 'stehe auf|stehst auf|steht auf|stehen auf|steht auf|stehen auf', 'sep'],
    ['einkaufen', 'делать покупки', 'kaufe ein|kaufst ein|kauft ein|kaufen ein|kauft ein|kaufen ein', 'sep'],
    ['anrufen', 'звонить', 'rufe an|rufst an|ruft an|rufen an|ruft an|rufen an', 'sep'],
    ['fernsehen', 'смотреть ТВ', 'sehe fern|siehst fern|sieht fern|sehen fern|seht fern|sehen fern', 'sep'],
  ].map(([inf, ru, forms, type]) => ({ inf, ru, forms: forms.split('|'), type }));

  const VERB_TYPE_RU = {
    reg: 'Правильный глагол: основа + -e, -st, -t, -en, -t, -en.',
    ins: 'Основа на -t/-d (или согласный + n): вставляется -e-: du arbeit<b>e</b>st, er arbeit<b>e</b>t.',
    sss: 'Основа на -s/-ß/-z: у du только -t (du tanzt, du heißt).',
    'aä': 'Сильный глагол a → ä, но только у du и er/sie/es.',
    ei: 'Сильный глагол e → i/ie, только у du и er/sie/es.',
    irr: 'Неправильный глагол — формы нужно запомнить.',
    mod: 'Модальный глагол: у ich и er/sie/es нет окончания и меняется корень (кроме sollen).',
    sep: 'Отделяемая приставка уходит в конец предложения.',
  };

  // Perfekt: [инфинитив, вспом. глагол h/s, Partizip II, дополнение]
  const PERFEKT = [
    ['machen', 'h', 'gemacht', 'Hausaufgaben'], ['spielen', 'h', 'gespielt', 'Fußball'],
    ['kaufen', 'h', 'gekauft', 'Brot'], ['arbeiten', 'h', 'gearbeitet', 'viel'],
    ['lernen', 'h', 'gelernt', 'Deutsch'], ['kochen', 'h', 'gekocht', 'Suppe'],
    ['hören', 'h', 'gehört', 'Musik'], ['lesen', 'h', 'gelesen', 'ein Buch'],
    ['sehen', 'h', 'gesehen', 'einen Film'], ['essen', 'h', 'gegessen', 'Pizza'],
    ['trinken', 'h', 'getrunken', 'Kaffee'], ['schreiben', 'h', 'geschrieben', 'einen Brief'],
    ['sprechen', 'h', 'gesprochen', 'mit Anna'], ['nehmen', 'h', 'genommen', 'den Bus'],
    ['finden', 'h', 'gefunden', 'den Schlüssel'], ['helfen', 'h', 'geholfen', 'der Oma'],
    ['schlafen', 'h', 'geschlafen', 'lange'], ['treffen', 'h', 'getroffen', 'Freunde'],
    ['einkaufen', 'h', 'eingekauft', 'im Supermarkt'], ['anrufen', 'h', 'angerufen', 'die Oma'],
    ['fernsehen', 'h', 'ferngesehen', 'zu Hause'], ['besuchen', 'h', 'besucht', 'das Museum'],
    ['verstehen', 'h', 'verstanden', 'alles'], ['vergessen', 'h', 'vergessen', 'den Termin'],
    ['bekommen', 'h', 'bekommen', 'ein Geschenk'], ['studieren', 'h', 'studiert', 'Medizin'],
    ['telefonieren', 'h', 'telefoniert', 'mit Tom'], ['fahren', 's', 'gefahren', 'nach Berlin'],
    ['gehen', 's', 'gegangen', 'ins Kino'], ['kommen', 's', 'gekommen', 'spät nach Hause'],
    ['fliegen', 's', 'geflogen', 'nach Spanien'], ['laufen', 's', 'gelaufen', 'im Park'],
    ['bleiben', 's', 'geblieben', 'zu Hause'], ['aufstehen', 's', 'aufgestanden', 'früh'],
    ['schwimmen', 's', 'geschwommen', 'im See'], ['reisen', 's', 'gereist', 'nach Italien'],
    ['werden', 's', 'geworden', 'müde'], ['sein', 's', 'gewesen', 'in Paris'],
    ['einschlafen', 's', 'eingeschlafen', 'sofort'], ['ankommen', 's', 'angekommen', 'pünktlich'],
    ['umziehen', 's', 'umgezogen', 'nach Hamburg'],
  ].map(([inf, aux, part, obj]) => ({ inf, aux, part, obj }));

  const HABEN = ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'];
  const SEIN = ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'];

  // Präteritum: [инфинитив, основа, тип w (слабые окончания) / s (сильные)]
  const PRAETERITUM = [
    ['sein', 'war', 's'], ['haben', 'hatt', 'w'], ['werden', 'wurd', 'w'],
    ['können', 'konnt', 'w'], ['müssen', 'musst', 'w'], ['wollen', 'wollt', 'w'],
    ['dürfen', 'durft', 'w'], ['sollen', 'sollt', 'w'], ['mögen', 'mocht', 'w'],
    ['wissen', 'wusst', 'w'], ['denken', 'dacht', 'w'], ['bringen', 'bracht', 'w'],
    ['machen', 'macht', 'w'], ['lernen', 'lernt', 'w'], ['spielen', 'spielt', 'w'],
    ['sagen', 'sagt', 'w'], ['fragen', 'fragt', 'w'], ['wohnen', 'wohnt', 'w'],
    ['arbeiten', 'arbeitet', 'w'], ['gehen', 'ging', 's'], ['kommen', 'kam', 's'],
    ['sehen', 'sah', 's'], ['fahren', 'fuhr', 's'], ['geben', 'gab', 's'],
    ['nehmen', 'nahm', 's'], ['schreiben', 'schrieb', 's'], ['bleiben', 'blieb', 's'],
    ['trinken', 'trank', 's'], ['sprechen', 'sprach', 's'], ['fliegen', 'flog', 's'],
    ['rufen', 'rief', 's'], ['schlafen', 'schlief', 's'], ['laufen', 'lief', 's'],
    ['helfen', 'half', 's'],
  ].map(([inf, stem, type]) => ({ inf, stem, type }));
  const PRAET_END = { w: ['e', 'est', 'e', 'en', 'et', 'en'], s: ['', 'st', '', 'en', 't', 'en'] };

  // Предлоги
  const PLACES = [['Park', 'm'], ['Supermarkt', 'm'], ['Bahnhof', 'm'], ['Schule', 'f'], ['Bank', 'f'],
    ['Post', 'f'], ['Apotheke', 'f'], ['Kino', 'n'], ['Theater', 'n'], ['Restaurant', 'n'],
    ['Museum', 'n'], ['Café', 'n'], ['Büro', 'n']];
  const PEOPLE = [['Freund', 'm'], ['Bruder', 'm'], ['Lehrer', 'm'], ['Arzt', 'm'], ['Chef', 'm'],
    ['Freundin', 'f'], ['Schwester', 'f'], ['Lehrerin', 'f'], ['Mutter', 'f'], ['Oma', 'f'],
    ['Kind', 'n'], ['Mädchen', 'n']];
  const FURNITURE = [['Tisch', 'm'], ['Stuhl', 'm'], ['Schrank', 'm'], ['Sofa', 'n'], ['Bett', 'n'],
    ['Regal', 'n']];
  const WALLS = [['Wand', 'f'], ['Tür', 'f'], ['Tafel', 'f'], ['Fenster', 'n'], ['Schrank', 'm']];
  const VEHICLES = [['Bus', 'm'], ['Zug', 'm'], ['Bahn', 'f'], ['Straßenbahn', 'f'], ['Auto', 'n'],
    ['Fahrrad', 'n'], ['Taxi', 'n']];
  const AROUND = [['See', 'm'], ['Park', 'm'], ['Ecke', 'f'], ['Kirche', 'f'], ['Haus', 'n'], ['Rathaus', 'n']];
  const THROUGH = [['Park', 'm'], ['Wald', 'm'], ['Tunnel', 'm'], ['Stadt', 'f'], ['Tür', 'f'],
    ['Zentrum', 'n'], ['Fenster', 'n']];
  const AGAINST = [['Baum', 'm'], ['Zaun', 'm'], ['Wand', 'f'], ['Mauer', 'f'], ['Tor', 'n'], ['Auto', 'n']];

  const PREP_ITEMS = [
    { p: 'durch', c: 'akk', s: 'Wir gehen {PP}.', set: THROUGH, rule: 'durch — всегда Akkusativ.' },
    { p: 'für', c: 'akk', s: 'Das Geschenk ist {PP}.', set: PEOPLE, rule: 'für — всегда Akkusativ.' },
    { p: 'ohne', c: 'akk', s: 'Ich fahre nie {PP} weg.', set: PEOPLE, rule: 'ohne — всегда Akkusativ.' },
    { p: 'gegen', c: 'akk', s: 'Er läuft {PP}.', set: AGAINST, rule: 'gegen — всегда Akkusativ.' },
    { p: 'um', c: 'akk', s: 'Wir gehen {PP}.', set: AROUND, rule: 'um — всегда Akkusativ.' },
    { p: 'mit', c: 'dat', s: 'Ich fahre {PP}.', set: VEHICLES, rule: 'mit — всегда Dativ.' },
    { p: 'mit', c: 'dat', s: 'Ich spreche {PP}.', set: PEOPLE, rule: 'mit — всегда Dativ.' },
    { p: 'zu', c: 'dat', s: 'Ich gehe {PP}.', set: PLACES, rule: 'zu — всегда Dativ (zu + dem = zum, zu + der = zur).' },
    { p: 'zu', c: 'dat', s: 'Morgen gehe ich {PP}.', set: PEOPLE, rule: 'zu — всегда Dativ.' },
    { p: 'aus', c: 'dat', s: 'Er kommt gerade {PP}.', set: PLACES, rule: 'aus — всегда Dativ.' },
    { p: 'von', c: 'dat', s: 'Die Blumen sind {PP}.', set: PEOPLE, rule: 'von — всегда Dativ (von + dem = vom).' },
    { p: 'bei', c: 'dat', s: 'Heute bin ich {PP}.', set: PEOPLE, rule: 'bei — всегда Dativ (bei + dem = beim).' },
    { p: 'in', c: 'akk', s: 'Wir gehen {PP}.', set: PLACES, rule: 'in + куда? (движение) → Akkusativ.' },
    { p: 'in', c: 'dat', s: 'Wir sind {PP}.', set: PLACES, rule: 'in + где? (место) → Dativ.' },
    { p: 'an', c: 'akk', s: 'Ich hänge das Bild {PP}.', set: WALLS, rule: 'an + куда? → Akkusativ.' },
    { p: 'an', c: 'dat', s: 'Das Bild hängt {PP}.', set: WALLS, rule: 'an + где? → Dativ.' },
    { p: 'auf', c: 'akk', s: 'Ich lege das Handy {PP}.', set: FURNITURE, rule: 'auf + куда? (legen) → Akkusativ.' },
    { p: 'auf', c: 'dat', s: 'Das Handy liegt {PP}.', set: FURNITURE, rule: 'auf + где? (liegen) → Dativ.' },
    { p: 'unter', c: 'akk', s: 'Die Katze läuft {PP}.', set: FURNITURE, rule: 'unter + куда? → Akkusativ.' },
    { p: 'unter', c: 'dat', s: 'Die Katze schläft {PP}.', set: FURNITURE, rule: 'unter + где? → Dativ.' },
    { p: 'neben', c: 'akk', s: 'Ich stelle die Lampe {PP}.', set: FURNITURE, rule: 'neben + куда? (stellen) → Akkusativ.' },
    { p: 'neben', c: 'dat', s: 'Die Lampe steht {PP}.', set: FURNITURE, rule: 'neben + где? (stehen) → Dativ.' },
    { p: 'hinter', c: 'akk', s: 'Der Hund läuft {PP}.', set: FURNITURE, rule: 'hinter + куда? → Akkusativ.' },
    { p: 'hinter', c: 'dat', s: 'Der Hund sitzt {PP}.', set: FURNITURE, rule: 'hinter + где? → Dativ.' },
    { p: 'vor', c: 'akk', s: 'Ich stelle den Koffer {PP}.', set: WALLS, rule: 'vor + куда? → Akkusativ.' },
    { p: 'vor', c: 'dat', s: 'Der Koffer steht {PP}.', set: WALLS, rule: 'vor + где? → Dativ.' },
    { p: 'über', c: 'akk', s: 'Ich hänge die Lampe {PP}.', set: FURNITURE, rule: 'über + куда? → Akkusativ.' },
    { p: 'über', c: 'dat', s: 'Die Lampe hängt {PP}.', set: FURNITURE, rule: 'über + где? → Dativ.' },
  ];
  // Обязательные слияния (канонический ответ) и допустимые разговорные
  const CONTRACT = { 'zu dem': 'zum', 'zu der': 'zur', 'von dem': 'vom', 'bei dem': 'beim',
    'in dem': 'im', 'in das': 'ins', 'an dem': 'am', 'an das': 'ans' };
  const COLLOQUIAL = { 'auf das': 'aufs', 'für das': 'fürs', 'durch das': 'durchs', 'um das': 'ums',
    'über das': 'übers', 'unter das': 'unters', 'vor das': 'vors', 'hinter das': 'hinters' };

  // Личные местоимения
  const PRONOUNS = [
    { nom: 'ich', akk: 'mich', dat: 'mir' }, { nom: 'du', akk: 'dich', dat: 'dir' },
    { nom: 'er', akk: 'ihn', dat: 'ihm' }, { nom: 'sie', akk: 'sie', dat: 'ihr', note: 'она' },
    { nom: 'es', akk: 'es', dat: 'ihm' }, { nom: 'wir', akk: 'uns', dat: 'uns' },
    { nom: 'ihr', akk: 'euch', dat: 'euch' }, { nom: 'sie', akk: 'sie', dat: 'ihnen', note: 'они' },
    { nom: 'Sie', akk: 'Sie', dat: 'Ihnen', note: 'вежл.' },
  ];
  const PRON_FRAMES = [
    { c: 'akk', s: 'Anna sieht ___ jeden Tag.', why: 'sehen + Akkusativ' },
    { c: 'akk', s: 'Mein Bruder ruft ___ morgen an.', why: 'anrufen + Akkusativ' },
    { c: 'akk', s: 'Der Lehrer fragt ___ oft.', why: 'fragen + Akkusativ' },
    { c: 'akk', s: 'Das Geschenk ist für ___.', why: 'für + Akkusativ' },
    { c: 'akk', s: 'Max geht nicht ohne ___.', why: 'ohne + Akkusativ' },
    { c: 'akk', s: 'Die Kinder besuchen ___ am Sonntag.', why: 'besuchen + Akkusativ' },
    { c: 'dat', s: 'Anna hilft ___ gern.', why: 'helfen + Dativ' },
    { c: 'dat', s: 'Das Buch gehört ___.', why: 'gehören + Dativ' },
    { c: 'dat', s: 'Wie geht es ___?', why: 'es geht + Dativ' },
    { c: 'dat', s: 'Max gibt ___ das Buch.', why: 'geben — кому? → Dativ' },
    { c: 'dat', s: 'Der Film gefällt ___.', why: 'gefallen + Dativ' },
    { c: 'dat', s: 'Tom spricht oft mit ___.', why: 'mit + Dativ' },
    { c: 'dat', s: 'Die Oma wohnt bei ___.', why: 'bei + Dativ' },
  ];

  // Степени сравнения: [положит., сравнит., превосх. (без am), рамка]
  const COMPARE = [
    ['groß', 'größer', 'größten', 'p'], ['klein', 'kleiner', 'kleinsten', 'h'],
    ['alt', 'älter', 'ältesten', 'p'], ['jung', 'jünger', 'jüngsten', 'p'],
    ['stark', 'stärker', 'stärksten', 'p'], ['klug', 'klüger', 'klügsten', 'p'],
    ['schnell', 'schneller', 'schnellsten', 'p'], ['nett', 'netter', 'nettesten', 'p'],
    ['gut', 'besser', 'besten', 'f'], ['teuer', 'teurer', 'teuersten', 'h'],
    ['billig', 'billiger', 'billigsten', 'h'], ['hoch', 'höher', 'höchsten', 'h'],
    ['schön', 'schöner', 'schönsten', 'h'], ['modern', 'moderner', 'modernsten', 'h'],
    ['warm', 'wärmer', 'wärmsten', 'w'], ['kalt', 'kälter', 'kältesten', 'w'],
    ['lang', 'länger', 'längsten', 'f'], ['kurz', 'kürzer', 'kürzesten', 'f'],
    ['interessant', 'interessanter', 'interessantesten', 'f'],
    ['langweilig', 'langweiliger', 'langweiligsten', 'f'],
    ['gern', 'lieber', 'liebsten', 'g'], ['viel', 'mehr', 'meisten', 'v'],
  ].map(([pos, komp, sup, frame]) => ({ pos, komp, sup, frame }));
  const COMPARE_FRAMES = {
    p: ['Mein Bruder ist ___ als ich.', 'In der Familie ist mein Bruder am ___.'],
    h: ['Dieses Haus ist ___ als das andere.', 'Von allen Häusern ist dieses am ___.'],
    w: ['Heute ist es ___ als gestern.', 'Heute ist es am ___.'],
    f: ['Der Film ist ___ als das Buch.', 'Von allen Filmen ist dieser am ___.'],
    g: ['Ich trinke ___ Tee als Kaffee.', 'Am ___ trinke ich Tee.'],
    v: ['Er arbeitet ___ als ich.', 'Im Team arbeitet er am ___.'],
  };
  const COMPARE_IRREG = ['gut', 'gern', 'viel', 'hoch'];

  // Порядок слов
  const WO_SUBJECTS = [
    { de: 'ich', p: 0 }, { de: 'du', p: 1 }, { de: 'er', p: 2 }, { de: 'sie', p: 2 },
    { de: 'wir', p: 3 }, { de: 'ihr', p: 4 }, { de: 'mein Bruder', p: 2 }, { de: 'meine Eltern', p: 5 },
  ];
  const WO_VERBS = [
    { inf: 'lernen', obj: 'Deutsch', forms: 'lerne|lernst|lernt|lernen|lernt|lernen', aux: 'h', part: 'gelernt' },
    { inf: 'spielen', obj: 'Fußball', forms: 'spiele|spielst|spielt|spielen|spielt|spielen', aux: 'h', part: 'gespielt' },
    { inf: 'lesen', obj: 'ein Buch', forms: 'lese|liest|liest|lesen|lest|lesen', aux: 'h', part: 'gelesen' },
    { inf: 'kochen', obj: 'Suppe', forms: 'koche|kochst|kocht|kochen|kocht|kochen', aux: 'h', part: 'gekocht' },
    { inf: 'trinken', obj: 'Kaffee', forms: 'trinke|trinkst|trinkt|trinken|trinkt|trinken', aux: 'h', part: 'getrunken' },
    { inf: 'schreiben', obj: 'eine E-Mail', forms: 'schreibe|schreibst|schreibt|schreiben|schreibt|schreiben', aux: 'h', part: 'geschrieben' },
    { inf: 'kaufen', obj: 'Brot', forms: 'kaufe|kaufst|kauft|kaufen|kauft|kaufen', aux: 'h', part: 'gekauft' },
    { inf: 'besuchen', obj: 'die Oma', forms: 'besuche|besuchst|besucht|besuchen|besucht|besuchen', aux: 'h', part: 'besucht' },
    { inf: 'fahren', obj: 'nach Berlin', forms: 'fahre|fährst|fährt|fahren|fahrt|fahren', aux: 's', part: 'gefahren' },
    { inf: 'gehen', obj: 'ins Kino', forms: 'gehe|gehst|geht|gehen|geht|gehen', aux: 's', part: 'gegangen' },
    { inf: 'aufstehen', obj: 'früh', sep: 'auf', forms: 'stehe|stehst|steht|stehen|steht|stehen', aux: 's', part: 'aufgestanden' },
    { inf: 'einkaufen', obj: 'im Supermarkt', sep: 'ein', forms: 'kaufe|kaufst|kauft|kaufen|kauft|kaufen', aux: 'h', part: 'eingekauft' },
    { inf: 'anrufen', obj: 'den Lehrer', sep: 'an', forms: 'rufe|rufst|ruft|rufen|ruft|rufen', aux: 'h', part: 'angerufen' },
    { inf: 'fernsehen', obj: 'zu Hause', sep: 'fern', forms: 'sehe|siehst|sieht|sehen|seht|sehen', aux: 'h', part: 'ferngesehen' },
  ].map((v) => ({ ...v, forms: v.forms.split('|') }));
  const WO_MODALS = [
    { inf: 'können', forms: ['kann', 'kannst', 'kann', 'können', 'könnt', 'können'] },
    { inf: 'müssen', forms: ['muss', 'musst', 'muss', 'müssen', 'müsst', 'müssen'] },
    { inf: 'wollen', forms: ['will', 'willst', 'will', 'wollen', 'wollt', 'wollen'] },
    { inf: 'möchten', forms: ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'] },
  ];
  const WO_TIME_NOW = ['Heute', 'Morgen', 'Am Wochenende', 'Jetzt', 'Am Montag'];
  const WO_TIME_PAST = ['Gestern', 'Letzte Woche', 'Am Wochenende', 'Gestern Abend'];
  const WO_MAIN = [
    { main: 'Ich glaube,', conj: 'dass' }, { main: 'Er sagt,', conj: 'dass' },
    { main: 'Ich weiß nicht,', conj: 'ob' }, { main: 'Sie fragt,', conj: 'ob' },
    { main: 'Mama ist froh,', conj: 'weil' }, { main: 'Alle sind überrascht,', conj: 'weil' },
  ];

  window.DE_GRAMMAR_DATA = Object.freeze({
    NOUNS, MASS, CASE_NAME, CASE_RU, GEN_RU, DEF, EIN_END, ADJ_END, POSS, FRAMES, STRONG_FRAMES, ADJ_PERSON, ADJ_THING, ADJ_FOOD, VERBS, VERB_TYPE_RU, PERFEKT, HABEN, SEIN, PRAETERITUM, PRAET_END, PLACES, PEOPLE, FURNITURE, WALLS, VEHICLES, AROUND, THROUGH, AGAINST, PREP_ITEMS, CONTRACT, COLLOQUIAL, PRONOUNS, PRON_FRAMES, COMPARE, COMPARE_FRAMES, COMPARE_IRREG, WO_SUBJECTS, WO_VERBS, WO_MODALS, WO_TIME_NOW, WO_TIME_PAST, WO_MAIN,
  });
})();
