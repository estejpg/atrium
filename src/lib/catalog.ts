/** What Atrium holds or intends to hold besides Scripture. `state` is the truth about each work:
 *  nothing here is readable yet, so nothing here is a link. Editions are candidates until they pass
 *  the same checks as Scripture (data/sources.json, docs/SOURCES.md). */
export type Work = { name: string; note?: string };
export type Collection = { id: string; name: string; icon: string; line: string; candidate: string; works: Work[]; blocked?: string };

export const collections: Collection[] = [
	{ id: 'deutero', name: 'Deuterocanon', icon: 'book', line: 'Tobit to 2 Maccabees, with the additions to Esther and Daniel', candidate: 'World English Bible, public domain; Clementine Vulgate for the Latin',
		works: ['Tobit', 'Judith', 'Esther (Greek)', 'Wisdom', 'Sirach', 'Baruch', 'Daniel (Greek)', '1 Maccabees', '2 Maccabees'].map((name) => ({ name })) },
	{ id: 'creeds', name: 'Creeds', icon: 'scroll', line: 'Early and later professions of faith', candidate: 'Schaff, Creeds of Christendom (1877), public domain, with Greek and Latin',
		works: [{ name: 'Apostles’ Creed' }, { name: 'Nicene Creed' }, { name: 'Definition of Chalcedon' }, { name: 'Athanasian Creed' }, { name: 'Tridentine Profession' }] },
	{ id: 'councils', name: 'Councils', icon: 'dome', line: 'The seven ecumenical councils, then Lateran IV to Vatican II', candidate: 'Percival, NPNF II.14 (1900); Waterworth’s Trent (1848), both public domain',
		works: [{ name: 'Nicaea I', note: '325' }, { name: 'Constantinople I', note: '381' }, { name: 'Ephesus', note: '431' }, { name: 'Chalcedon', note: '451' }, { name: 'Constantinople II', note: '553' }, { name: 'Constantinople III', note: '681' }, { name: 'Nicaea II', note: '787' }, { name: 'Lateran IV', note: '1215' }, { name: 'Lyons II', note: '1274' }, { name: 'Florence', note: '1439' }, { name: 'Trent', note: '1563' }, { name: 'Vatican I', note: '1870' }, { name: 'Vatican II', note: '1965' }] },
	{ id: 'catechism', name: 'Catechism', icon: 'book', line: 'Catechism of the Catholic Church, by paragraph', candidate: 'None open: the text is under Vatican copyright', blocked: 'Needs permission; until then, numbered links to the official text',
		works: [{ name: 'Profession of Faith', note: '26–1065' }, { name: 'Celebration of the Mystery', note: '1066–1690' }, { name: 'Life in Christ', note: '1691–2557' }, { name: 'Christian Prayer', note: '2558–2865' }] },
	{ id: 'confessions', name: 'Confessions', icon: 'quill', line: 'Protestant and Reformed confessions and catechisms', candidate: 'Schaff, Creeds of Christendom vol. III (1877), public domain',
		works: ['Augsburg Confession', 'Thirty-Nine Articles', 'Belgic Confession', 'Heidelberg Catechism', 'Second Helvetic Confession', 'Canons of Dort', 'Westminster Confession', 'Westminster Shorter Catechism', 'London Baptist Confession'].map((name) => ({ name })) },
	{ id: 'aquinas', name: 'Aquinas', icon: 'quill', line: 'Summa Theologiae and Summa Contra Gentiles, Latin beside English', candidate: 'English Dominican translations (1911–25; 1923–29), public domain; Leonine Latin, digital copy to be cleared',
		works: [{ name: 'Summa Theologiae', note: 'I' }, { name: 'Summa Theologiae', note: 'I–II' }, { name: 'Summa Theologiae', note: 'II–II' }, { name: 'Summa Theologiae', note: 'III, Suppl.' }, { name: 'Summa Contra Gentiles', note: 'I–IV' }] },
	{ id: 'early', name: 'Early Church', icon: 'lamp', line: 'The Teaching of the Twelve Apostles', candidate: 'Lightfoot, Apostolic Fathers (1891), public domain, Greek and English',
		works: [{ name: 'Didache', note: '16 chapters' }] }
];
