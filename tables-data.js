/* Таблицы: справочные таблицы с подсказками (предлоги, слияния, падежи).
   Каждая таблица: id, grp (группа), t (название), s (о чём), key (вывод в одну строку),
   parts: [{ cap?, head: [...], rows: [[...]] }], tips: [...], see: [id шпаргалок].
   В ячейках можно писать <b>, <i> и метки падежа {N} {A} {D} {G} — они станут цветными значками. */
window.DE_TABLES = [
  /* ───────────── Предлоги ───────────── */
  {
    id: 'slijanie', grp: 'prep', t: 'am, im, ins, zum, zur, beim…',
    s: 'Предлог + артикль = одно слово',
    key: '<b>im, am, zum, zur, beim, vom</b> — это всегда Dativ. <b>ins, ans</b> — всегда Akkusativ (куда?). <b>um</b> — отдельный предлог, а не слияние.',
    parts: [{
      head: ['Слово', '= из чего', 'Падеж', 'Когда', 'Примеры'],
      rows: [
        ['<b>im</b>', 'in dem', '{D}', 'внутри — где?; месяц, сезон', 'im Kino, im Park, im Mai, im Winter'],
        ['<b>ins</b>', 'in das', '{A}', 'внутрь — куда? (только das-слова)', 'ins Kino, ins Bett, ins Büro'],
        ['<b>am</b>', 'an dem', '{D}', 'день, дата, часть дня; у края, у воды — где?', 'am Montag, am 3. Mai, am Abend, am Meer'],
        ['<b>ans</b>', 'an das', '{A}', 'к краю, к воде — куда?', 'ans Meer, ans Fenster'],
        ['<b>zum</b>', 'zu dem', '{D}', 'к человеку, к точке, к событию — der- и das-слова', 'zum Arzt, zum Bahnhof, zum Frühstück'],
        ['<b>zur</b>', 'zu der', '{D}', 'то же, но die-слова', 'zur Arbeit, zur Schule, zur Post'],
        ['<b>beim</b>', 'bei dem', '{D}', 'у человека — где?; во время занятия', 'beim Arzt, beim Essen'],
        ['<b>vom</b>', 'von dem', '{D}', 'от, с — откуда?; с какого дня', 'vom Arzt, vom Bahnhof, vom 1. bis 5. Mai'],
        ['<b>aufs</b>', 'auf das', '{A}', 'на (сверху) — куда?', 'aufs Land, aufs Dach'],
        ['<b>fürs, ums, durchs</b>', 'für das, um das, durch das', '{A}', 'разговорные слияния', 'fürs Wochenende, ums Haus'],
      ],
    }],
    tips: [
      '<b>ins</b> бывает только перед das-словами. Перед der — <i>in den</i>: <i>in den Park</i>; перед die — <i>in die</i>: <i>in die Stadt</i>.',
      '<b>zum</b> или <b>zur</b> — по роду: <i>der Bahnhof → zum</i>, <i>das Kino → zum</i>, <i>die Bank → zur</i>.',
      'Во множественном числе слияний нет: <i>zu den Eltern, in den Bergen, an die Seen</i>.',
      'Если после предлога стоит не артикль der/das, а <i>ein, mein, dieser</i> — слияния нет: <i>in einem Kino, zu meinem Arzt</i>.',
      'Не путайте: <b>um</b> 8 Uhr — это не «um dem», а просто предлог времени.',
    ],
    see: ['kleine-woerter'],
  },
  {
    id: 'in-an-zu', grp: 'prep', t: 'in, an, zu с артиклями: где и куда',
    s: 'Все формы по родам и в мн. числе',
    key: 'Где? → Dativ: <b>im, in der, am, an der</b>. Куда? → Akkusativ: <b>ins, in die, in den, ans</b>. <b>zu</b> — всегда Dativ.',
    parts: [
      {
        cap: 'in — внутри / внутрь',
        head: ['Слово', 'Где? {D}', 'Куда? {A}'],
        rows: [
          ['<span class="art-der">der</span> Park', '<b>im</b> Park', '<b>in den</b> Park'],
          ['<span class="art-die">die</span> Stadt', '<b>in der</b> Stadt', '<b>in die</b> Stadt'],
          ['<span class="art-das">das</span> Kino', '<b>im</b> Kino', '<b>ins</b> Kino'],
          ['мн. die Berge', '<b>in den</b> Bergen', '<b>in die</b> Berge'],
        ],
      },
      {
        cap: 'an — у края, у воды, на вертикальном',
        head: ['Слово', 'Где? {D}', 'Куда? {A}'],
        rows: [
          ['<span class="art-der">der</span> See', '<b>am</b> See', '<b>an den</b> See'],
          ['<span class="art-die">die</span> Wand', '<b>an der</b> Wand', '<b>an die</b> Wand'],
          ['<span class="art-das">das</span> Meer', '<b>am</b> Meer', '<b>ans</b> Meer'],
        ],
      },
      {
        cap: 'zu / bei — к человеку или точке / у человека',
        head: ['Слово', 'Где? (bei) {D}', 'Куда? (zu) {D}'],
        rows: [
          ['<span class="art-der">der</span> Arzt', '<b>beim</b> Arzt', '<b>zum</b> Arzt'],
          ['<span class="art-die">die</span> Post', '<b>bei der</b> Post', '<b>zur</b> Post'],
          ['<span class="art-das">das</span> Kino', '<b>beim</b> Kino (у входа)', '<b>zum</b> Kino'],
          ['мн. die Eltern', '<b>bei den</b> Eltern', '<b>zu den</b> Eltern'],
        ],
      },
    ],
    tips: [
      'Главный вопрос: <b>где?</b> (стоит, находится, живёт) или <b>куда?</b> (идёт, едет, кладёт). От этого зависит, im или ins.',
      '<i>zu</i> не меняется по вопросу: и «куда» тоже Dativ — <i>zum Arzt</i>, а не «zu den Arzt».',
    ],
    see: ['kleine-woerter'],
  },
  {
    id: 'vremya', grp: 'prep', t: 'Время: um, am, im, in, vor, seit…',
    s: 'Во сколько, в какой день, через сколько, как давно',
    key: '<b>um</b> — часы, <b>am</b> — день, <b>im</b> — что длиннее дня (месяц, сезон). Год — без предлога.',
    parts: [{
      head: ['Вопрос', 'Предлог', 'Примеры'],
      rows: [
        ['Во сколько? (часы)', '<b>um</b>', 'um 8 Uhr, um halb neun, um Mitternacht'],
        ['Какой день, дата, часть дня?', '<b>am</b> {D}', 'am Montag, am 5. Mai, am Wochenende, am Abend'],
        ['Ночью', '<b>in der</b> {D}', 'in der Nacht (исключение: не «am Nacht»)'],
        ['Месяц, сезон', '<b>im</b> {D}', 'im Mai, im Sommer, im Jahr 2026'],
        ['Какой год?', '— / im Jahr', '2026 habe ich Urlaub. / Im Jahr 2026…'],
        ['Через сколько?', '<b>in</b> {D}', 'in zwei Tagen, in einer Woche'],
        ['Сколько времени назад?', '<b>vor</b> {D}', 'vor einer Stunde, vor drei Jahren'],
        ['С какого времени (и до сих пор)?', '<b>seit</b> {D}', 'seit Montag, seit zwei Jahren'],
        ['С какого момента (вперёд)?', '<b>ab</b>', 'ab Montag, ab 9 Uhr'],
        ['До какого времени?', '<b>bis</b>', 'bis Freitag, von 9 bis 17 Uhr'],
        ['До / после события', '<b>vor / nach</b> {D}', 'vor dem Unterricht, nach dem Essen'],
        ['Сколько длится?', 'без предлога {A}', 'einen Tag, eine Woche, ein Jahr'],
        ['Праздник', '<b>zu</b> / <b>an</b>', 'zu Weihnachten, zu Ostern (на юге: an Ostern)'],
      ],
    }],
    tips: [
      '<b>seit</b> — действие идёт до сих пор, глагол в Präsens: <i>Ich wohne <b>seit</b> zwei Jahren hier.</i> <b>vor</b> — давно закончилось: <i>Ich bin <b>vor</b> zwei Jahren gekommen.</i>',
      '<b>in</b> + время = «через»: <i>in einer Stunde</i> — через час, а не «в течение часа».',
      'Без предлога: <i>heute, morgen, jeden Tag, nächste Woche, letztes Jahr</i>.',
    ],
    see: ['kleine-woerter'],
  },
  {
    id: 'mesto', grp: 'prep', t: 'Где? Куда? Откуда? — по типу места',
    s: 'Город, здание, человек, вода, дом, работа',
    key: 'Сначала решите, что это за место (город, здание, человек…), потом возьмите предлог из нужного столбца.',
    parts: [{
      head: ['Место', 'Куда?', 'Где?', 'Откуда?'],
      rows: [
        ['Город, страна без артикля', '<b>nach</b> Berlin, nach Deutschland', '<b>in</b> Berlin', '<b>aus</b> Berlin'],
        ['Страна с артиклем', '<b>in die</b> Schweiz, in die USA', '<b>in der</b> Schweiz, in den USA', '<b>aus der</b> Schweiz'],
        ['Здание, комната (внутрь)', '<b>ins</b> Kino, <b>in die</b> Schule', '<b>im</b> Kino, <b>in der</b> Schule', '<b>aus dem</b> Kino'],
        ['Человек, врач', '<b>zum</b> Arzt, <b>zu</b> Anna', '<b>beim</b> Arzt, <b>bei</b> Anna', '<b>vom</b> Arzt, <b>von</b> Anna'],
        ['Точка: вокзал, остановка', '<b>zum</b> Bahnhof, <b>zur</b> Haltestelle', '<b>am</b> Bahnhof, <b>an der</b> Haltestelle', '<b>vom</b> Bahnhof'],
        ['Вода, край: море, озеро', '<b>ans</b> Meer, <b>an den</b> See', '<b>am</b> Meer, <b>am</b> See', '<b>vom</b> Meer'],
        ['Открытое место, событие', '<b>auf den</b> Markt, <b>auf eine</b> Party', '<b>auf dem</b> Markt, <b>auf der</b> Party', '<b>vom</b> Markt'],
        ['Деревня', '<b>aufs</b> Land', '<b>auf dem</b> Land', '<b>vom</b> Land'],
        ['Дом (свой)', '<b>nach Hause</b>', '<b>zu Hause</b>', '<b>von zu Hause</b>'],
        ['Работа', '<b>zur</b> Arbeit', '<b>auf der / bei der</b> Arbeit', '<b>von der</b> Arbeit'],
      ],
    }],
    tips: [
      '<b>aus</b> — «изнутри, родом из»: <i>aus dem Haus, aus Polen</i>. <b>von</b> — от человека, точки, поверхности: <i>vom Arzt, vom Tisch</i>.',
      '<b>nach</b> — только города и страны без артикля, стороны света и <i>nach Hause</i>. К людям и точкам — <b>zu</b>.',
      'Улица в адресе — <i>in</i>: <i>Ich wohne in der Goethestraße.</i> Просто на улице — <i>auf der Straße</i>.',
    ],
    see: ['kleine-woerter'],
  },
  {
    id: 'pary', grp: 'prep', t: 'Частые пары: что выбрать',
    s: 'ins или im, zum или ins, seit или vor…',
    key: 'Почти все ошибки — из-за двух вопросов: <b>где или куда?</b> и <b>внутрь или к точке?</b>',
    parts: [{
      head: ['Пара', 'Разница', 'Пример'],
      rows: [
        ['im ↔ ins', 'где? ↔ куда?', 'Ich bin <b>im</b> Büro. Ich gehe <b>ins</b> Büro.'],
        ['ins ↔ zum', 'внутрь ↔ к зданию, ко входу', 'Ich gehe <b>ins</b> Kino (смотреть фильм). Ich gehe <b>zum</b> Kino (встретиться у входа).'],
        ['zum ↔ beim', 'к человеку ↔ у человека', 'Ich gehe <b>zum</b> Arzt. Ich bin <b>beim</b> Arzt.'],
        ['zum ↔ zur', 'der/das-слово ↔ die-слово', '<b>zum</b> Bahnhof, <b>zur</b> Schule'],
        ['nach Hause ↔ zu Hause', 'куда? ↔ где?', 'Ich gehe <b>nach Hause</b>. Ich bin <b>zu Hause</b>.'],
        ['nach ↔ zu ↔ in', 'город/страна ↔ человек/точка ↔ внутрь, страна с артиклем', '<b>nach</b> Wien, <b>zum</b> Arzt, <b>in die</b> Türkei'],
        ['aus ↔ von', 'изнутри, родом ↔ от человека/точки', 'Ich komme <b>aus</b> Polen. Ich komme <b>vom</b> Arzt.'],
        ['am ↔ ans', 'у воды — где? ↔ к воде — куда?', 'Wir sind <b>am</b> Meer. Wir fahren <b>ans</b> Meer.'],
        ['auf ↔ an', 'сверху на горизонтальном ↔ сбоку, на вертикальном', '<b>auf dem</b> Tisch, <b>an der</b> Wand'],
        ['um ↔ am ↔ im', 'часы ↔ день ↔ месяц/сезон', '<b>um</b> 9 Uhr, <b>am</b> Montag, <b>im</b> Mai'],
        ['seit ↔ vor', 'до сих пор ↔ назад, закончилось', '<b>seit</b> 2 Jahren hier, <b>vor</b> 2 Jahren gekommen'],
        ['in ↔ nach (время)', 'через ↔ после события', '<b>in</b> einer Stunde, <b>nach</b> dem Essen'],
      ],
    }],
    tips: ['Не уверены? Задайте вопрос к слову: «где?» → Dativ (im, am, beim), «куда?» → Akkusativ (ins, ans) или zu/nach.'],
    see: ['kleine-woerter'],
  },
  {
    id: 'wechsel', grp: 'prep', t: '9 предлогов «где / куда»',
    s: 'in, an, auf, über, unter, vor, hinter, neben, zwischen',
    key: 'У этих 9 предлогов падеж зависит от вопроса: <b>где?</b> → Dativ, <b>куда?</b> → Akkusativ.',
    parts: [
      {
        head: ['Предлог', 'Значение', 'Где? {D}', 'Куда? {A}'],
        rows: [
          ['<b>in</b>', 'в, внутри', 'im Schrank', 'in den Schrank'],
          ['<b>an</b>', 'у, на (вертикальном), у края', 'an der Wand', 'an die Wand'],
          ['<b>auf</b>', 'на (сверху)', 'auf dem Tisch', 'auf den Tisch'],
          ['<b>über</b>', 'над', 'über dem Sofa', 'über das Sofa'],
          ['<b>unter</b>', 'под', 'unter dem Bett', 'unter das Bett'],
          ['<b>vor</b>', 'перед', 'vor dem Haus', 'vor das Haus'],
          ['<b>hinter</b>', 'за, позади', 'hinter dem Haus', 'hinter das Haus'],
          ['<b>neben</b>', 'рядом с', 'neben der Tür', 'neben die Tür'],
          ['<b>zwischen</b>', 'между', 'zwischen den Stühlen', 'zwischen die Stühle'],
        ],
      },
      {
        cap: 'Пары глаголов: положение и движение',
        head: ['Где? {D} — находится', 'Куда? {A} — кладёт, ставит'],
        rows: [
          ['<b>liegen</b> — лежит: Das Buch liegt auf dem Tisch.', '<b>legen</b> — кладёт: Ich lege das Buch auf den Tisch.'],
          ['<b>stehen</b> — стоит: Die Vase steht auf dem Tisch.', '<b>stellen</b> — ставит: Ich stelle die Vase auf den Tisch.'],
          ['<b>sitzen</b> — сидит: Er sitzt auf dem Sofa.', '<b>sich setzen</b> — садится: Er setzt sich auf das Sofa.'],
          ['<b>hängen</b> — висит: Das Bild hängt an der Wand.', '<b>hängen</b> — вешает: Ich hänge das Bild an die Wand.'],
          ['<b>sein, wohnen, arbeiten, warten</b>', '<b>gehen, fahren, laufen, bringen</b>'],
        ],
      },
    ],
    tips: [
      'Движение <b>внутри</b> места — тоже «где?»: <i>Ich laufe <b>im</b> Park</i> (бегаю в парке). Движение <b>в</b> место — «куда?»: <i>Ich laufe <b>in den</b> Park</i>.',
      'Во времени эти предлоги берут Dativ: <i>am Montag, im Mai, vor einer Woche</i>.',
    ],
    see: [],
  },
  {
    id: 'padezh-predlog', grp: 'prep', t: 'Предлоги и падеж',
    s: 'Какой предлог какой падеж требует',
    key: 'Большинство предлогов всегда требуют один падеж — их стоит выучить списком.',
    parts: [{
      head: ['Падеж', 'Предлоги', 'Примеры'],
      rows: [
        ['{A} всегда', '<b>für, um, durch, gegen, ohne, bis</b>', 'für den Chef, ohne mich, durch die Stadt'],
        ['{D} всегда', '<b>aus, bei, mit, nach, seit, von, zu, ab, gegenüber</b>', 'mit dem Bus, nach der Arbeit, zu mir'],
        ['{D} / {A}', '<b>in, an, auf, über, unter, vor, hinter, neben, zwischen</b>', 'где? im Park / куда? in den Park'],
        ['{G}', '<b>wegen, während, trotz, statt</b>', 'wegen des Wetters (в разговоре часто: wegen dem Wetter)'],
      ],
    }],
    tips: [
      'Запоминалка для Dativ: <b>aus-bei-mit-nach-seit-von-zu</b> — проговорите как считалку.',
      'Для Akkusativ: <b>FUDGO</b> — für, um, durch, gegen, ohne.',
    ],
    see: [],
  },
  /* ───────────── Падежи ───────────── */
  {
    id: 'artikli', grp: 'case', t: 'Артикли по падежам',
    s: 'der / ein / kein в Nom, Akk, Dat, Gen',
    key: 'В Akkusativ меняется только мужской род: <b>der → den, ein → einen</b>. В Dativ: <b>dem, der, dem, den</b>.',
    parts: [
      {
        cap: 'Определённый артикль',
        head: ['Падеж', '<span class="art-der">м.</span>', '<span class="art-die">ж.</span>', '<span class="art-das">ср.</span>', 'мн.'],
        rows: [
          ['{N}', 'der', 'die', 'das', 'die'],
          ['{A}', '<b>den</b>', 'die', 'das', 'die'],
          ['{D}', '<b>dem</b>', '<b>der</b>', '<b>dem</b>', '<b>den</b> (+n)'],
          ['{G}', '<b>des</b> (+s)', '<b>der</b>', '<b>des</b> (+s)', '<b>der</b>'],
        ],
      },
      {
        cap: 'Неопределённый артикль и kein (mein, dein… — так же)',
        head: ['Падеж', '<span class="art-der">м.</span>', '<span class="art-die">ж.</span>', '<span class="art-das">ср.</span>', 'мн.'],
        rows: [
          ['{N}', 'ein', 'eine', 'ein', 'keine'],
          ['{A}', '<b>einen</b>', 'eine', 'ein', 'keine'],
          ['{D}', '<b>einem</b>', '<b>einer</b>', '<b>einem</b>', '<b>keinen</b> (+n)'],
          ['{G}', '<b>eines</b> (+s)', '<b>einer</b>', '<b>eines</b> (+s)', '<b>keiner</b>'],
        ],
      },
    ],
    tips: [
      'Dativ мн. числа: к слову добавляется <b>-n</b>, если его ещё нет: <i>mit den Kinder<b>n</b></i>, но <i>mit den Autos</i>.',
      'Окончания <b>-em</b> и <b>-er</b> почти всегда указывают на Dativ.',
    ],
    see: ['padezh'],
  },
  {
    id: 'mestoimeniya', grp: 'case', t: 'Местоимения по падежам',
    s: 'ich — mich — mir и остальные',
    key: 'Akkusativ — «кого?»: <b>mich, dich, ihn</b>. Dativ — «кому?»: <b>mir, dir, ihm</b>.',
    parts: [{
      head: ['{N}', '{A} кого?', '{D} кому?'],
      rows: [
        ['ich', 'mich', 'mir'],
        ['du', 'dich', 'dir'],
        ['er', '<b>ihn</b>', 'ihm'],
        ['sie (она)', 'sie', '<b>ihr</b>'],
        ['es', 'es', 'ihm'],
        ['wir', 'uns', 'uns'],
        ['ihr', 'euch', 'euch'],
        ['sie (они)', 'sie', '<b>ihnen</b>'],
        ['Sie (Вы)', 'Sie', '<b>Ihnen</b>'],
      ],
    }],
    tips: [
      'После <b>mit, bei, zu, von, nach, aus</b> — Dativ: <i>mit mir, zu dir, bei ihm</i>. После <b>für, ohne, gegen</b> — Akkusativ: <i>für mich, ohne dich</i>.',
      'Глаголы с Dativ: <i>helfen, danken, gefallen, gehören, schmecken</i> — <i>Das gefällt <b>mir</b>.</i>',
    ],
    see: ['padezh'],
  },
];
