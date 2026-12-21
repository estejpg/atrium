/* Atrium's catalogue: the collections, the works in them, and where each
   text comes from. Texts themselves are in texts.js.

   status: ready    every division keyed
           partial  some divisions keyed, the rest listed
           planned  listed, not yet keyed
           link     no open edition exists: Atrium indexes it and links out */
window.A = window.A || {};

A.ICONS = {
  home: 'M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H9.5V10h-3v3.5H3a.5.5 0 0 1-.5-.5z',
  book: 'M2.5 3.5h4A1.5 1.5 0 0 1 8 5v8.5a1 1 0 0 0-1-1H2.5zM13.5 3.5h-4A1.5 1.5 0 0 0 8 5v8.5a1 1 0 0 1 1-1h4.5z',
  cross: 'M8 2v12M4.5 5.5h7',
  lex: 'M4 13 8 3l4 10M5.5 9.5h5',
  creed: 'M3.5 2.5h9v11h-9zM5.5 5.5h5M5.5 8h5M5.5 10.5h3',
  columns: 'M2.5 6 8 3l5.5 3zM3.5 7v5M6.5 7v5M9.5 7v5M12.5 7v5M2.5 13h11',
  list: 'M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01',
  question: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM6.4 6.3a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.6-.7 1.1v.5M8 11.5v.01',
  candle: 'M8 2c1 1.2 1.1 2.3 0 3.2C6.9 4.3 7 3.2 8 2zM6.5 6.5h3v7h-3zM4.5 13.5h7',
  info: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM8 7.5v4M8 5v.01',
  key: 'M10 2.5a3.5 3.5 0 1 1-2.9 5.4L2.5 12.5v1h2v-1.5H6V10.5h1.5l1-1A3.5 3.5 0 0 1 10 2.5zM11 5v.01',
  lamp: 'M2.5 10c2.5 0 5-2 8-2l3-2-1 3c-1 2-3 3-6 3H4zM12.5 3.5c.6.7.6 1.3 0 1.9-.6-.6-.6-1.2 0-1.9z',
  bread: 'M3 11.5c-1-3 1-6 5-6s6 3 5 6zM5.5 7.5l1 1.5M8 7l.6 1.6M10.5 7.5l-.6 1.5',
  sun: 'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1',
  search: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.5 10.5 14 14',
  arrow: 'M3 8h10M9 4l4 4-4 4',
  back: 'M13 8H3M7 4 3 8l4 4',
  out: 'M5 11 11 5M6 5h5v5',
  chev: 'm6 4 4 4-4 4',
  chevl: 'm10 4-4 4 4 4',
  link: 'M6.5 9.5l3-3M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1',
  copy: 'M5.5 5.5h7v8h-7zM3.5 10.5v-8h7',
  mark: 'M4.5 2.5h7v11L8 10.5l-3.5 3z',
  quote: 'M3 9.5c0-2 1-3.5 3-4M3 9.5h3v3H3zM9 9.5c0-2 1-3.5 3-4M9 9.5h3v3H9z',
  study: 'M2.5 3.5h11v9h-11zM9.5 3.5v9',
  side: 'M2 3h12v10H2zM6 3v10',
  close: 'M4 4l8 8M12 4l-8 8',
  menu: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
  expand: 'M8 1.5v13M5 4.5l3-3 3 3M5 11.5l3 3 3-3M3.5 8h9',
  collapse: 'M8 1.5v4.5M5 3.5 8 6l3-2.5M8 14.5V10M5 12.5 8 10l3 2.5M3.5 8h9',
  rss: 'M3 7a6 6 0 0 1 6 6M3 3a10 10 0 0 1 10 10M3.6 12.4h.01',
  code: 'm5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5 14 8l-3.5 3.5',
  mail: 'M2 3.5h12v9H2zM2.5 4.5l5.5 4 5.5-4',
  moon: 'M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z',
  sunt: 'M8 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1',
  aa: 'M2 12.5 5 4l3 8.5M3 10h4M10 8.5c.4-.7 1.1-1 1.9-1 1.1 0 1.6.6 1.6 1.6v3.4M13.5 10.2c-2.4 0-3.6.5-3.6 1.4 0 .6.5 1 1.3 1 1.2 0 2.3-.9 2.3-2.4',
  grid: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  shelf: 'M3 2.5v11M6 4.5v9M9 2.5v11M11.5 5l2 8.5M2 13.5h12',
  globe: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12'
};

// [id, name, abbreviation, chapters]
A.BOOKS = {
  ot: [['genesis','Genesis','Gen',50],['exodus','Exodus','Exod',40],['leviticus','Leviticus','Lev',27],['numbers','Numbers','Num',36],['deuteronomy','Deuteronomy','Deut',34],['joshua','Joshua','Josh',24],['judges','Judges','Judg',21],['ruth','Ruth','Ruth',4],['1samuel','1 Samuel','1 Sam',31],['2samuel','2 Samuel','2 Sam',24],['1kings','1 Kings','1 Kgs',22],['2kings','2 Kings','2 Kgs',25],['1chronicles','1 Chronicles','1 Chr',29],['2chronicles','2 Chronicles','2 Chr',36],['ezra','Ezra','Ezra',10],['nehemiah','Nehemiah','Neh',13],['esther','Esther','Esth',10],['job','Job','Job',42],['psalms','Psalms','Ps',150],['proverbs','Proverbs','Prov',31],['ecclesiastes','Ecclesiastes','Eccl',12],['song','Song of Solomon','Song',8],['isaiah','Isaiah','Isa',66],['jeremiah','Jeremiah','Jer',52],['lamentations','Lamentations','Lam',5],['ezekiel','Ezekiel','Ezek',48],['daniel','Daniel','Dan',12],['hosea','Hosea','Hos',14],['joel','Joel','Joel',3],['amos','Amos','Amos',9],['obadiah','Obadiah','Obad',1],['jonah','Jonah','Jonah',4],['micah','Micah','Mic',7],['nahum','Nahum','Nah',3],['habakkuk','Habakkuk','Hab',3],['zephaniah','Zephaniah','Zeph',3],['haggai','Haggai','Hag',2],['zechariah','Zechariah','Zech',14],['malachi','Malachi','Mal',4]],
  nt: [['matthew','Matthew','Matt',28],['mark','Mark','Mark',16],['luke','Luke','Luke',24],['john','John','John',21],['acts','Acts','Acts',28],['romans','Romans','Rom',16],['1corinthians','1 Corinthians','1 Cor',16],['2corinthians','2 Corinthians','2 Cor',13],['galatians','Galatians','Gal',6],['ephesians','Ephesians','Eph',6],['philippians','Philippians','Phil',4],['colossians','Colossians','Col',4],['1thessalonians','1 Thessalonians','1 Thess',5],['2thessalonians','2 Thessalonians','2 Thess',3],['1timothy','1 Timothy','1 Tim',6],['2timothy','2 Timothy','2 Tim',4],['titus','Titus','Titus',3],['philemon','Philemon','Phlm',1],['hebrews','Hebrews','Heb',13],['james','James','Jas',5],['1peter','1 Peter','1 Pet',5],['2peter','2 Peter','2 Pet',3],['1john','1 John','1 John',5],['2john','2 John','2 John',1],['3john','3 John','3 John',1],['jude','Jude','Jude',1],['revelation','Revelation','Rev',22]]
};

A.EDITIONS = {
  kjv: { name: 'King James Version', note: '1611, Blayney’s text of 1769', lang: 'en', licence: 'Public domain (outside the UK)' },
  wlc: { name: 'Westminster Leningrad Codex', note: 'Hebrew, vowel points, 4.20', lang: 'he', licence: 'Public domain' },
  tr: { name: 'Scrivener’s Textus Receptus', note: 'Greek, 1894', lang: 'grc', licence: 'Public domain' },
  strongs: { name: 'Strong’s Exhaustive Concordance', note: 'Hebrew and Greek dictionaries, 1890', lang: 'en', licence: 'Public domain' },
  tsk: { name: 'Treasury of Scripture Knowledge', note: 'cross-references, c. 1836', lang: 'en', licence: 'Public domain' },
  schaff2: { name: 'Philip Schaff, The Creeds of Christendom, vol. II', note: 'Greek and Latin creeds, with translations, 1877', lang: 'en', licence: 'Public domain' },
  schaff3: { name: 'Philip Schaff, The Creeds of Christendom, vol. III', note: 'Evangelical Protestant creeds, 1877', lang: 'en', licence: 'Public domain' },
  npnf14: { name: 'H. R. Percival, The Seven Ecumenical Councils', note: 'Nicene and Post-Nicene Fathers, 2nd series, vol. 14, 1900', lang: 'en', licence: 'Public domain' },
  mansi: { name: 'J. D. Mansi, Sacrorum Conciliorum nova et amplissima collectio', note: 'Latin, 1759–1798', lang: 'la', licence: 'Public domain' },
  waterworth: { name: 'J. Waterworth, The Canons and Decrees of the Council of Trent', note: 'Latin and English, 1848', lang: 'en', licence: 'Public domain' },
  leonine: { name: 'Leonine edition, Opera Omnia', note: 'Latin, vols. 4–12, 1888–1906', lang: 'la', licence: 'Public domain' },
  dominicans: { name: 'Fathers of the English Dominican Province', note: 'Summa Theologiae, 2nd and revised ed., 1920', lang: 'en', licence: 'Public domain' },
  dominicans_scg: { name: 'English Dominican Fathers', note: 'Summa Contra Gentiles, 1924', lang: 'en', licence: 'Public domain in the US' },
  leonine_scg: { name: 'Leonine edition, Opera Omnia', note: 'Latin, vols. 13–15, 1918–1930', lang: 'la', licence: 'Public domain' },
  lightfoot: { name: 'J. B. Lightfoot, The Apostolic Fathers', note: 'Greek text, 1891', lang: 'grc', licence: 'Public domain' },
  anf7: { name: 'Roberts and Donaldson, Ante-Nicene Fathers, vol. 7', note: 'English, 1886', lang: 'en', licence: 'Public domain' },
  lev: { name: 'Libreria Editrice Vaticana', note: 'official text at vatican.va', lang: 'en', licence: '© Libreria Editrice Vaticana: not reproduced here' },
  wcf1648: { name: 'Westminster Confession of Faith', note: '1646, with the Scripture proofs of 1648', lang: 'en', licence: 'Public domain' },
  lbc1689: { name: 'Second London Baptist Confession', note: '1677, as reissued in 1689', lang: 'en', licence: 'Public domain' }
};

A.COLLECTIONS = [
  { id: 'scripture', name: 'Scripture', icon: 'book', img: 'book', kick: 'Old and New Testaments',
    line: 'The Old Testament in English and Hebrew, the New in English and Greek, with Strong’s, interlinear and cross-references built in.',
    langs: ['en', 'he', 'grc'], span: 'c. 1000 BC – AD 100', editions: ['kjv', 'wlc', 'tr', 'strongs', 'tsk'] },
  { id: 'creeds', name: 'Creeds', icon: 'creed', img: 'scroll', kick: 'Early and later creeds',
    line: 'What the Church has confessed together, article by article, in Greek, Latin and English.',
    langs: ['en', 'grc', 'la'], span: 'c. 200 – 1564', editions: ['schaff2'] },
  { id: 'councils', name: 'Councils', icon: 'columns', img: 'dome', kick: 'Fourteen councils',
    line: 'The seven ecumenical councils, then Lateran IV, Lyons II, Florence, Trent and the two councils of the Vatican.',
    langs: ['en', 'grc', 'la'], span: '325 – 1965', editions: ['npnf14', 'mansi', 'waterworth', 'schaff2', 'lev'] },
  { id: 'catechism', name: 'Catechism of the Catholic Church', short: 'Catechism', icon: 'key', img: 'keys', kick: 'Catechism',
    line: 'An index to the Catechism by part, section and paragraph, with links to the official text.',
    langs: ['en'], span: '1992, 1997', editions: ['lev'] },
  { id: 'confessions', name: 'Protestant & Reformed confessions', short: 'Confessions', icon: 'lamp', img: 'lamp', kick: 'Confessions and catechisms',
    line: 'Augsburg to Westminster: the confessions of the Reformation, with their Scripture proofs beside them.',
    langs: ['en', 'la', 'de'], span: '1530 – 1689', editions: ['schaff3', 'wcf1648', 'lbc1689'] },
  { id: 'summa', name: 'Summa Theologiae', icon: 'question', img: 'candle', kick: 'Thomas Aquinas',
    line: 'Every question and article, set as Thomas built them: objections, sed contra, answer, replies.',
    langs: ['la', 'en'], span: '1265 – 1274', editions: ['leonine', 'dominicans'] },
  { id: 'scg', name: 'Summa Contra Gentiles', icon: 'sun', img: 'sun', kick: 'Thomas Aquinas',
    line: 'Four books on the truth of the faith, argued from what reason can reach toward what it cannot.',
    langs: ['la', 'en'], span: '1259 – 1265', editions: ['leonine_scg', 'dominicans_scg'] },
  { id: 'early', name: 'Early church', icon: 'bread', img: 'bread', kick: 'The Didache',
    line: 'The Teaching of the Twelve Apostles: the two ways, baptism, the Eucharist, and how a church keeps watch.',
    langs: ['grc', 'en'], span: 'c. 50 – 120', editions: ['lightfoot', 'anf7'] }
];

// Works. `texts` maps the reader's divisions to text ids in texts.js.
A.WORKS = {};
(function () {
  const add = (w) => { A.WORKS[w.id] = w; };
  // Scripture books become works on demand (see A.bookWork).
  add({ id: 'genesis', collection: 'scripture', title: 'Genesis', kick: 'Book of Genesis', icon: 'book', img: 'book', status: 'partial',
    alt: 'An open book on a lectern, drawn in dots', headline: 'In the beginning God created the heaven and the earth.',
    primary: ['Read Genesis 1', 'read.html?t=genesis-1'], secondary: ['Interlinear', 'read.html?t=genesis-1&mode=il'],
    meta: [['Testament', 'Old'], ['Languages', 'Hebrew, English'], ['Divided by', 'Chapter · Verse'], ['Study', 'Strong’s, cross-refs']],
    paras: [
      'Genesis opens the Law and the whole of Scripture: creation, the fall, the flood, and the calling of Abraham and his children.',
      'On Atrium the Hebrew is the Westminster Leningrad Codex with full vowel points, set right to left in its own face. Read it alone, beside the King James text, or word by word in the interlinear, where each Hebrew word stands over its Strong’s number and gloss.',
      'Tap any word for its lexicon entry. Select a verse and the study column brings its cross-references from the Treasury of Scripture Knowledge.'
    ],
    thumbs: [['Reader · Hebrew and English', 'par'], ['Interlinear · word by word', 'il']],
    editions: ['wlc', 'kjv', 'strongs', 'tsk'], book: 'genesis' });
  add({ id: 'john', collection: 'scripture', title: 'Gospel of John', kick: 'Gospel of John', icon: 'book', img: 'book', status: 'partial',
    alt: 'An open book on a lectern, drawn in dots', headline: 'In the beginning was the Word.',
    primary: ['Read John 1', 'read.html?t=john-1'], secondary: ['Interlinear', 'read.html?t=john-1&mode=il'],
    meta: [['Testament', 'New'], ['Languages', 'Greek, English'], ['Divided by', 'Chapter · Verse'], ['Study', 'Strong’s, cross-refs']],
    paras: [
      'John’s Gospel opens with the Word, and Atrium lets you read that Word in the language it was written in. Switch between English, Greek, the two side by side, or an interlinear with each Greek word over its meaning.',
      'Tap any Greek word for its Strong’s entry: the dictionary form, how it is said, and what it means. One more tap opens the full lexicon page, with every place the word appears.',
      'Every verse has its own link and a copy-citation button. The study column stays quiet until you select a verse, then brings cross-references, the words of the verse and a place for your own note.',
      'Chapters load as you read, so long books stay light.'
    ],
    thumbs: [['Reader · English and Greek', 'par'], ['Strong’s · G3056 λόγος', 'toc']],
    editions: ['kjv', 'tr', 'strongs', 'tsk'], book: 'john' });

  // Creeds
  const creed = (o) => add(Object.assign({ collection: 'creeds', icon: 'creed', img: 'scroll', alt: 'A scroll with a seal, drawn in dots', editions: ['schaff2'] }, o));
  creed({ id: 'apostles', title: 'Apostles’ Creed', group: 'Early creeds', date: 'c. 200–750', status: 'ready', kick: 'Apostles’ Creed',
    headline: 'The baptismal creed of the West.', primary: ['Read the Creed', 'read.html?t=apostles'], secondary: ['Articles', 'read.html?t=apostles#a1'],
    meta: [['Origin', 'Old Roman Creed'], ['Languages', 'Latin, English'], ['Divided by', 'Twelve articles'], ['Edition', 'Schaff, 1877']],
    paras: ['Grown from the Old Roman Creed asked of candidates at baptism, the Apostles’ Creed reached its received form in the West by the eighth century.', 'Atrium sets it in the traditional twelve articles, in Latin and English, with the Scripture behind each article a hover away.'] });
  creed({ id: 'nicene', title: 'Nicene Creed', group: 'Early creeds', date: '381', status: 'ready', kick: 'Nicene Creed',
    headline: 'What the Church confessed together.', primary: ['Read the Creed', 'read.html?t=nicene'], secondary: ['Three languages', 'read.html?t=nicene&mode=par'],
    meta: [['Council', 'Constantinople, 381'], ['Languages', 'Greek, Latin, English'], ['Divided by', 'Article'], ['Edition', 'Schaff, 1877']],
    paras: [
      'The Nicene Creed was first set down at Nicaea in 325 and completed at Constantinople in 381. It is the one creed confessed across East and West.',
      'Atrium sets it out article by article, in Greek, Latin and English, alone or all three together. Where the Latin adds Filioque, “and the Son”, a quiet note marks the difference.',
      'Beneath each article sit the Scriptures behind it. Hover a reference and the verse appears; copy any article as a citation in one click.'
    ],
    thumbs: [['Creed · three languages', 'par'], ['Article · with Scripture', 'art']] });
  creed({ id: 'chalcedon-def', title: 'Definition of Chalcedon', group: 'Early creeds', date: '451', status: 'planned', kick: 'Chalcedonian Definition', headline: 'One and the same Christ, in two natures.' });
  creed({ id: 'athanasian', title: 'Athanasian Creed', group: 'Early creeds', date: '5th–6th c.', status: 'planned', kick: 'Quicunque vult', headline: 'Whosoever will be saved.' });
  creed({ id: 'tridentine', title: 'Tridentine Profession of Faith', group: 'Later creeds', date: '1564', status: 'planned', kick: 'Professio fidei Tridentina', headline: 'The profession asked after Trent.' });

  // Councils
  const C = [
    ['nicaea-i', 'Nicaea I', 325, 'Constantine I', 'Against Arius: the Son is of one substance with the Father. The first creed, twenty canons, and the date of Easter.', 'npnf14', 'partial', 1],
    ['constantinople-i', 'Constantinople I', 381, 'Theodosius I', 'Completes the Creed and confesses the Holy Spirit, Lord and giver of life.', 'npnf14', 'planned', 1],
    ['ephesus', 'Ephesus', 431, 'Theodosius II', 'Against Nestorius: Mary is Theotokos, the Mother of God.', 'npnf14', 'planned', 1],
    ['chalcedon', 'Chalcedon', 451, 'Marcian', 'One Christ in two natures, without confusion, change, division or separation.', 'npnf14', 'planned', 1],
    ['constantinople-ii', 'Constantinople II', 553, 'Justinian I', 'The Three Chapters condemned; Chalcedon read in the light of Cyril.', 'npnf14', 'planned', 1],
    ['constantinople-iii', 'Constantinople III', 680, 'Constantine IV', 'Against Monothelitism: two natural wills in Christ.', 'npnf14', 'planned', 1],
    ['nicaea-ii', 'Nicaea II', 787, 'Irene', 'The veneration of holy images is restored.', 'npnf14', 'planned', 1],
    ['lateran-iv', 'Lateran IV', 1215, 'Innocent III', 'Seventy-one constitutions: the Firmiter, yearly confession, and reform of clergy.', 'mansi', 'planned', 0],
    ['lyons-ii', 'Lyons II', 1274, 'Gregory X', 'A short-lived union with the Greeks; the rules of the conclave.', 'mansi', 'planned', 0],
    ['florence', 'Florence', 1439, 'Eugene IV', 'Laetentur caeli: union with the Greeks, then with Armenians and Copts.', 'mansi', 'planned', 0],
    ['trent', 'Trent', 1545, 'Paul III – Pius IV', 'Twenty-five sessions on Scripture and tradition, justification and the sacraments.', 'waterworth', 'planned', 0],
    ['vatican-i', 'Vatican I', 1869, 'Pius IX', 'Dei Filius on faith and reason; Pastor aeternus on the papacy.', 'schaff2', 'planned', 0],
    ['vatican-ii', 'Vatican II', 1962, 'John XXIII, Paul VI', 'Sixteen documents, among them four constitutions: Dei Verbum, Lumen gentium, Sacrosanctum concilium, Gaudium et spes.', 'lev', 'link', 0]
  ];
  const span = { 'constantinople-iii': '680–681', 'florence': '1431–1449', 'trent': '1545–1563', 'vatican-i': '1869–1870', 'vatican-ii': '1962–1965' };
  C.forEach(([id, title, year, conv, line, ed, status, ecu], i) => add({
    id, title: 'Council of ' + title, short: title, collection: 'councils', icon: 'columns', img: 'dome', alt: 'A domed church over a colonnade, drawn in dots',
    year, date: span[id] || String(year), ecumenical: !!ecu, n: i + 1, status, line, editions: [ed], kick: (ecu ? 'Ecumenical council ' : 'General council ') + (i + 1),
    headline: line.split(':')[0].split('.')[0] + '.',
    primary: id === 'nicaea-i' ? ['Read the Creed and canons', 'read.html?t=nicaea-i'] : id === 'vatican-ii' ? ['Read at vatican.va', 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/index.htm'] : null,
    meta: [['Held', span[id] || String(year)], ['Convened under', conv], ['Number', (ecu ? 'Ecumenical · ' : 'General · ') + (i + 1)], ['Edition', A.EDITIONS[ed].name.split(',')[0].replace('H. R. ', '').replace('J. D. ', '').replace('J. ', '')]],
    paras: [line]
  }));
  Object.assign(A.WORKS['nicaea-i'], {
    headline: 'Of one substance with the Father.',
    secondary: ['Canons', 'read.html?t=nicaea-i#canons'],
    paras: [
      'Constantine called the bishops to Nicaea in 325 to settle the teaching of Arius, who held that the Son had a beginning. The council answered with a creed: the Son is “of one substance with the Father”, homoousios.',
      'It also set twenty canons on the order of the Church, and agreed that all should keep Easter on the same day.',
      'Atrium gives the Creed of 325 as Schaff and Percival print it, with the anathema that closes it. The canons are listed with short summaries while their text is keyed.'
    ],
    thumbs: [['Creed of 325 · with anathema', 'art'], ['Canons · 1 to 20', 'toc']]
  });

  // Catechism of the Catholic Church
  add({ id: 'ccc', collection: 'catechism', title: 'Catechism of the Catholic Church', icon: 'key', img: 'keys', alt: 'Two crossed keys, drawn in dots',
    kick: 'Catechism of the Catholic Church', status: 'link', date: '1992, 2nd ed. 1997', headline: 'Four parts, 2,865 paragraphs, one faith.',
    primary: ['Read at vatican.va', 'https://www.vatican.va/archive/ENG0015/_INDEX.HTM'], secondary: ['Parts and paragraphs', '#contents'],
    meta: [['Promulgated', 'John Paul II, 1992'], ['Paragraphs', '2,865'], ['Divided by', 'Part · Section · ¶'], ['Text', 'vatican.va']],
    paras: [
      'The Catechism of the Catholic Church gathers the faith in four parts: what the Church believes, how it celebrates, how it lives, and how it prays.',
      'Its text belongs to the Libreria Editrice Vaticana, so Atrium does not reprint it. Instead this page is an index: every part, section and paragraph range, with links to the official English text at vatican.va.',
      'Where another text in the library cites a paragraph, the reference links here, so you can see where it sits before you go out to read it.'
    ],
    editions: ['lev'] });

  // Confessions
  const conf = (o) => add(Object.assign({ collection: 'confessions', icon: 'list', img: 'lamp', alt: 'An oil lamp burning, drawn in dots', editions: ['schaff3'] }, o));
  conf({ id: 'augsburg', title: 'Augsburg Confession', group: 'Lutheran', date: '1530', status: 'planned', kick: 'Confessio Augustana', headline: 'The confession read before the Emperor.' });
  conf({ id: 'thirty-nine', title: 'Thirty-Nine Articles', group: 'Anglican', date: '1563, 1571', status: 'planned', kick: 'Articles of Religion', headline: 'The articles of the Church of England.' });
  conf({ id: 'belgic', title: 'Belgic Confession', group: 'Reformed', date: '1561', status: 'planned', kick: 'Confessio Belgica', headline: 'Written under the cross.' });
  conf({ id: 'heidelberg', title: 'Heidelberg Catechism', group: 'Reformed', date: '1563', status: 'partial', kick: 'Heidelberg Catechism', icon: 'list',
    headline: 'What is thy only comfort in life and in death?', primary: ['Read Lord’s Day 1', 'read.html?t=heidelberg-1'], secondary: ['Lord’s Days', '#contents'],
    meta: [['Written', 'Heidelberg, 1563'], ['Questions', '129'], ['Divided by', 'Lord’s Day · Question'], ['Edition', 'Schaff, 1877']],
    paras: ['Written for the Palatinate under Elector Frederick III, the Heidelberg Catechism walks through misery, deliverance and thankfulness in 129 questions, divided into 52 Lord’s Days for teaching through the year.', 'Each question and answer is its own block, cited as “HC 1”.'] });
  conf({ id: 'second-helvetic', title: 'Second Helvetic Confession', group: 'Reformed', date: '1566', status: 'planned', kick: 'Confessio Helvetica posterior', headline: 'Bullinger’s confession.' });
  conf({ id: 'dort', title: 'Canons of Dort', group: 'Reformed', date: '1619', status: 'planned', kick: 'Canons of Dort', headline: 'Five heads of doctrine.' });
  conf({ id: 'wcf', title: 'Westminster Confession', group: 'Presbyterian', date: '1646', status: 'partial', kick: 'Westminster Confession', editions: ['wcf1648'],
    headline: 'Doctrine, with its proofs beside it.', primary: ['Read chapter I', 'read.html?t=wcf-1'], secondary: ['Chapters', '#contents'],
    meta: [['Assembly', 'Westminster, 1646'], ['Chapters', '33'], ['Divided by', 'Chapter · Section'], ['Proofs', '1648 edition']],
    paras: [
      'The Westminster Confession sets out Reformed doctrine in thirty-three chapters, each divided into numbered sections, with the Assembly’s Scripture proofs marked letter by letter.',
      'On Atrium the proof letters stay small in the text. Show the proofs and each letter opens its verses beneath the section; hover a verse and it appears.',
      'Hide the proofs and the Confession reads as plain, continuous prose. Every section can be linked and cited, as “WCF 1.4”.'
    ],
    thumbs: [['Section · proof letters', 'art'], ['Chapters · I–XXXIII', 'toc']] });
  conf({ id: 'wsc', title: 'Westminster Shorter Catechism', group: 'Presbyterian', date: '1647', status: 'planned', kick: 'Shorter Catechism', headline: 'What is the chief end of man?', editions: ['wcf1648'] });
  conf({ id: 'lbc1689', title: 'Second London Baptist Confession', group: 'Baptist', date: '1689', status: 'planned', kick: '1689 Confession', headline: 'Westminster, revised for gathered churches.', editions: ['lbc1689'] });

  // Aquinas
  add({ id: 'st', collection: 'summa', title: 'Summa Theologiae', icon: 'question', img: 'candle', alt: 'A lit candle beside a closed book, drawn in dots',
    kick: 'Summa Theologiae', status: 'partial', date: '1265–1274', headline: 'Where theology asks its questions.',
    primary: ['Read I, q. 2, a. 3', 'read.html?t=st-1-2-3'], secondary: ['Contents', '#contents'],
    meta: [['Author', 'Thomas Aquinas'], ['Written', '1265–1274'], ['Divided by', 'Part · Question · Article'], ['Languages', 'Latin, English']],
    paras: [
      'The Summa Theologiae is Thomas Aquinas’s great teaching work: three parts and a supplement, built from questions, each broken into articles that weigh the objections before giving an answer.',
      'On Atrium every article opens the same way: the objections, the sed contra, Thomas’s answer, then the replies. Each is its own block, so you can link to it, quote it and cite it exactly, down to “ST I, q. 2, a. 3, ad 1”.',
      'Latin and English sit side by side or alone, as you prefer. When Thomas cites Scripture or the Fathers, hover the reference and the text appears, so you never lose your place to look something up.',
      'The contents open a question at a time, so the whole Summa loads as quickly as a single page.'
    ],
    thumbs: [['Contents · Part, question, article', 'toc'], ['Article · objections to replies', 'art']],
    editions: ['leonine', 'dominicans'] });
  add({ id: 'scg', collection: 'scg', title: 'Summa Contra Gentiles', icon: 'sun', img: 'sun', alt: 'The sun rising over hills, drawn in dots',
    kick: 'Summa Contra Gentiles', status: 'planned', date: '1259–1265', headline: 'Veritatem meditabitur guttur meum.',
    primary: null, secondary: ['Books', '#contents'],
    meta: [['Author', 'Thomas Aquinas'], ['Written', '1259–1265'], ['Divided by', 'Book · Chapter'], ['Languages', 'Latin, English']],
    paras: [
      '“My mouth shall meditate truth” (Prov. 8:7, Vulgate). Thomas opens the Summa Contra Gentiles with the wise man’s office: to speak the truth and refute the error opposed to it.',
      'Its four books move from what reason can know of God, through creation and providence, to the truths only revelation gives: the Trinity, the Incarnation, the sacraments and the last things.',
      'The Leonine Latin and the English Dominican translation of 1924 are being keyed. Until then the contents list every book and chapter.'
    ],
    editions: ['leonine_scg', 'dominicans_scg'] });

  // Early church
  add({ id: 'didache', collection: 'early', title: 'Didache', icon: 'bread', img: 'bread', alt: 'A loaf and a cup, drawn in dots',
    kick: 'The Teaching of the Twelve Apostles', status: 'partial', date: 'c. 50–120', headline: 'There are two ways, one of life and one of death.',
    primary: ['Read chapter 1', 'read.html?t=didache-1'], secondary: ['Chapter 9 · Eucharist', 'read.html?t=didache-9'],
    meta: [['Found', 'Constantinople, 1873'], ['Chapters', '16'], ['Divided by', 'Chapter · Verse'], ['Languages', 'Greek, English']],
    paras: [
      'The Didache is a short manual of the earliest church: the two ways of life and death, then baptism, fasting, prayer, the Eucharist, and how to receive teachers and prophets.',
      'Lost for centuries, it was found in a manuscript of 1056 in Constantinople and published by Bryennios in 1883.',
      'Atrium gives Lightfoot’s Greek beside the Roberts–Donaldson English, verse by verse.'
    ],
    thumbs: [['Chapter · Greek and English', 'par'], ['Chapters · 1 to 16', 'toc']],
    editions: ['lightfoot', 'anf7'] });
})();

// A scripture book as a work, made on demand.
A.bookWork = function (id) {
  if (A.WORKS[id]) return A.WORKS[id];
  const all = A.BOOKS.ot.concat(A.BOOKS.nt);
  const b = all.find((x) => x[0] === id);
  if (!b) return null;
  const ot = A.BOOKS.ot.includes(b);
  return { id: b[0], title: b[1], collection: 'scripture', icon: 'book', img: 'book', alt: 'An open book on a lectern, drawn in dots', status: 'planned', book: b[0],
    kick: (ot ? 'Old' : 'New') + ' Testament', headline: b[1] + '.', meta: [['Testament', ot ? 'Old' : 'New'], ['Chapters', String(b[3])], ['Languages', ot ? 'Hebrew, English' : 'Greek, English'], ['Study', 'Strong’s, cross-refs']],
    paras: [b[1] + ' is listed and waiting to be keyed. Its chapters open to an empty page until then.'], editions: ot ? ['wlc', 'kjv'] : ['tr', 'kjv'] };
};

// Contents of the bigger works.
A.TOC = {
  st: [
    { label: 'Prima Pars', sub: 'God, creation, the angels, man', n: '119 questions', kids: [
      ['q. 1', 'The nature and extent of sacred doctrine'], ['q. 2', 'The existence of God', [['a. 1', 'Whether the existence of God is self-evident?'], ['a. 2', 'Whether it can be demonstrated that God exists?'], ['a. 3', 'Whether God exists?', 'st-1-2-3']]],
      ['q. 3', 'The simplicity of God'], ['q. 4', 'The perfection of God'], ['q. 5', 'Goodness in general'], ['q. 6', 'The goodness of God'], ['q. 7', 'The infinity of God'],
      ['q. 8', 'The existence of God in things'], ['q. 9', 'The immutability of God'], ['q. 10', 'The eternity of God'], ['q. 11', 'The unity of God'], ['q. 12', 'How God is known by us'], ['q. 13', 'The names of God'] ] },
    { label: 'Prima Secundae', sub: 'Man’s last end, acts, passions, habits, law, grace', n: '114 questions', kids: [] },
    { label: 'Secunda Secundae', sub: 'The virtues, theological and cardinal; states of life', n: '189 questions', kids: [] },
    { label: 'Tertia Pars', sub: 'Christ, the sacraments', n: '90 questions', kids: [] },
    { label: 'Supplementum', sub: 'Completed after Thomas’s death from his Sentences commentary', n: '99 questions', kids: [] }
  ],
  scg: [
    { label: 'Book I', sub: 'God', n: '102 chapters', kids: [] },
    { label: 'Book II', sub: 'Creation', n: '101 chapters', kids: [] },
    { label: 'Book III', sub: 'Providence', n: '163 chapters', kids: [] },
    { label: 'Book IV', sub: 'Salvation: the truths of revelation', n: '97 chapters', kids: [] }
  ],
  wcf: [
    { label: 'Chapters I–XI', sub: 'Scripture, God, decree, creation, providence, the fall, covenant, Christ, free will, calling, justification', n: '11', kids: [
      ['I', 'Of the Holy Scripture', 'wcf-1'], ['II', 'Of God, and of the Holy Trinity'], ['III', 'Of God’s Eternal Decree'], ['IV', 'Of Creation'], ['V', 'Of Providence'],
      ['VI', 'Of the Fall of Man, of Sin, and of the Punishment thereof'], ['VII', 'Of God’s Covenant with Man'], ['VIII', 'Of Christ the Mediator'], ['IX', 'Of Free Will'], ['X', 'Of Effectual Calling'], ['XI', 'Of Justification'] ] },
    { label: 'Chapters XII–XXIV', sub: 'Adoption to marriage', n: '13', kids: [] },
    { label: 'Chapters XXV–XXXIII', sub: 'The Church, sacraments, censures, synods, the last things', n: '9', kids: [] }
  ],
  heidelberg: [
    { label: 'Lord’s Day 1', sub: 'Our only comfort', n: 'Q. 1–2', kids: [['Q. 1', 'What is thy only comfort in life and in death?', 'heidelberg-1#q1'], ['Q. 2', 'How many things are necessary for thee to know?', 'heidelberg-1#q2']] },
    { label: 'Part I', sub: 'Of the misery of man · Lord’s Days 2–4', n: 'Q. 3–11', kids: [] },
    { label: 'Part II', sub: 'Of man’s redemption · Lord’s Days 5–31', n: 'Q. 12–85', kids: [] },
    { label: 'Part III', sub: 'Of thankfulness · Lord’s Days 32–52', n: 'Q. 86–129', kids: [] }
  ],
  didache: [
    { label: 'The two ways', sub: 'Chapters 1–6', n: '6', kids: [['1', 'The two ways; the first commandment', 'didache-1'], ['2', 'The second commandment: grave sin forbidden'], ['3', 'Other sins forbidden'], ['4', 'Various precepts'], ['5', 'The way of death'], ['6', 'Against false teachers']] },
    { label: 'Worship', sub: 'Chapters 7–10', n: '4', kids: [['7', 'Concerning baptism'], ['8', 'Fasting and prayer'], ['9', 'The Eucharist', 'didache-9'], ['10', 'Prayer after communion']] },
    { label: 'The church’s order', sub: 'Chapters 11–16', n: '6', kids: [['11', 'Teachers, apostles and prophets'], ['12', 'Receiving Christians'], ['13', 'Support of prophets'], ['14', 'The assembly on the Lord’s Day'], ['15', 'Bishops and deacons; reproof'], ['16', 'Watchfulness; the coming of the Lord']] }
  ],
  ccc: [
    { label: 'Prologue', sub: 'Life of man: to know and love God', n: '¶ 1–25', kids: [] },
    { label: 'Part One', sub: 'The Profession of Faith', n: '¶ 26–1065', kids: [['§ 1', 'I believe, we believe · ¶ 26–184'], ['§ 2', 'The profession of the Christian faith · ¶ 185–1065']] },
    { label: 'Part Two', sub: 'The Celebration of the Christian Mystery', n: '¶ 1066–1690', kids: [['§ 1', 'The sacramental economy · ¶ 1076–1209'], ['§ 2', 'The seven sacraments of the Church · ¶ 1210–1690']] },
    { label: 'Part Three', sub: 'Life in Christ', n: '¶ 1691–2557', kids: [['§ 1', 'Man’s vocation: life in the Spirit · ¶ 1699–2051'], ['§ 2', 'The Ten Commandments · ¶ 2052–2557']] },
    { label: 'Part Four', sub: 'Christian Prayer', n: '¶ 2558–2865', kids: [['§ 1', 'Prayer in the Christian life · ¶ 2558–2758'], ['§ 2', 'The Lord’s Prayer · ¶ 2759–2865']] }
  ]
};

A.UPDATES = [
  ['ST I', '8 Dec 2026', 'Prima Pars, q. 2, a. 3 is in: the five ways, Latin and English.'],
  ['Hebrew', '2 Dec 2026', 'Genesis 1 shows full vowel points, with a word-by-word interlinear.'],
  ['Strong’s', '28 Nov 2026', 'Tap a Greek or Hebrew word to open its lexicon entry.'],
  ['WCF', '19 Nov 2026', 'Westminster chapter I, with the 1648 proofs under each section.']
];

A.LANGS = { en: 'English', he: 'Hebrew', grc: 'Greek', la: 'Latin', de: 'German' };
A.STATUS = { ready: 'Ready', partial: 'In progress', planned: 'Planned', link: 'Linked' };
A.coll = (id) => A.COLLECTIONS.find((c) => c.id === id);
A.worksIn = (cid) => Object.values(A.WORKS).filter((w) => w.collection === cid);
