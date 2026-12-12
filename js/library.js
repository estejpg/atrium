const groups = {
  scripture: ['Scripture', 'book-open'],
  creeds: ['Creeds', 'cross'],
  councils: ['Councils', 'landmark'],
  catechism: ['Catechism', 'book'],
  confessions: ['Confessions', 'wine'],
  aquinas: ['Aquinas', 'graduation-cap'],
  early: ['Early Church', 'church'],
}
const testaments = { ot: 'Old Testament', nt: 'New Testament' }
const books = Object.fromEntries(
  scripture.index.map(([code, name, counts], i) => [
    name.toLowerCase().replaceAll(' ', '-'),
    {
      code,
      name,
      title: ['John', 'Luke', 'Mark', 'Matthew'].includes(name) ? 'Gospel of ' + name : name,
      counts,
      testament: i < 39 ? 'ot' : 'nt',
      group: 'scripture',
      language: i < 39 ? 'Hebrew' : 'Greek',
    },
  ]),
)
const introductions = {
  john: [
    'John the Apostle',
    'c. AD 90–100',
    'The Gospel of John opens before the creation of the world. Its first words echo Genesis, but here the story turns on the Word who became flesh and lived among us.',
    'John tells of a wedding at Cana, a conversation at a well, and a friend called out of a tomb. Near the end of the Gospel, he tells us why he chose these signs (John 20:30–31).',
  ],
  genesis: [
    'Moses',
    'Pentateuch',
    'Genesis begins with the creation of the heavens and the earth. From the call of Abraham, the story follows one family through four generations, ending in Egypt.',
  ],
  psalms: [
    'David and others',
    'Five books',
    'The Psalms bring the reader into the prayers of Israel. Songs of praise stand alongside laments, pleas for mercy and songs for the journey to Jerusalem.',
  ],
}
const works = {}
function work(id, group, title, period, summary, source, sections, kind = 'Selections', url = '') {
  works[id] = { id, group, title, period, summary, source, sections, kind, url }
}
const schaff = 'Philip Schaff, The Creeds of Christendom, vol. II (1877)'
const conf = 'Philip Schaff, The Creeds of Christendom, vol. III (1877)'
const percival = 'H. R. Percival, The Seven Ecumenical Councils, NPNF II, vol. XIV (1900)'
const vatican = 'https://www.vatican.va/'
work(
  'apostles',
  'creeds',
  'Apostles’ Creed',
  'Early · received text',
  'A baptismal profession of faith arranged around the Father, the Son and the Holy Spirit.',
  schaff,
  [
    ['The Father', 'I believe in God the Father Almighty, Maker of heaven and earth.'],
    [
      'The Son',
      'And in Jesus Christ his only Son our Lord; who was conceived by the Holy Ghost, born of the Virgin Mary; suffered under Pontius Pilate, was crucified, dead, and buried; he descended into hell; the third day he rose again from the dead; he ascended into heaven, and sitteth on the right hand of God the Father Almighty; from thence he shall come to judge the quick and the dead.',
    ],
    [
      'The Holy Spirit',
      'I believe in the Holy Ghost; the holy catholic Church; the communion of saints; the forgiveness of sins; the resurrection of the body; and the life everlasting. Amen.',
    ],
  ],
  'Creed',
)
work(
  'nicene',
  'creeds',
  'Nicene Creed',
  'Early · 381',
  'The creed associated with Constantinople expands the confession of Nicaea. This form follows the Eastern text, without the later Latin addition to the article on the Holy Spirit.',
  percival,
  [
    [
      'The Father',
      'We believe in one God, the Father Almighty, maker of heaven and earth, and of all things visible and invisible.',
    ],
    [
      'The Son',
      'And in one Lord Jesus Christ, the only-begotten Son of God, begotten of the Father before all worlds, Light of Light, very God of very God, begotten, not made, being of one substance with the Father; by whom all things were made; who, for us men, and for our salvation, came down from heaven, and was incarnate by the Holy Ghost of the Virgin Mary, and was made man; he was crucified for us under Pontius Pilate, and suffered, and was buried; and the third day he rose again, according to the Scriptures, and ascended into heaven, and sitteth on the right hand of the Father; from thence he shall come again, with glory, to judge both the quick and the dead; whose kingdom shall have no end.',
    ],
    [
      'The Holy Spirit and the Church',
      'And in the Holy Ghost, the Lord and Giver of life, who proceedeth from the Father, who with the Father and the Son together is worshipped and glorified, who spake by the Prophets. And in one holy catholic and apostolic Church. We acknowledge one Baptism for the remission of sins. We look for the Resurrection of the dead, and the life of the world to come. Amen.',
    ],
  ],
  'Creed',
)
work(
  'athanasian',
  'creeds',
  'Athanasian Creed',
  'Later · 5th–6th century',
  'A Latin confession traditionally known by its opening words, Quicunque vult.',
  schaff,
  [
    [
      'Articles 1–4',
      'Whosoever will be saved: before all things it is necessary that he hold the Catholic Faith: Which Faith except every one do keep whole and undefiled: without doubt he shall perish everlastingly.\nAnd the Catholic Faith is this: That we worship one God in Trinity, and Trinity in Unity; Neither confounding the Persons: nor dividing the Substance.',
    ],
    [
      'Articles 28–30',
      'He therefore that will be saved must thus think of the Trinity.\nFurthermore it is necessary to everlasting salvation: that he also believe rightly the Incarnation of our Lord Jesus Christ. For the right Faith is, that we believe and confess: that our Lord Jesus Christ, the Son of God, is God and Man.',
    ],
  ],
)
work(
  'trent-creed',
  'creeds',
  'Creed of Pius IV',
  'Later · 1564',
  'The profession of faith issued after the Council of Trent opens with the Nicene Creed and continues with articles on Catholic teaching.',
  schaff + ' · Latin',
  [
    [
      'Traditions',
      'Apostolicas et ecclesiasticas traditiones, reliquasque ejusdem Ecclesiæ observationes et constitutiones firmissime admitto et amplector.',
    ],
    [
      'Scripture',
      'Item sacram Scripturam juxta eum sensum, quem tenuit et tenet sancta mater Ecclesia, cujus est judicare de vero sensu et interpretatione sacrarum Scripturarum, admitto; nec eam unquam, nisi juxta unanimem consensum Patrum accipiam et interpretabor.',
    ],
  ],
)
const councils = [
  [
    'nicaea',
    'Nicaea I',
    '325',
    'The first council at Nicaea addressed the teaching of Arius. Its creed uses “of one substance” to describe the relation of the Son to the Father.',
    'The Creed of Nicaea',
    'We believe in one God, the Father Almighty, maker of all things visible and invisible.',
  ],
  [
    'constantinople',
    'Constantinople I',
    '381',
    'The bishops gathered in Constantinople reaffirmed Nicaea. The longer creed associated with this council speaks of the Holy Spirit as the giver of life.',
    'Canon III',
    'The Bishop of Constantinople, however, shall have the prerogative of honour after the Bishop of Rome; because Constantinople is New Rome.',
  ],
  [
    'ephesus',
    'Ephesus',
    '431',
    'The dispute over the title Theotokos, or God-bearer, concerned the unity of Christ. The council upheld Cyril of Alexandria against Nestorius.',
    'First anathema of Cyril',
    'If anyone will not confess that the Emmanuel is very God, and that therefore the Holy Virgin is the Mother of God (Θεοτόκος), inasmuch as in the flesh she bore the Word of God made flesh: let him be anathema.',
  ],
  [
    'chalcedon',
    'Chalcedon',
    '451',
    'The definition of Chalcedon speaks of Christ in two natures. Four adverbs guard against both the blending of the natures and the division of the person.',
    'Definition of faith',
    'one and the same Christ, Son, Lord, Only-begotten, to be acknowledged in two natures, inconfusedly, unchangeably, indivisibly, inseparably',
  ],
  [
    'constantinople-ii',
    'Constantinople II',
    '553',
    'The fifth council considered the writings known as the Three Chapters. Its anathemas return to the question of who was born, suffered and died.',
    'Anathema X',
    'If anyone does not confess that our Lord Jesus Christ, who was crucified in the flesh, is true God and the Lord of glory and one of the Holy Trinity: let him be anathema.',
  ],
  [
    'constantinople-iii',
    'Constantinople III',
    '680–681',
    'The sixth council addressed whether Christ possesses both a human and a divine will. Its definition connects the two wills to the two natures confessed at Chalcedon.',
    'Definition of faith',
    'And we proclaim equally two natural wills in him and two natural operations indivisibly, inconvertibly, inseparably, inconfusedly, according to the teaching of the holy Fathers.',
  ],
  [
    'nicaea-ii',
    'Nicaea II',
    '787',
    'The seventh council distinguished the honour given to images from the worship due to God alone.',
    'Definition of faith',
    'For the honour which is paid to the image passes on to that which the image represents, and he who reveres the image reveres in it the subject represented.',
  ],
  [
    'lateran',
    'Lateran IV',
    '1215',
    'The first constitution opens with a profession of faith. Later canons concern preaching, education and the annual confession of sins.',
    'Firmiter credimus · 1',
    'Firmiter credimus et simpliciter confitemur, quod unus solus est verus Deus, aeternus et immensus, omnipotens, incommutabilis, incomprehensibilis et ineffabilis, Pater et Filius et Spiritus Sanctus.',
  ],
  [
    'lyons',
    'Lyons II',
    '1274',
    'The council sought reunion between the Latin and Greek churches and set rules for the election of a pope. The opening constitution addresses the procession of the Holy Spirit.',
    'Fideli ac devota · 1',
    'Fideli ac devota professione fatemur, quod Spiritus Sanctus aeternaliter ex Patre et Filio, non tamquam ex duobus principiis, sed tamquam ex uno principio, non duabus spirationibus, sed unica spiratione procedit.',
  ],
  [
    'florence',
    'Florence',
    '1438–1445',
    'At Ferrara and Florence, delegates debated the language of the creed. The decree for the Greeks opens with an invitation drawn from the Psalms.',
    'Laetentur caeli · 1439',
    'Laetentur caeli et exsultet terra. Sublatus est enim de medio paries, qui occidentalem orientalemque dividebat ecclesiam, et pax atque concordia rediit.',
  ],
  [
    'trent',
    'Trent',
    '1545–1563',
    'Over twenty-five sessions, the council addressed Scripture, justification, the sacraments and the reform of church life.',
    'Session VI · Canon I',
    'If any one saith, that man may be justified before God by his own works, whether done through the teaching of human nature, or that of the law, without the grace of God through Jesus Christ; let him be anathema.',
    'J. Waterworth, The Canons and Decrees of the Sacred and Œcumenical Council of Trent (1848)',
  ],
  [
    'vatican-i',
    'Vatican I',
    '1869–1870',
    'Dei Filius considers the relation of faith to reason. Pastor aeternus turns to the office of the bishop of Rome.',
    'Dei Filius · Chapter IV',
    'Verum etsi fides sit supra rationem, nulla tamen umquam inter fidem et rationem vera dissensio esse potest.',
    schaff + ' · Latin',
  ],
]
councils.forEach(([id, title, year, summary, label, text, source], i) =>
  work(
    id,
    'councils',
    title,
    year,
    summary,
    source || (i < 7 ? percival : 'H. Denzinger, Enchiridion symbolorum, 10th ed. (1908) · Latin'),
    [[label, text]],
    'Excerpt',
  ),
)
work(
  'vatican-ii',
  'councils',
  'Vatican II',
  '1962–1965',
  'The council issued sixteen documents. Its four constitutions offer a route through the collection.',
  'Second Vatican Council, constitutions (1963–1965)',
  [
    [
      'Sacrosanctum Concilium',
      'The constitution on the sacred liturgy starts from the place of worship in the life of the Church. Read articles 7 and 14 together for the presence of Christ in the liturgy and the participation of the whole assembly.',
    ],
    [
      'Lumen gentium',
      'The first two chapters move from biblical images of the Church to the people of God. Chapter five takes up the call to holiness across different states of life.',
    ],
    [
      'Dei Verbum',
      'The first chapter asks how God makes himself known. Chapters two and three consider how revelation is handed on and how the books of Scripture are to be read.',
    ],
    [
      'Gaudium et spes',
      'The first part considers the human person and community. The second applies those themes to family life, culture, work, politics and peace.',
    ],
  ],
  'Reading guide',
  vatican + 'archive/hist_councils/ii_vatican_council/index.htm',
)
work(
  'ccc',
  'catechism',
  'Catechism of the Catholic Church',
  '1992 · revised 1997',
  'A guide to the Catechism’s four parts, with the paragraph numbers used across editions.',
  'Catechism of the Catholic Church, 2nd edition (1997)',
  [
    [
      'I. The profession of faith',
      'Paragraphs 26–1065\nThe first section asks how a person comes to believe. The second follows the articles of the Apostles’ Creed, with the Nicene Creed alongside it. Read §§185–197 for the place of these two professions in the Church.',
    ],
    [
      'II. The celebration of the Christian mystery',
      'Paragraphs 1066–1690\nThe account of the liturgy leads into the seven sacraments. The ordering begins with Baptism, Confirmation and the Eucharist (§§1210–1419), followed by healing and service.',
    ],
    [
      'III. Life in Christ',
      'Paragraphs 1691–2557\nThe opening chapters examine freedom, conscience and virtue. From §2052 the Ten Commandments give structure to the discussion of love of God and neighbour.',
    ],
    [
      'IV. Christian prayer',
      'Paragraphs 2558–2865\nThe first section traces prayer through the biblical story and the life of the Church. The final section turns to the Lord’s Prayer, taking up its seven petitions in order (§§2803–2854).',
    ],
  ],
  'Reading guide',
  vatican + 'archive/ENG0015/_INDEX.HTM',
)
work(
  'wcf',
  'confessions',
  'Westminster Confession',
  '1646 · Reformed',
  'The Westminster Assembly arranged its confession in thirty-three chapters. These passages consider Scripture and the end of human life.',
  conf,
  [
    [
      'I.4 · Of the Holy Scripture',
      'The authority of the Holy Scripture, for which it ought to be believed and obeyed, dependeth not upon the testimony of any man or church, but wholly upon God (who is truth itself), the author thereof; and therefore it is to be received, because it is the Word of God.',
    ],
    [
      'I.9 · Interpreting Scripture',
      'The infallible rule of interpretation of Scripture is the Scripture itself; and therefore, when there is a question about the true and full sense of any Scripture (which is not manifold, but one), it must be searched and known by other places that speak more clearly.',
    ],
    [
      'IV.1 · Of creation',
      'It pleased God the Father, Son, and Holy Ghost, for the manifestation of the glory of his eternal power, wisdom, and goodness, in the beginning, to create, or make of nothing, the world, and all things therein, whether visible or invisible, in the space of six days, and all very good.',
    ],
  ],
)
work(
  'augsburg',
  'confessions',
  'Augsburg Confession',
  '1530 · Lutheran',
  'Presented at the Diet of Augsburg, the confession sets out the teaching of the Lutheran churches.',
  conf,
  [
    [
      'Article IV · Of justification',
      'Also they teach that men can not be justified before God by their own strength, merits, or works, but are freely justified for Christ’s sake through faith, when they believe that they are received into favor, and their sins forgiven for Christ’s sake, who by his death hath satisfied for our sins. This faith doth God impute for righteousness before him. Rom. iii. and iv.',
    ],
  ],
  'Excerpt',
)
work(
  'belgic',
  'confessions',
  'Belgic Confession',
  '1561 · Reformed',
  'The confession opens with the nature of God and the means by which he is known.',
  conf,
  [
    [
      'Article I · There is one only God',
      'We all believe with the heart, and confess with the mouth, that there is one only simple and spiritual Being, which we call God; and that he is eternal, incomprehensible, invisible, immutable, infinite, almighty, perfectly wise, just, good, and the overflowing fountain of all good.',
    ],
  ],
  'Excerpt',
)
work(
  'heidelberg',
  'confessions',
  'Heidelberg Catechism',
  '1563 · Reformed',
  'The catechism begins with a personal question about comfort. Its answer gives the outline of the work.',
  conf,
  [
    [
      'Lord’s Day 1 · Question 1',
      'What is thy only comfort in life and in death?\nThat I, with body and soul, both in life and in death, am not my own, but belong to my faithful Saviour Jesus Christ, who, with his precious blood, has fully satisfied for all my sins, and redeemed me from all the power of the devil; and so preserves me that without the will of my Father in heaven not a hair can fall from my head; yea, that all things must work together for my salvation. Wherefore, by his Holy Spirit, he also assures me of eternal life, and makes me heartily willing and ready henceforth to live unto him.',
    ],
    [
      'Lord’s Day 1 · Question 2',
      'How many things are necessary for thee to know, that thou in this comfort mayest live and die happy?\nThree things: First, the greatness of my sin and misery. Secondly, how I am redeemed from all my sins and misery. Thirdly, how I am to be thankful to God for such redemption.',
    ],
  ],
)
work(
  'summa',
  'aquinas',
  'Summa Theologiae',
  '1265–1274',
  'Thomas Aquinas writes for beginning students of theology. Each article starts with objections, turns to an argument on the other side and gives a reasoned answer before returning to the objections.',
  'Fathers of the English Dominican Province, 2nd ed. (1920)',
  [
    [
      'Prologue',
      'Because the doctor of Catholic truth ought not only to teach the proficient, but also to instruct beginners (according to the Apostle: As unto little ones in Christ, I gave you milk to drink, not meat—1 Cor. iii. 1, 2), we purpose in this book to treat of whatever belongs to the Christian religion, in such a way as may tend to the instruction of beginners.',
    ],
    [
      'I, q. 1, a. 1 · The need for sacred doctrine',
      'I answer that, It was necessary for man’s salvation that there should be a knowledge revealed by God besides philosophical science built up by human reason. Firstly, indeed, because man is directed to God, as to an end that surpasses the grasp of his reason: The eye hath not seen, O God, besides Thee, what things Thou hast prepared for them that wait for Thee (Isa. lxiv. 4). But the end must first be known by men who are to direct their thoughts and actions to the end. Hence it was necessary for the salvation of man that certain truths which exceed human reason should be made known to him by divine revelation.',
    ],
    [
      'I, q. 2, a. 3 · Whether God exists',
      'Objection 1. It seems that God does not exist; because if one of two contraries be infinite, the other would be altogether destroyed. But the word “God” means that He is infinite goodness. If, therefore, God existed, there would be no evil discoverable; but there is evil in the world. Therefore God does not exist.',
    ],
    [
      'I, q. 2, a. 3 · The first way',
      'I answer that, The existence of God can be proved in five ways.\nThe first and more manifest way is the argument from motion. It is certain, and evident to our senses, that in the world some things are in motion. Now whatever is in motion is put in motion by another, for nothing can be in motion except it is in potentiality to that towards which it is in motion; whereas a thing moves inasmuch as it is in act.',
    ],
    [
      'I, q. 2, a. 3 · Reply to objection 1',
      'As Augustine says (Enchiridion xi): “Since God is the highest good, He would not allow any evil to exist in His works, unless His omnipotence and goodness were such as to bring good even out of evil.” This is part of the infinite goodness of God, that He should allow evil to exist, and out of it produce good.',
    ],
  ],
)
work(
  'scg',
  'aquinas',
  'Summa Contra Gentiles',
  'c. 1259–1265',
  'In the opening chapters Thomas Aquinas considers the work of the wise person and the pursuit of truth.',
  'Thomas Aquinas, Summa contra Gentiles, Leonine edition, vol. XIII (1918) · Latin',
  [
    [
      'I, 1 · Quod sit officium sapientis',
      'Veritatem meditabitur guttur meum, et labia mea detestabuntur impium. Prov. 8, 7.\nMultitudinis usus, quem in rebus nominandis sequendum Philosophus censet, communiter obtinuit ut sapientes dicantur qui res directe ordinant et eas bene gubernant.',
    ],
    [
      'I, 2 · Quae sit auctoris intentio',
      'Inter omnia vero hominum studia sapientiae studium est perfectius, sublimius et utilius et iucundius. Perfectius quidem, quia inquantum homo sapientiae studio dat operam, intantum verae beatitudinis iam aliquam partem habet.',
    ],
  ],
)
work(
  'didache',
  'early',
  'Didache',
  'Late 1st–early 2nd century',
  'The Teaching of the Twelve Apostles opens with two ways of life. Its later chapters give directions for worship and hospitality.',
  'M. B. Riddle, The Teaching of the Twelve Apostles, Ante-Nicene Fathers, vol. VII (1886)',
  [
    [
      'Chapter I · The two ways',
      'There are two ways, one of life and one of death, but a great difference between the two ways. The way of life, then, is this: First, thou shalt love God who made thee; second, thy neighbour as thyself; and all things whatsoever thou wouldst should not occur to thee, thou also to another do not do.',
    ],
    [
      'Chapter VII · Baptism',
      'And concerning baptism, thus baptize ye: Having first said all these things, baptize into the name of the Father, and of the Son, and of the Holy Spirit, in living water. But if thou have not living water, baptize into other water; and if thou canst not in cold, in warm.',
    ],
    [
      'Chapter IX · The Eucharist',
      'Now concerning the Thanksgiving (Eucharist), thus give thanks. First, concerning the cup: We thank thee, our Father, for the holy vine of David Thy servant, which Thou madest known to us through Jesus Thy Servant; to Thee be the glory for ever.',
    ],
  ],
)
