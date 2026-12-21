"""The 66 books shared by every import. One row per book; every other table derives from it.
slug, name, short, OSIS (OpenBible / OSHB), STEP code, Nestle1904 name, group"""
ROWS = """
genesis|Genesis|Gen|Gen|Gen||law
exodus|Exodus|Exod|Exod|Exo||law
leviticus|Leviticus|Lev|Lev|Lev||law
numbers|Numbers|Num|Num|Num||law
deuteronomy|Deuteronomy|Deut|Deut|Deu||law
joshua|Joshua|Josh|Josh|Jos||history
judges|Judges|Judg|Judg|Jdg||history
ruth|Ruth|Ruth|Ruth|Rut||history
1-samuel|1 Samuel|1 Sam|1Sam|1Sa||history
2-samuel|2 Samuel|2 Sam|2Sam|2Sa||history
1-kings|1 Kings|1 Kgs|1Kgs|1Ki||history
2-kings|2 Kings|2 Kgs|2Kgs|2Ki||history
1-chronicles|1 Chronicles|1 Chr|1Chr|1Ch||history
2-chronicles|2 Chronicles|2 Chr|2Chr|2Ch||history
ezra|Ezra|Ezra|Ezra|Ezr||history
nehemiah|Nehemiah|Neh|Neh|Neh||history
esther|Esther|Esth|Esth|Est||history
job|Job|Job|Job|Job||wisdom
psalms|Psalms|Ps|Ps|Psa||wisdom
proverbs|Proverbs|Prov|Prov|Pro||wisdom
ecclesiastes|Ecclesiastes|Eccl|Eccl|Ecc||wisdom
song-of-solomon|Song of Solomon|Song|Song|Sng||wisdom
isaiah|Isaiah|Isa|Isa|Isa||prophets
jeremiah|Jeremiah|Jer|Jer|Jer||prophets
lamentations|Lamentations|Lam|Lam|Lam||prophets
ezekiel|Ezekiel|Ezek|Ezek|Ezk||prophets
daniel|Daniel|Dan|Dan|Dan||prophets
hosea|Hosea|Hos|Hos|Hos||prophets
joel|Joel|Joel|Joel|Jol||prophets
amos|Amos|Amos|Amos|Amo||prophets
obadiah|Obadiah|Obad|Obad|Oba||prophets
jonah|Jonah|Jonah|Jonah|Jon||prophets
micah|Micah|Mic|Mic|Mic||prophets
nahum|Nahum|Nah|Nah|Nam||prophets
habakkuk|Habakkuk|Hab|Hab|Hab||prophets
zephaniah|Zephaniah|Zeph|Zeph|Zep||prophets
haggai|Haggai|Hag|Hag|Hag||prophets
zechariah|Zechariah|Zech|Zech|Zec||prophets
malachi|Malachi|Mal|Mal|Mal||prophets
matthew|Matthew|Matt|Matt|Mat|Matt|gospels
mark|Mark|Mark|Mark|Mrk|Mark|gospels
luke|Luke|Luke|Luke|Luk|Luke|gospels
john|John|John|John|Jhn|John|gospels
acts|Acts|Acts|Acts|Act|Acts|gospels
romans|Romans|Rom|Rom|Rom|Rom|paul
1-corinthians|1 Corinthians|1 Cor|1Cor|1Co|1Cor|paul
2-corinthians|2 Corinthians|2 Cor|2Cor|2Co|2Cor|paul
galatians|Galatians|Gal|Gal|Gal|Gal|paul
ephesians|Ephesians|Eph|Eph|Eph|Eph|paul
philippians|Philippians|Phil|Phil|Php|Phil|paul
colossians|Colossians|Col|Col|Col|Col|paul
1-thessalonians|1 Thessalonians|1 Thess|1Thess|1Th|1Thess|paul
2-thessalonians|2 Thessalonians|2 Thess|2Thess|2Th|2Thess|paul
1-timothy|1 Timothy|1 Tim|1Tim|1Ti|1Tim|paul
2-timothy|2 Timothy|2 Tim|2Tim|2Ti|2Tim|paul
titus|Titus|Titus|Titus|Tit|Titus|paul
philemon|Philemon|Phlm|Phlm|Phm|Phlm|paul
hebrews|Hebrews|Heb|Heb|Heb|Heb|letters
james|James|Jas|Jas|Jas|Jas|letters
1-peter|1 Peter|1 Pet|1Pet|1Pe|1Pet|letters
2-peter|2 Peter|2 Pet|2Pet|2Pe|2Pet|letters
1-john|1 John|1 John|1John|1Jn|1John|letters
2-john|2 John|2 John|2John|2Jn|2John|letters
3-john|3 John|3 John|3John|3Jn|3John|letters
jude|Jude|Jude|Jude|Jud|Jude|letters
revelation|Revelation|Rev|Rev|Rev|Rev|letters
"""
KEYS = ('slug', 'name', 'short', 'osis', 'step', 'n1904', 'group')
BOOKS = [dict(zip(KEYS, line.split('|')), i=i) for i, line in enumerate(ROWS.strip().splitlines())]
BY_NAME = {b['name']: b for b in BOOKS}
BY_NAME['Psalm'] = BY_NAME['Psalms']
BY_NAME['Song of Songs'] = BY_NAME['Song of Solomon']
BY_OSIS = {b['osis']: b for b in BOOKS}
BY_STEP = {b['step']: b for b in BOOKS}
assert len(BOOKS) == 66
