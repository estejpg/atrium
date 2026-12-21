/* The texts Atrium has keyed so far, by id. Every text names its editions
   (A.EDITIONS in data.js). These were keyed for the draft from the editions
   named and must be proofread against them before launch.

   kinds: scripture  verses, with words for the interlinear
          creed      numbered articles, several languages
          council    sections of a council's acts
          confession numbered sections with proof letters
          catechism  questions and answers
          article    a Summa article: objections, sed contra, answer, replies
          chapter    a chapter of verses (the Didache)                       */
window.A = window.A || {};

A.TEXTS = {
  'john-1': {
    work: 'john', kind: 'scripture', title: 'John 1', cite: 'John 1', book: 'john', ch: 1, orig: 'grc', langs: ['en', 'grc'], ed: { en: 'kjv', grc: 'tr' },
    keyed: 'Verses 1–18, the Prologue', heads: { 1: 'The Word', 6: 'The witness of John', 9: 'The light coming into the world', 14: 'The Word made flesh' },
    verses: [
      { n: 1, en: 'In the beginning was the Word, and the Word was with God, and the Word was God.', grc: 'Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος.',
        w: [['Ἐν', 'G1722', 'In'], ['ἀρχῇ', 'G746', 'beginning'], ['ἦν', 'G2258', 'was'], ['ὁ', 'G3588', 'the'], ['λόγος', 'G3056', 'Word'], ['καὶ', 'G2532', 'and'], ['ὁ', 'G3588', 'the'], ['λόγος', 'G3056', 'Word'], ['ἦν', 'G2258', 'was'], ['πρὸς', 'G4314', 'with'], ['τὸν', 'G3588', '—'], ['θεόν', 'G2316', 'God'], ['καὶ', 'G2532', 'and'], ['θεὸς', 'G2316', 'God'], ['ἦν', 'G2258', 'was'], ['ὁ', 'G3588', 'the'], ['λόγος', 'G3056', 'Word']],
        x: ['Gen 1:1', 'Prov 8:22–23', 'Col 1:17', '1 John 1:1', 'Rev 19:13', 'John 17:5', 'Phil 2:6'] },
      { n: 2, en: 'The same was in the beginning with God.', grc: 'οὗτος ἦν ἐν ἀρχῇ πρὸς τὸν θεόν.',
        w: [['οὗτος', 'G3778', 'This one'], ['ἦν', 'G2258', 'was'], ['ἐν', 'G1722', 'in'], ['ἀρχῇ', 'G746', 'beginning'], ['πρὸς', 'G4314', 'with'], ['τὸν', 'G3588', '—'], ['θεόν', 'G2316', 'God']],
        x: ['John 17:5', 'Prov 8:22–23'] },
      { n: 3, en: 'All things were made by him; and without him was not any thing made that was made.', grc: 'πάντα δι’ αὐτοῦ ἐγένετο, καὶ χωρὶς αὐτοῦ ἐγένετο οὐδὲ ἓν ὃ γέγονεν.',
        w: [['πάντα', 'G3956', 'all things'], ['δι’', 'G1223', 'through'], ['αὐτοῦ', 'G846', 'him'], ['ἐγένετο', 'G1096', 'came to be'], ['καὶ', 'G2532', 'and'], ['χωρὶς', 'G5565', 'without'], ['αὐτοῦ', 'G846', 'him'], ['ἐγένετο', 'G1096', 'came to be'], ['οὐδὲ', 'G3761', 'not even'], ['ἓν', 'G1520', 'one thing'], ['ὃ', 'G3739', 'that'], ['γέγονεν', 'G1096', 'has come to be']],
        x: ['Ps 33:6', 'Col 1:16', 'Heb 1:2', 'Heb 11:3'] },
      { n: 4, en: 'In him was life; and the life was the light of men.', grc: 'ἐν αὐτῷ ζωὴ ἦν, καὶ ἡ ζωὴ ἦν τὸ φῶς τῶν ἀνθρώπων.',
        w: [['ἐν', 'G1722', 'In'], ['αὐτῷ', 'G846', 'him'], ['ζωὴ', 'G2222', 'life'], ['ἦν', 'G2258', 'was'], ['καὶ', 'G2532', 'and'], ['ἡ', 'G3588', 'the'], ['ζωὴ', 'G2222', 'life'], ['ἦν', 'G2258', 'was'], ['τὸ', 'G3588', 'the'], ['φῶς', 'G5457', 'light'], ['τῶν', 'G3588', 'of the'], ['ἀνθρώπων', 'G444', 'men']],
        x: ['John 5:26', 'John 8:12', '1 John 5:11'] },
      { n: 5, en: 'And the light shineth in darkness; and the darkness comprehended it not.', grc: 'καὶ τὸ φῶς ἐν τῇ σκοτίᾳ φαίνει, καὶ ἡ σκοτία αὐτὸ οὐ κατέλαβεν.',
        w: [['καὶ', 'G2532', 'And'], ['τὸ', 'G3588', 'the'], ['φῶς', 'G5457', 'light'], ['ἐν', 'G1722', 'in'], ['τῇ', 'G3588', 'the'], ['σκοτίᾳ', 'G4653', 'darkness'], ['φαίνει', 'G5316', 'shines'], ['καὶ', 'G2532', 'and'], ['ἡ', 'G3588', 'the'], ['σκοτία', 'G4653', 'darkness'], ['αὐτὸ', 'G846', 'it'], ['οὐ', 'G3756', 'not'], ['κατέλαβεν', 'G2638', 'overcame']],
        x: ['John 3:19', 'Isa 9:2'] },
      { n: 6, en: 'There was a man sent from God, whose name was John.', grc: 'Ἐγένετο ἄνθρωπος ἀπεσταλμένος παρὰ θεοῦ, ὄνομα αὐτῷ Ἰωάννης.', x: [] },
      { n: 7, en: 'The same came for a witness, to bear witness of the Light, that all men through him might believe.', grc: 'οὗτος ἦλθεν εἰς μαρτυρίαν, ἵνα μαρτυρήσῃ περὶ τοῦ φωτός, ἵνα πάντες πιστεύσωσι δι’ αὐτοῦ.', x: [] },
      { n: 8, en: 'He was not that Light, but was sent to bear witness of that Light.', grc: 'οὐκ ἦν ἐκεῖνος τὸ φῶς, ἀλλ’ ἵνα μαρτυρήσῃ περὶ τοῦ φωτός.', x: [] },
      { n: 9, en: 'That was the true Light, which lighteth every man that cometh into the world.', grc: 'ἦν τὸ φῶς τὸ ἀληθινόν, ὃ φωτίζει πάντα ἄνθρωπον, ἐρχόμενον εἰς τὸν κόσμον.', x: ['Isa 49:6', 'John 8:12'] },
      { n: 10, en: 'He was in the world, and the world was made by him, and the world knew him not.', grc: 'ἐν τῷ κόσμῳ ἦν, καὶ ὁ κόσμος δι’ αὐτοῦ ἐγένετο, καὶ ὁ κόσμος αὐτὸν οὐκ ἔγνω.', x: ['Heb 1:2', '1 John 3:1'] },
      { n: 11, en: 'He came unto his own, and his own received him not.', grc: 'εἰς τὰ ἴδια ἦλθε, καὶ οἱ ἴδιοι αὐτὸν οὐ παρέλαβον.', x: [] },
      { n: 12, en: 'But as many as received him, to them gave he power to become the sons of God, even to them that believe on his name:', grc: 'ὅσοι δὲ ἔλαβον αὐτόν, ἔδωκεν αὐτοῖς ἐξουσίαν τέκνα θεοῦ γενέσθαι, τοῖς πιστεύουσιν εἰς τὸ ὄνομα αὐτοῦ·', x: ['Gal 3:26', '1 John 3:1'] },
      { n: 13, en: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.', grc: 'οἳ οὐκ ἐξ αἱμάτων, οὐδὲ ἐκ θελήματος σαρκός, οὐδὲ ἐκ θελήματος ἀνδρός, ἀλλ’ ἐκ θεοῦ ἐγεννήθησαν.', x: [] },
      { n: 14, en: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.', grc: 'Καὶ ὁ λόγος σὰρξ ἐγένετο, καὶ ἐσκήνωσεν ἐν ἡμῖν, καὶ ἐθεασάμεθα τὴν δόξαν αὐτοῦ, δόξαν ὡς μονογενοῦς παρὰ πατρός, πλήρης χάριτος καὶ ἀληθείας.', x: ['Isa 7:14', 'Gal 4:4', '1 Tim 3:16', 'Heb 2:14'] },
      { n: 15, en: 'John bare witness of him, and cried, saying, This was he of whom I spake, He that cometh after me is preferred before me: for he was before me.', grc: 'Ἰωάννης μαρτυρεῖ περὶ αὐτοῦ, καὶ κέκραγε λέγων, Οὗτος ἦν ὃν εἶπον, Ὁ ὀπίσω μου ἐρχόμενος ἔμπροσθέν μου γέγονεν· ὅτι πρῶτός μου ἦν.', x: [] },
      { n: 16, en: 'And of his fulness have all we received, and grace for grace.', grc: 'Καὶ ἐκ τοῦ πληρώματος αὐτοῦ ἡμεῖς πάντες ἐλάβομεν, καὶ χάριν ἀντὶ χάριτος.', x: [] },
      { n: 17, en: 'For the law was given by Moses, but grace and truth came by Jesus Christ.', grc: 'ὅτι ὁ νόμος διὰ Μωσέως ἐδόθη, ἡ χάρις καὶ ἡ ἀλήθεια διὰ Ἰησοῦ Χριστοῦ ἐγένετο.', x: ['Rom 6:14'] },
      { n: 18, en: 'No man hath seen God at any time; the only begotten Son, which is in the bosom of the Father, he hath declared him.', grc: 'Θεὸν οὐδεὶς ἑώρακε πώποτε· ὁ μονογενὴς υἱός, ὁ ὢν εἰς τὸν κόλπον τοῦ πατρός, ἐκεῖνος ἐξηγήσατο.', x: ['Exod 33:20', '1 John 4:12'] }
    ]
  },

  'genesis-1': {
    work: 'genesis', kind: 'scripture', title: 'Genesis 1', cite: 'Gen 1', book: 'genesis', ch: 1, orig: 'he', langs: ['en', 'he'], ed: { en: 'kjv', he: 'wlc' },
    keyed: 'Verses 1–8, the first and second days', heads: { 1: 'The first day', 6: 'The second day' },
    verses: [
      { n: 1, en: 'In the beginning God created the heaven and the earth.', he: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃',
        w: [['בְּרֵאשִׁית', 'H7225', 'In the beginning', 'bᵊrēʾšîṯ'], ['בָּרָא', 'H1254', 'created', 'bārāʾ'], ['אֱלֹהִים', 'H430', 'God', 'ʾĕlōhîm'], ['אֵת', 'H853', '—', 'ʾēṯ'], ['הַשָּׁמַיִם', 'H8064', 'the heavens', 'haššāmayim'], ['וְאֵת', 'H853', 'and —', 'wᵊʾēṯ'], ['הָאָרֶץ', 'H776', 'the earth', 'hāʾāreṣ']],
        x: ['John 1:1', 'Heb 11:3', 'Ps 33:6'] },
      { n: 2, en: 'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.', he: 'וְהָאָרֶץ הָיְתָה תֹהוּ וָבֹהוּ וְחֹשֶׁךְ עַל־פְּנֵי תְהוֹם וְרוּחַ אֱלֹהִים מְרַחֶפֶת עַל־פְּנֵי הַמָּיִם׃',
        w: [['וְהָאָרֶץ', 'H776', 'And the earth', 'wᵊhāʾāreṣ'], ['הָיְתָה', 'H1961', 'was', 'hāyᵊṯâ'], ['תֹהוּ', 'H8414', 'formless', 'ṯōhû'], ['וָבֹהוּ', 'H922', 'and void', 'wāḇōhû'], ['וְחֹשֶׁךְ', 'H2822', 'and darkness', 'wᵊḥōšeḵ'], ['עַל־פְּנֵי', 'H6440', 'upon the face of', 'ʿal-pᵊnê'], ['תְהוֹם', 'H8415', 'the deep', 'ṯᵊhôm'], ['וְרוּחַ', 'H7307', 'and the Spirit of', 'wᵊrûaḥ'], ['אֱלֹהִים', 'H430', 'God', 'ʾĕlōhîm'], ['מְרַחֶפֶת', 'H7363', 'was hovering', 'mᵊraḥep̄eṯ'], ['עַל־פְּנֵי', 'H6440', 'over the face of', 'ʿal-pᵊnê'], ['הַמָּיִם', 'H4325', 'the waters', 'hammāyim']],
        x: ['Ps 33:6'] },
      { n: 3, en: 'And God said, Let there be light: and there was light.', he: 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃',
        w: [['וַיֹּאמֶר', 'H559', 'And said', 'wayyōʾmer'], ['אֱלֹהִים', 'H430', 'God', 'ʾĕlōhîm'], ['יְהִי', 'H1961', 'Let there be', 'yᵊhî'], ['אוֹר', 'H216', 'light', 'ʾôr'], ['וַיְהִי־אוֹר', 'H216', 'and there was light', 'wayᵊhî-ʾôr']],
        x: ['2 Cor 4:6', 'Ps 33:6'] },
      { n: 4, en: 'And God saw the light, that it was good: and God divided the light from the darkness.', he: 'וַיַּרְא אֱלֹהִים אֶת־הָאוֹר כִּי־טוֹב וַיַּבְדֵּל אֱלֹהִים בֵּין הָאוֹר וּבֵין הַחֹשֶׁךְ׃', x: [] },
      { n: 5, en: 'And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.', he: 'וַיִּקְרָא אֱלֹהִים ׀ לָאוֹר יוֹם וְלַחֹשֶׁךְ קָרָא לָיְלָה וַיְהִי־עֶרֶב וַיְהִי־בֹקֶר יוֹם אֶחָד׃', x: ['Ps 74:16'] },
      { n: 6, en: 'And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters.', he: 'וַיֹּאמֶר אֱלֹהִים יְהִי רָקִיעַ בְּתוֹךְ הַמָּיִם וִיהִי מַבְדִּיל בֵּין מַיִם לָמָיִם׃', x: [] },
      { n: 7, en: 'And God made the firmament, and divided the waters which were under the firmament from the waters which were above the firmament: and it was so.', he: 'וַיַּעַשׂ אֱלֹהִים אֶת־הָרָקִיעַ וַיַּבְדֵּל בֵּין הַמַּיִם אֲשֶׁר מִתַּחַת לָרָקִיעַ וּבֵין הַמַּיִם אֲשֶׁר מֵעַל לָרָקִיעַ וַיְהִי־כֵן׃', x: [] },
      { n: 8, en: 'And God called the firmament Heaven. And the evening and the morning were the second day.', he: 'וַיִּקְרָא אֱלֹהִים לָרָקִיעַ שָׁמָיִם וַיְהִי־עֶרֶב וַיְהִי־בֹקֶר יוֹם שֵׁנִי׃', x: [] }
    ]
  },

  'nicene': {
    work: 'nicene', kind: 'creed', title: 'The Nicene Creed', sub: 'As completed at Constantinople, 381', cite: 'Nicene Creed', langs: ['en', 'grc', 'la'], ed: { en: 'schaff2', grc: 'schaff2', la: 'schaff2' },
    blocks: [
      { n: 1, en: 'We believe in one God, the Father Almighty, Maker of heaven and earth, and of all things visible and invisible.', grc: 'Πιστεύομεν εἰς ἕνα Θεόν, Πατέρα, παντοκράτορα, ποιητὴν οὐρανοῦ καὶ γῆς, ὁρατῶν τε πάντων καὶ ἀοράτων.', la: 'Credo in unum Deum, Patrem omnipotentem, factorem caeli et terrae, visibilium omnium et invisibilium.', x: ['Gen 1:1', 'Col 1:16'] },
      { n: 2, en: 'And in one Lord Jesus Christ, the only-begotten Son of God, begotten of the Father before all worlds, Light of Light, very God of very God, begotten, not made, being of one substance with the Father; by whom all things were made;', grc: 'Καὶ εἰς ἕνα Κύριον Ἰησοῦν Χριστόν, τὸν Υἱὸν τοῦ Θεοῦ τὸν μονογενῆ, τὸν ἐκ τοῦ Πατρὸς γεννηθέντα πρὸ πάντων τῶν αἰώνων, φῶς ἐκ φωτός, Θεὸν ἀληθινὸν ἐκ Θεοῦ ἀληθινοῦ, γεννηθέντα, οὐ ποιηθέντα, ὁμοούσιον τῷ Πατρί· δι’ οὗ τὰ πάντα ἐγένετο·', la: 'Et in unum Dominum Iesum Christum, Filium Dei unigenitum, et ex Patre natum ante omnia saecula, Deum de Deo, lumen de lumine, Deum verum de Deo vero, genitum, non factum, consubstantialem Patri: per quem omnia facta sunt.', x: ['John 1:14', 'John 1:3', 'Heb 1:2'] },
      { n: 3, en: 'who for us men, and for our salvation, came down from heaven, and was incarnate by the Holy Ghost of the Virgin Mary, and was made man;', grc: 'τὸν δι’ ἡμᾶς τοὺς ἀνθρώπους καὶ διὰ τὴν ἡμετέραν σωτηρίαν κατελθόντα ἐκ τῶν οὐρανῶν καὶ σαρκωθέντα ἐκ Πνεύματος Ἁγίου καὶ Μαρίας τῆς Παρθένου καὶ ἐνανθρωπήσαντα,', la: 'Qui propter nos homines et propter nostram salutem descendit de caelis, et incarnatus est de Spiritu Sancto ex Maria Virgine, et homo factus est.', x: ['Luke 1:35', 'John 1:14'] },
      { n: 4, en: 'he was crucified for us under Pontius Pilate, and suffered, and was buried, and the third day he rose again, according to the Scriptures, and ascended into heaven, and sitteth on the right hand of the Father;', grc: 'σταυρωθέντα τε ὑπὲρ ἡμῶν ἐπὶ Ποντίου Πιλάτου, καὶ παθόντα καὶ ταφέντα, καὶ ἀναστάντα τῇ τρίτῃ ἡμέρᾳ κατὰ τὰς Γραφάς, καὶ ἀνελθόντα εἰς τοὺς οὐρανούς, καὶ καθεζόμενον ἐκ δεξιῶν τοῦ Πατρός,', la: 'Crucifixus etiam pro nobis sub Pontio Pilato, passus et sepultus est, et resurrexit tertia die secundum Scripturas, et ascendit in caelum, sedet ad dexteram Patris.', x: ['1 Cor 15:3–4', 'Mark 16:19'] },
      { n: 5, en: 'from thence he shall come again, with glory, to judge the quick and the dead; whose kingdom shall have no end.', grc: 'καὶ πάλιν ἐρχόμενον μετὰ δόξης κρῖναι ζῶντας καὶ νεκρούς· οὗ τῆς βασιλείας οὐκ ἔσται τέλος.', la: 'Et iterum venturus est cum gloria, iudicare vivos et mortuos, cuius regni non erit finis.', x: ['Acts 1:11', '2 Tim 4:1', 'Luke 1:33'] },
      { n: 6, en: 'And in the Holy Ghost, the Lord and Giver of life, who proceedeth from the Father, who with the Father and the Son together is worshiped and glorified, who spake by the prophets.', grc: 'Καὶ εἰς τὸ Πνεῦμα τὸ Ἅγιον, τὸ κύριον, τὸ ζωοποιόν, τὸ ἐκ τοῦ Πατρὸς ἐκπορευόμενον, τὸ σὺν Πατρὶ καὶ Υἱῷ συμπροσκυνούμενον καὶ συνδοξαζόμενον, τὸ λαλῆσαν διὰ τῶν προφητῶν.', la: 'Et in Spiritum Sanctum, Dominum et vivificantem, qui ex Patre Filioque procedit, qui cum Patre et Filio simul adoratur et conglorificatur, qui locutus est per prophetas.', x: ['John 15:26', '2 Pet 1:21'],
        note: 'The Latin of the West adds Filioque, “and the Son”: who proceeds from the Father and the Son. The Greek of 381 does not.' },
      { n: 7, en: 'In one holy catholic and apostolic Church; we acknowledge one baptism for the remission of sins; we look for the resurrection of the dead, and the life of the world to come. Amen.', grc: 'Εἰς μίαν, ἁγίαν, καθολικὴν καὶ ἀποστολικὴν Ἐκκλησίαν. Ὁμολογοῦμεν ἓν βάπτισμα εἰς ἄφεσιν ἁμαρτιῶν. Προσδοκῶμεν ἀνάστασιν νεκρῶν, καὶ ζωὴν τοῦ μέλλοντος αἰῶνος. Ἀμήν.', la: 'Et unam, sanctam, catholicam et apostolicam Ecclesiam. Confiteor unum baptisma in remissionem peccatorum. Et exspecto resurrectionem mortuorum, et vitam venturi saeculi. Amen.', x: ['Eph 4:5', 'John 5:28–29'] }
    ]
  },

  'apostles': {
    work: 'apostles', kind: 'creed', title: 'The Apostles’ Creed', sub: 'The received form, in twelve articles', cite: 'Apostles’ Creed', langs: ['en', 'la'], ed: { en: 'schaff2', la: 'schaff2' },
    blocks: [
      { n: 1, en: 'I believe in God the Father Almighty, Maker of heaven and earth.', la: 'Credo in Deum Patrem omnipotentem, Creatorem caeli et terrae.', x: ['Gen 1:1'] },
      { n: 2, en: 'And in Jesus Christ his only Son our Lord;', la: 'Et in Iesum Christum, Filium eius unicum, Dominum nostrum,', x: ['John 1:14'] },
      { n: 3, en: 'who was conceived by the Holy Ghost, born of the Virgin Mary,', la: 'qui conceptus est de Spiritu Sancto, natus ex Maria Virgine,', x: ['Luke 1:35'] },
      { n: 4, en: 'suffered under Pontius Pilate, was crucified, dead, and buried;', la: 'passus sub Pontio Pilato, crucifixus, mortuus, et sepultus,', x: ['1 Cor 15:3–4'] },
      { n: 5, en: 'he descended into hell; the third day he rose from the dead;', la: 'descendit ad inferos, tertia die resurrexit a mortuis,', x: ['1 Cor 15:3–4'] },
      { n: 6, en: 'he ascended into heaven, and sitteth at the right hand of God the Father Almighty;', la: 'ascendit ad caelos, sedet ad dexteram Dei Patris omnipotentis,', x: ['Mark 16:19'] },
      { n: 7, en: 'from thence he shall come to judge the quick and the dead.', la: 'inde venturus est iudicare vivos et mortuos.', x: ['2 Tim 4:1', 'Acts 1:11'] },
      { n: 8, en: 'I believe in the Holy Ghost;', la: 'Credo in Spiritum Sanctum,', x: ['John 15:26'] },
      { n: 9, en: 'the holy catholic Church; the communion of saints;', la: 'sanctam Ecclesiam catholicam, sanctorum communionem,', x: ['Eph 4:5'] },
      { n: 10, en: 'the forgiveness of sins;', la: 'remissionem peccatorum,', x: [] },
      { n: 11, en: 'the resurrection of the body;', la: 'carnis resurrectionem,', x: ['John 5:28–29'] },
      { n: 12, en: 'and the life everlasting. Amen.', la: 'vitam aeternam. Amen.', x: ['1 John 5:11'] }
    ]
  },

  'nicaea-i': {
    work: 'nicaea-i', kind: 'council', title: 'Council of Nicaea, 325', sub: 'The Creed and the canons', cite: 'Nicaea I', langs: ['en'], ed: { en: 'npnf14' },
    sections: [
      { id: 'creed', head: 'The Creed of Nicaea', blocks: [
        { n: 1, en: 'We believe in one God, the Father Almighty, Maker of all things visible and invisible.' },
        { n: 2, en: 'And in one Lord Jesus Christ, the Son of God, begotten of the Father, the only-begotten; that is, of the essence of the Father, God of God, Light of Light, very God of very God, begotten, not made, being of one substance with the Father; by whom all things were made, both in heaven and on earth;' },
        { n: 3, en: 'who for us men, and for our salvation, came down and was incarnate and was made man; he suffered, and the third day he rose again, ascended into heaven; from thence he shall come to judge the quick and the dead.' },
        { n: 4, en: 'And in the Holy Ghost.' },
        { n: 5, lbl: 'Anathema', en: 'But those who say: “There was a time when he was not;” and “He was not before he was made;” and “He was made out of nothing,” or “He is of another substance” or “essence,” or “The Son of God is created,” or “changeable,” or “alterable”—they are condemned by the holy catholic and apostolic Church.' }
      ] },
      { id: 'canons', head: 'The twenty canons', summary: true, note: 'Short summaries by Atrium, so the canons can be found. Their text, after Percival, is being keyed.', blocks: [
        [1, 'Those who have made themselves eunuchs are not to be ordained.'], [2, 'Recent converts from paganism are not to be made presbyters or bishops in haste.'],
        [3, 'Clergy are not to keep women in their houses, save near kin above suspicion.'], [4, 'A bishop is to be appointed by all the bishops of the province, or at least three.'],
        [5, 'Those excommunicated in one place are not to be received in another; provincial synods twice a year.'], [6, 'The ancient customs of Alexandria, Rome and Antioch are kept.'],
        [7, 'The bishop of Aelia, that is Jerusalem, is to be honoured.'], [8, 'On the reception of the Cathari (Novatians).'],
        [9, 'Those ordained without examination are to be deposed.'], [10, 'The lapsed who were ordained are to be deposed.'],
        [11, 'Penance for those who lapsed without compulsion.'], [12, 'On those who returned to military service after renouncing it.'],
        [13, 'The dying are not to be refused the Eucharist.'], [14, 'On catechumens who lapsed.'],
        [15, 'Clergy are not to move from city to city.'], [16, 'Clergy who leave their own church are not to be received elsewhere.'],
        [17, 'Clergy are not to lend at usury.'], [18, 'Deacons are to keep their place, and not give the Eucharist to presbyters.'],
        [19, 'Followers of Paul of Samosata are to be rebaptized.'], [20, 'On Sundays and in the days of Pentecost, prayer is made standing.']
      ] }
    ]
  },

  'wcf-1': {
    work: 'wcf', kind: 'confession', title: 'Chapter I. Of the Holy Scripture', cite: 'WCF 1', langs: ['en'], ed: { en: 'wcf1648' }, chn: 'I',
    blocks: [
      { n: 1, en: 'Although the light of nature, and the works of creation and providence, do so far manifest the goodness, wisdom, and power of God, as to leave men inexcusable;{a} yet are they not sufficient to give that knowledge of God, and of his will, which is necessary unto salvation.{b} Therefore it pleased the Lord, at sundry times, and in divers manners, to reveal himself, and to declare that his will unto his Church;{c} and afterwards, for the better preserving and propagating of the truth, and for the more sure establishment and comfort of the Church against the corruption of the flesh, and the malice of Satan and of the world, to commit the same wholly unto writing:{d} which maketh the Holy Scripture to be most necessary;{e} those former ways of God’s revealing his will unto his people being now ceased.{f}',
        p: { a: ['Rom 2:14–15', 'Rom 1:19–20', 'Ps 19:1'], b: ['1 Cor 1:21', '1 Cor 2:13–14'], c: ['Heb 1:1'], d: ['Prov 22:19–21', 'Luke 1:3–4', 'Rom 15:4'], e: ['2 Tim 3:15', '2 Pet 1:19'], f: ['Heb 1:1–2'] } },
      { n: 2, en: 'Under the name of Holy Scripture, or the Word of God written, are now contained all the books of the Old and New Testament, which are these: [the sixty-six books]. All which are given by inspiration of God to be the rule of faith and life.{g}', books: true, p: { g: ['2 Tim 3:16'] } },
      { n: 3, en: 'The books commonly called Apocrypha, not being of divine inspiration, are no part of the canon of the Scripture, and therefore are of no authority in the Church of God, nor to be any otherwise approved, or made use of, than other human writings.' },
      { n: 4, en: 'The authority of the Holy Scripture, for which it ought to be believed and obeyed, dependeth not upon the testimony of any man or Church, but wholly upon God (who is truth itself), the author thereof; and therefore it is to be received, because it is the Word of God.{h}', p: { h: ['2 Pet 1:19–21', '2 Tim 3:16', '1 Thess 2:13'] } },
      { n: 5, en: 'We may be moved and induced by the testimony of the Church to an high and reverent esteem of the Holy Scripture. And the heavenliness of the matter, the efficacy of the doctrine, the majesty of the style, the consent of all the parts, the scope of the whole (which is, to give all glory to God), the full discovery it makes of the only way of man’s salvation, the many other incomparable excellencies, and the entire perfection thereof, are arguments whereby it doth abundantly evidence itself to be the Word of God: yet notwithstanding, our full persuasion and assurance of the infallible truth and divine authority thereof, is from the inward work of the Holy Spirit bearing witness by and with the Word in our hearts.' },
      { n: 6, en: 'The whole counsel of God, concerning all things necessary for his own glory, man’s salvation, faith, and life, is either expressly set down in Scripture, or by good and necessary consequence may be deduced from Scripture: unto which nothing at any time is to be added, whether by new revelations of the Spirit, or traditions of men. Nevertheless we acknowledge the inward illumination of the Spirit of God to be necessary for the saving understanding of such things as are revealed in the Word; and that there are some circumstances concerning the worship of God, and government of the Church, common to human actions and societies, which are to be ordered by the light of nature and Christian prudence, according to the general rules of the Word, which are always to be observed.' },
      { n: 7, en: 'All things in Scripture are not alike plain in themselves, nor alike clear unto all; yet those things which are necessary to be known, believed, and observed, for salvation, are so clearly propounded and opened in some place of Scripture or other, that not only the learned, but the unlearned, in a due use of the ordinary means, may attain unto a sufficient understanding of them.' },
      { n: 8, en: 'The Old Testament in Hebrew (which was the native language of the people of God of old), and the New Testament in Greek (which at the time of the writing of it was most generally known to the nations), being immediately inspired by God, and by his singular care and providence kept pure in all ages, are therefore authentical; so as in all controversies of religion the Church is finally to appeal unto them. But because these original tongues are not known to all the people of God, who have right unto, and interest in, the Scriptures, and are commanded, in the fear of God, to read and search them, therefore they are to be translated into the vulgar language of every nation unto which they come, that the Word of God dwelling plentifully in all, they may worship him in an acceptable manner, and, through patience and comfort of the Scriptures, may have hope.' },
      { n: 9, en: 'The infallible rule of interpretation of Scripture is the Scripture itself; and therefore, when there is a question about the true and full sense of any Scripture (which is not manifold, but one), it must be searched and known by other places that speak more clearly.{i}', p: { i: ['2 Pet 1:20–21', 'Acts 15:15'] } },
      { n: 10, en: 'The Supreme Judge, by which all controversies of religion are to be determined, and all decrees of councils, opinions of ancient writers, doctrines of men, and private spirits, are to be examined, and in whose sentence we are to rest, can be no other but the Holy Spirit speaking in the Scripture.{k}', p: { k: ['Matt 22:29', 'Acts 28:25'] } }
    ]
  },

  'heidelberg-1': {
    work: 'heidelberg', kind: 'catechism', title: 'Lord’s Day 1', sub: 'Our only comfort', cite: 'HC', langs: ['en'], ed: { en: 'schaff3' },
    blocks: [
      { n: 1, q: 'What is thy only comfort in life and in death?', en: 'That I, with body and soul, both in life and in death, am not my own, but belong to my faithful Saviour Jesus Christ, who with his precious blood has fully satisfied for all my sins, and redeemed me from all the power of the devil; and so preserves me that without the will of my Father in heaven not a hair can fall from my head; yea, that all things must work together for my salvation. Wherefore, by his Holy Spirit, he also assures me of eternal life, and makes me heartily willing and ready henceforth to live unto him.', x: ['1 Cor 6:19', 'Rom 8:28'] },
      { n: 2, q: 'How many things are necessary for thee to know, that thou in this comfort mayest live and die happily?', en: 'Three things: First, the greatness of my sin and misery. Second, how I am redeemed from all my sins and misery. Third, how I am to be thankful to God for such redemption.', x: [] }
    ]
  },

  'st-1-2-3': {
    work: 'st', kind: 'article', title: 'Whether God exists?', la_title: 'Utrum Deus sit', sub: 'Prima Pars, question 2, article 3', cite: 'ST I, q. 2, a. 3', langs: ['en', 'la'], ed: { en: 'dominicans', la: 'leonine' },
    prev: null, next: null,
    blocks: [
      { k: 'obj', n: 1, en: 'It seems that God does not exist; because if one of two contraries be infinite, the other would be altogether destroyed. But the word “God” means that He is infinite goodness. If, therefore, God existed, there would be no evil discoverable; but there is evil in the world. Therefore God does not exist.',
        la: 'Ad tertium sic proceditur. Videtur quod Deus non sit. Quia si unum contrariorum fuerit infinitum, totaliter destruetur aliud. Sed hoc intelligitur in hoc nomine Deus, scilicet quod sit quoddam bonum infinitum. Si ergo Deus esset, nullum malum inveniretur. Invenitur autem malum in mundo. Ergo Deus non est.' },
      { k: 'obj', n: 2, en: 'Further, it is superfluous to suppose that what can be accounted for by a few principles has been produced by many. But it seems that everything we see in the world can be accounted for by other principles, supposing God did not exist. For all natural things can be reduced to one principle which is nature; and all voluntary things can be reduced to one principle which is human reason, or will. Therefore there is no need to suppose God’s existence.',
        la: 'Praeterea, quod potest compleri per pauciora principia, non fit per plura. Sed videtur quod omnia quae apparent in mundo, possunt compleri per alia principia, supposito quod Deus non sit, quia ea quae sunt naturalia, reducuntur in principium quod est natura; ea vero quae sunt a proposito, reducuntur in principium quod est ratio humana vel voluntas. Nulla igitur necessitas est ponere Deum esse.' },
      { k: 'sc', en: 'On the contrary, It is said in the person of God: “I am Who am.” {Exod 3:14}', la: 'Sed contra est quod dicitur Exodi III, ex persona Dei, ego sum qui sum.' },
      { k: 'resp', n: 0, en: 'I answer that, The existence of God can be proved in five ways.', la: 'Respondeo dicendum quod Deum esse quinque viis probari potest.' },
      { k: 'resp', n: 1, way: 'The first way: from motion', en: 'The first and more manifest way is the argument from motion. It is certain, and evident to our senses, that in the world some things are in motion. Now whatever is in motion is put in motion by another, for nothing can be in motion except it is in potentiality to that towards which it is in motion; whereas a thing moves inasmuch as it is in act. For motion is nothing else than the reduction of something from potentiality to actuality. But nothing can be reduced from potentiality to actuality, except by something in a state of actuality. Thus that which is actually hot, as fire, makes wood, which is potentially hot, to be actually hot, and thereby moves and changes it. Now it is not possible that the same thing should be at once in actuality and potentiality in the same respect, but only in different respects. For what is actually hot cannot simultaneously be potentially hot; but it is simultaneously potentially cold. It is therefore impossible that in the same respect and in the same way a thing should be both mover and moved, i.e. that it should move itself. Therefore, whatever is in motion must be put in motion by another. If that by which it is put in motion be itself put in motion, then this also must needs be put in motion by another, and that by another again. But this cannot go on to infinity, because then there would be no first mover, and, consequently, no other mover; seeing that subsequent movers move only inasmuch as they are put in motion by the first mover; as the staff moves only because it is put in motion by the hand. Therefore it is necessary to arrive at a first mover, put in motion by no other; and this everyone understands to be God.',
        la: 'Prima autem et manifestior via est, quae sumitur ex parte motus. Certum est enim, et sensu constat, aliqua moveri in hoc mundo. Omne autem quod movetur, ab alio movetur. Nihil enim movetur, nisi secundum quod est in potentia ad illud ad quod movetur, movet autem aliquid secundum quod est actu. Movere enim nihil aliud est quam educere aliquid de potentia in actum, de potentia autem non potest aliquid reduci in actum, nisi per aliquod ens in actu, sicut calidum in actu, ut ignis, facit lignum, quod est calidum in potentia, esse actu calidum, et per hoc movet et alterat ipsum. Non autem est possibile ut idem sit simul in actu et potentia secundum idem, sed solum secundum diversa, quod enim est calidum in actu, non potest simul esse calidum in potentia, sed est simul frigidum in potentia. Impossibile est ergo quod, secundum idem et eodem modo, aliquid sit movens et motum, vel quod moveat seipsum. Omne ergo quod movetur, oportet ab alio moveri. Si ergo id a quo movetur, moveatur, oportet et ipsum ab alio moveri, et illud ab alio. Hic autem non est procedere in infinitum, quia sic non esset aliquod primum movens; et per consequens nec aliquod aliud movens, quia moventia secunda non movent nisi per hoc quod sunt mota a primo movente, sicut baculus non movet nisi per hoc quod est motus a manu. Ergo necesse est devenire ad aliquod primum movens, quod a nullo movetur, et hoc omnes intelligunt Deum.' },
      { k: 'resp', n: 2, way: 'The second way: from efficient cause', en: 'The second way is from the nature of the efficient cause. In the world of sense we find there is an order of efficient causes. There is no case known (neither is it, indeed, possible) in which a thing is found to be the efficient cause of itself; for so it would be prior to itself, which is impossible. Now in efficient causes it is not possible to go on to infinity, because in all efficient causes following in order, the first is the cause of the intermediate cause, and the intermediate is the cause of the ultimate cause, whether the intermediate cause be several, or only one. Now to take away the cause is to take away the effect. Therefore, if there be no first cause among efficient causes, there will be no ultimate, nor any intermediate cause. But if in efficient causes it is possible to go on to infinity, there will be no first efficient cause, neither will there be an ultimate effect, nor any intermediate efficient causes; all of which is plainly false. Therefore it is necessary to admit a first efficient cause, to which everyone gives the name of God.',
        la: 'Secunda via est ex ratione causae efficientis. Invenimus enim in istis sensibilibus esse ordinem causarum efficientium, nec tamen invenitur, nec est possibile, quod aliquid sit causa efficiens sui ipsius; quia sic esset prius seipso, quod est impossibile. Non autem est possibile quod in causis efficientibus procedatur in infinitum. Quia in omnibus causis efficientibus ordinatis, primum est causa medii, et medium est causa ultimi, sive media sint plura sive unum tantum, remota autem causa, removetur effectus, ergo, si non fuerit primum in causis efficientibus, non erit ultimum nec medium. Sed si procedatur in infinitum in causis efficientibus, non erit prima causa efficiens, et sic non erit nec effectus ultimus, nec causae efficientes mediae, quod patet esse falsum. Ergo est necesse ponere aliquam causam efficientem primam, quam omnes Deum nominant.' },
      { k: 'resp', n: 3, way: 'The third way: from possibility and necessity', en: 'The third way is taken from possibility and necessity, and runs thus. We find in nature things that are possible to be and not to be, since they are found to be generated, and to corrupt, and consequently, they are possible to be and not to be. But it is impossible for these always to exist, for that which is possible not to be at some time is not. Therefore, if everything is possible not to be, then at one time there could have been nothing in existence. Now if this were true, even now there would be nothing in existence, because that which does not exist only begins to exist by something already existing. Therefore, if at one time nothing was in existence, it would have been impossible for anything to have begun to exist; and thus even now nothing would be in existence—which is absurd. Therefore, not all beings are merely possible, but there must exist something the existence of which is necessary. But every necessary thing either has its necessity caused by another, or not. Now it is impossible to go on to infinity in necessary things which have their necessity caused by another, as has been already proved in regard to efficient causes. Therefore we cannot but postulate the existence of some being having of itself its own necessity, and not receiving it from another, but rather causing in others their necessity. This all men speak of as God.',
        la: 'Tertia via est sumpta ex possibili et necessario, quae talis est. Invenimus enim in rebus quaedam quae sunt possibilia esse et non esse, cum quaedam inveniantur generari et corrumpi, et per consequens possibilia esse et non esse. Impossibile est autem omnia quae sunt, talia esse, quia quod possibile est non esse, quandoque non est. Si igitur omnia sunt possibilia non esse, aliquando nihil fuit in rebus. Sed si hoc est verum, etiam nunc nihil esset, quia quod non est, non incipit esse nisi per aliquid quod est; si igitur nihil fuit ens, impossibile fuit quod aliquid inciperet esse, et sic modo nihil esset, quod patet esse falsum. Non ergo omnia entia sunt possibilia, sed oportet aliquid esse necessarium in rebus. Omne autem necessarium vel habet causam suae necessitatis aliunde, vel non habet. Non est autem possibile quod procedatur in infinitum in necessariis quae habent causam suae necessitatis, sicut nec in causis efficientibus, ut probatum est. Ergo necesse est ponere aliquid quod sit per se necessarium, non habens causam necessitatis aliunde, sed quod est causa necessitatis aliis, quod omnes dicunt Deum.' },
      { k: 'resp', n: 4, way: 'The fourth way: from gradation', en: 'The fourth way is taken from the gradation to be found in things. Among beings there are some more and some less good, true, noble and the like. But “more” and “less” are predicated of different things, according as they resemble in their different ways something which is the maximum, as a thing is said to be hotter according as it more nearly resembles that which is hottest; so that there is something which is truest, something best, something noblest and, consequently, something which is uttermost being; for those things that are greatest in truth are greatest in being, as it is written in Metaph. ii. Now the maximum in any genus is the cause of all in that genus; as fire, which is the maximum heat, is the cause of all hot things. Therefore there must also be something which is to all beings the cause of their being, goodness, and every other perfection; and this we call God.',
        la: 'Quarta via sumitur ex gradibus qui in rebus inveniuntur. Invenitur enim in rebus aliquid magis et minus bonum, et verum, et nobile, et sic de aliis huiusmodi. Sed magis et minus dicuntur de diversis secundum quod appropinquant diversimode ad aliquid quod maxime est, sicut magis calidum est, quod magis appropinquat maxime calido. Est igitur aliquid quod est verissimum, et optimum, et nobilissimum, et per consequens maxime ens, nam quae sunt maxime vera, sunt maxime entia, ut dicitur II Metaphys. Quod autem dicitur maxime tale in aliquo genere, est causa omnium quae sunt illius generis, sicut ignis, qui est maxime calidus, est causa omnium calidorum, ut in eodem libro dicitur. Ergo est aliquid quod omnibus entibus est causa esse, et bonitatis, et cuiuslibet perfectionis, et hoc dicimus Deum.' },
      { k: 'resp', n: 5, way: 'The fifth way: from governance', en: 'The fifth way is taken from the governance of the world. We see that things which lack intelligence, such as natural bodies, act for an end, and this is evident from their acting always, or nearly always, in the same way, so as to obtain the best result. Hence it is plain that not fortuitously, but designedly, do they achieve their end. Now whatever lacks intelligence cannot move towards an end, unless it be directed by some being endowed with knowledge and intelligence; as the arrow is shot to its mark by the archer. Therefore some intelligent being exists by whom all natural things are directed to their end; and this being we call God.',
        la: 'Quinta via sumitur ex gubernatione rerum. Videmus enim quod aliqua quae cognitione carent, scilicet corpora naturalia, operantur propter finem, quod apparet ex hoc quod semper aut frequentius eodem modo operantur, ut consequantur id quod est optimum; unde patet quod non a casu, sed ex intentione perveniunt ad finem. Ea autem quae non habent cognitionem, non tendunt in finem nisi directa ab aliquo cognoscente et intelligente, sicut sagitta a sagittante. Ergo est aliquid intelligens, a quo omnes res naturales ordinantur ad finem, et hoc dicimus Deum.' },
      { k: 'ad', n: 1, en: 'As Augustine says (Enchiridion xi): “Since God is the highest good, He would not allow any evil to exist in His works, unless His omnipotence and goodness were such as to bring good even out of evil.” This is part of the infinite goodness of God, that He should allow evil to exist, and out of it produce good.',
        la: 'Ad primum ergo dicendum quod, sicut dicit Augustinus in Enchiridio, Deus, cum sit summe bonus, nullo modo sineret aliquid mali esse in operibus suis, nisi esset adeo omnipotens et bonus, ut bene faceret etiam de malo. Hoc ergo ad infinitam Dei bonitatem pertinet, ut esse permittat mala, et ex eis eliciat bona.' },
      { k: 'ad', n: 2, en: 'Since nature works for a determinate end under the direction of a higher agent, whatever is done by nature must needs be traced back to God, as to its first cause. So also whatever is done voluntarily must also be traced back to some higher cause other than human reason or will, since these can change or fail; for all things that are changeable and capable of defect must be traced back to an immovable and self-necessary first principle, as was shown in the body of the Article.',
        la: 'Ad secundum dicendum quod, cum natura propter determinatum finem operetur ex directione alicuius superioris agentis, necesse est ea quae a natura fiunt, etiam in Deum reducere, sicut in primam causam. Similiter etiam quae ex proposito fiunt, oportet reducere in aliquam altiorem causam, quae non sit ratio et voluntas humana, quia haec mutabilia sunt et defectibilia; oportet autem omnia mobilia et deficere possibilia reduci in aliquod primum principium immobile et per se necessarium, sicut ostensum est.' }
    ]
  },

  'didache-1': {
    work: 'didache', kind: 'chapter', title: 'Chapter 1', sub: 'The two ways; the first commandment', cite: 'Did. 1', ch: 1, langs: ['en', 'grc'], ed: { en: 'anf7', grc: 'lightfoot' }, next: 'didache-9',
    keyed: 'Verses 1–3', verses: [
      { n: 1, en: 'There are two ways, one of life and one of death, but a great difference between the two ways.', grc: 'Ὁδοὶ δύο εἰσί, μία τῆς ζωῆς καὶ μία τοῦ θανάτου, διαφορὰ δὲ πολλὴ μεταξὺ τῶν δύο ὁδῶν.', x: ['Matt 7:12'] },
      { n: 2, en: 'The way of life, then, is this: First, you shall love God who made you; second, your neighbour as yourself; and all things whatsoever you would should not occur to you, do not also do to another.', grc: 'Ἡ μὲν οὖν ὁδὸς τῆς ζωῆς ἐστιν αὕτη· πρῶτον ἀγαπήσεις τὸν θεὸν τὸν ποιήσαντά σε, δεύτερον τὸν πλησίον σου ὡς σεαυτόν· πάντα δὲ ὅσα ἐὰν θελήσῃς μὴ γίνεσθαί σοι, καὶ σὺ ἄλλῳ μὴ ποίει.', x: ['Matt 22:37', 'Matt 7:12'] },
      { n: 3, en: 'And of these sayings the teaching is this: Bless them that curse you, and pray for your enemies, and fast for them that persecute you. For what reward is there, if you love them that love you? Do not also the Gentiles do the same? But love them that hate you, and you shall not have an enemy.', grc: 'Τούτων δὲ τῶν λόγων ἡ διδαχή ἐστιν αὕτη· εὐλογεῖτε τοὺς καταρωμένους ὑμῖν καὶ προσεύχεσθε ὑπὲρ τῶν ἐχθρῶν ὑμῶν, νηστεύετε δὲ ὑπὲρ τῶν διωκόντων ὑμᾶς· ποία γὰρ χάρις, ἐὰν ἀγαπᾶτε τοὺς ἀγαπῶντας ὑμᾶς; οὐχὶ καὶ τὰ ἔθνη τὸ αὐτὸ ποιοῦσιν; ὑμεῖς δὲ ἀγαπᾶτε τοὺς μισοῦντας ὑμᾶς, καὶ οὐχ ἕξετε ἐχθρόν.', x: ['Matt 5:44'] }
    ]
  },

  'didache-9': {
    work: 'didache', kind: 'chapter', title: 'Chapter 9', sub: 'The Eucharist', cite: 'Did. 9', ch: 9, langs: ['en', 'grc'], ed: { en: 'anf7', grc: 'lightfoot' }, prev: 'didache-1',
    keyed: 'Verses 1–4', verses: [
      { n: 1, en: 'Now concerning the Eucharist, give thanks this way.', grc: 'Περὶ δὲ τῆς εὐχαριστίας, οὕτως εὐχαριστήσατε·', x: [] },
      { n: 2, en: 'First, concerning the cup: We thank thee, our Father, for the holy vine of David thy servant, which thou madest known to us through Jesus thy Servant; to thee be the glory for ever.', grc: 'πρῶτον περὶ τοῦ ποτηρίου· Εὐχαριστοῦμέν σοι, πάτερ ἡμῶν, ὑπὲρ τῆς ἁγίας ἀμπέλου Δαυὶδ τοῦ παιδός σου, ἧς ἐγνώρισας ἡμῖν διὰ Ἰησοῦ τοῦ παιδός σου· σοὶ ἡ δόξα εἰς τοὺς αἰῶνας.', x: [] },
      { n: 3, en: 'And concerning the broken bread: We thank thee, our Father, for the life and knowledge which thou madest known to us through Jesus thy Servant; to thee be the glory for ever.', grc: 'Περὶ δὲ τοῦ κλάσματος· Εὐχαριστοῦμέν σοι, πάτερ ἡμῶν, ὑπὲρ τῆς ζωῆς καὶ γνώσεως, ἧς ἐγνώρισας ἡμῖν διὰ Ἰησοῦ τοῦ παιδός σου· σοὶ ἡ δόξα εἰς τοὺς αἰῶνας.', x: [] },
      { n: 4, en: 'Even as this broken bread was scattered over the hills, and was gathered together and became one, so let thy Church be gathered together from the ends of the earth into thy kingdom; for thine is the glory and the power through Jesus Christ for ever.', grc: 'Ὥσπερ ἦν τοῦτο τὸ κλάσμα διεσκορπισμένον ἐπάνω τῶν ὀρέων καὶ συναχθὲν ἐγένετο ἕν, οὕτω συναχθήτω σου ἡ ἐκκλησία ἀπὸ τῶν περάτων τῆς γῆς εἰς τὴν σὴν βασιλείαν· ὅτι σοῦ ἐστιν ἡ δόξα καὶ ἡ δύναμις διὰ Ἰησοῦ Χριστοῦ εἰς τοὺς αἰῶνας.', x: ['1 Cor 10:17'] }
    ]
  }
};

// Verses that other texts point to, for the hover previews (KJV).
A.SNIPS = {
  'Gen 1:1': 'In the beginning God created the heaven and the earth.',
  'Exod 3:14': 'And God said unto Moses, I AM THAT I AM: and he said, Thus shalt thou say unto the children of Israel, I AM hath sent me unto you.',
  'Exod 33:20': 'And he said, Thou canst not see my face: for there shall no man see me, and live.',
  'Ps 19:1': 'The heavens declare the glory of God; and the firmament sheweth his handywork.',
  'Ps 33:6': 'By the word of the LORD were the heavens made; and all the host of them by the breath of his mouth.',
  'Ps 74:16': 'The day is thine, the night also is thine: thou hast prepared the light and the sun.',
  'Prov 8:22–23': 'The LORD possessed me in the beginning of his way, before his works of old. I was set up from everlasting, from the beginning, or ever the earth was.',
  'Isa 7:14': 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
  'Isa 9:2': 'The people that walked in darkness have seen a great light: they that dwell in the land of the shadow of death, upon them hath the light shined.',
  'Isa 49:6': '…I will also give thee for a light to the Gentiles, that thou mayest be my salvation unto the end of the earth.',
  'Matt 5:44': 'But I say unto you, Love your enemies, bless them that curse you, do good to them that hate you, and pray for them which despitefully use you, and persecute you;',
  'Matt 7:12': 'Therefore all things whatsoever ye would that men should do to you, do ye even so to them: for this is the law and the prophets.',
  'Matt 22:29': 'Jesus answered and said unto them, Ye do err, not knowing the scriptures, nor the power of God.',
  'Matt 22:37': 'Jesus said unto him, Thou shalt love the Lord thy God with all thy heart, and with all thy soul, and with all thy mind.',
  'Mark 16:19': 'So then after the Lord had spoken unto them, he was received up into heaven, and sat on the right hand of God.',
  'Luke 1:33': 'And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.',
  'Luke 1:35': 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  'John 3:19': 'And this is the condemnation, that light is come into the world, and men loved darkness rather than light, because their deeds were evil.',
  'John 5:26': 'For as the Father hath life in himself; so hath he given to the Son to have life in himself;',
  'John 5:28–29': 'Marvel not at this: for the hour is coming, in the which all that are in the graves shall hear his voice, and shall come forth; they that have done good, unto the resurrection of life; and they that have done evil, unto the resurrection of damnation.',
  'John 8:12': 'Then spake Jesus again unto them, saying, I am the light of the world: he that followeth me shall not walk in darkness, but shall have the light of life.',
  'John 15:26': 'But when the Comforter is come, whom I will send unto you from the Father, even the Spirit of truth, which proceedeth from the Father, he shall testify of me:',
  'John 17:5': 'And now, O Father, glorify thou me with thine own self with the glory which I had with thee before the world was.',
  'Acts 1:11': '…this same Jesus, which is taken up from you into heaven, shall so come in like manner as ye have seen him go into heaven.',
  'Acts 15:15': 'And to this agree the words of the prophets; as it is written,',
  'Acts 28:25': 'And when they agreed not among themselves, they departed, after that Paul had spoken one word, Well spake the Holy Ghost by Esaias the prophet unto our fathers,',
  'Rom 1:19–20': 'Because that which may be known of God is manifest in them; for God hath shewed it unto them. For the invisible things of him from the creation of the world are clearly seen, being understood by the things that are made, even his eternal power and Godhead; so that they are without excuse:',
  'Rom 6:14': 'For sin shall not have dominion over you: for ye are not under the law, but under grace.',
  'Rom 8:28': 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
  '1 Cor 6:19': 'What? know ye not that your body is the temple of the Holy Ghost which is in you, which ye have of God, and ye are not your own?',
  '1 Cor 10:17': 'For we being many are one bread, and one body: for we are all partakers of that one bread.',
  '1 Cor 15:3–4': 'For I delivered unto you first of all that which I also received, how that Christ died for our sins according to the scriptures; and that he was buried, and that he rose again the third day according to the scriptures:',
  '2 Cor 4:6': 'For God, who commanded the light to shine out of darkness, hath shined in our hearts, to give the light of the knowledge of the glory of God in the face of Jesus Christ.',
  'Gal 3:26': 'For ye are all the children of God by faith in Christ Jesus.',
  'Gal 4:4': 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
  'Eph 4:5': 'One Lord, one faith, one baptism,',
  'Phil 2:6': 'Who, being in the form of God, thought it not robbery to be equal with God:',
  'Col 1:16': 'For by him were all things created, that are in heaven, and that are in earth, visible and invisible, whether they be thrones, or dominions, or principalities, or powers: all things were created by him, and for him:',
  'Col 1:17': 'And he is before all things, and by him all things consist.',
  '1 Thess 2:13': 'For this cause also thank we God without ceasing, because, when ye received the word of God which ye heard of us, ye received it not as the word of men, but as it is in truth, the word of God, which effectually worketh also in you that believe.',
  '1 Tim 3:16': 'And without controversy great is the mystery of godliness: God was manifest in the flesh, justified in the Spirit, seen of angels, preached unto the Gentiles, believed on in the world, received up into glory.',
  '2 Tim 3:16': 'All scripture is given by inspiration of God, and is profitable for doctrine, for reproof, for correction, for instruction in righteousness:',
  '2 Tim 4:1': 'I charge thee therefore before God, and the Lord Jesus Christ, who shall judge the quick and the dead at his appearing and his kingdom;',
  'Heb 1:1': 'God, who at sundry times and in divers manners spake in time past unto the fathers by the prophets,',
  'Heb 1:2': 'Hath in these last days spoken unto us by his Son, whom he hath appointed heir of all things, by whom also he made the worlds;',
  'Heb 2:14': 'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;',
  'Heb 11:3': 'Through faith we understand that the worlds were framed by the word of God, so that things which are seen were not made of things which do appear.',
  '2 Pet 1:21': 'For the prophecy came not in old time by the will of man: but holy men of God spake as they were moved by the Holy Ghost.',
  '1 John 1:1': 'That which was from the beginning, which we have heard, which we have seen with our eyes, which we have looked upon, and our hands have handled, of the Word of life;',
  '1 John 3:1': 'Behold, what manner of love the Father hath bestowed upon us, that we should be called the sons of God: therefore the world knoweth us not, because it knew him not.',
  '1 John 4:12': 'No man hath seen God at any time. If we love one another, God dwelleth in us, and his love is perfected in us.',
  '1 John 5:11': 'And this is the record, that God hath given to us eternal life, and this life is in his Son.',
  'Rev 19:13': 'And he was clothed with a vesture dipped in blood: and his name is called The Word of God.'
};

// Strong's entries for the words keyed so far. Glosses are short; the
// definitions paraphrase Strong's (1890).
A.LEX = {
  G1722: ['ἐν', 'en', 'preposition', 'in, on, among', 'A primary preposition of position: in, at, on, by, with; of place, time or state.'],
  G746: ['ἀρχή', 'archē', 'noun, feminine', 'beginning, origin; rule', 'A commencement, or the first in order or rank: beginning, corner, first estate, magistrate, principality, rule.'],
  G2258: ['ἦν', 'ēn', 'verb, imperfect', 'was', 'Imperfect of εἰμί (G1510), to be: I was, it was.'],
  G3588: ['ὁ', 'ho', 'article', 'the', 'The definite article, in all its inflections: the, this, that, one, he, she, it.'],
  G3056: ['λόγος', 'logos', 'noun, masculine', 'word, saying, reason; the Word', 'Something said, including the thought: a word, saying, account, reason or matter; of Christ, the Word, the divine expression.'],
  G2532: ['καί', 'kai', 'conjunction', 'and, also, even', 'And, also, even, so, then, too; often a continuative.'],
  G4314: ['πρός', 'pros', 'preposition', 'toward, with', 'A preposition of direction: forward to, toward; with the accusative, at, near, with.'],
  G2316: ['θεός', 'theos', 'noun, masculine', 'God, a god', 'A deity; especially, with the article, the supreme Divinity: God.'],
  G3778: ['οὗτος', 'houtos', 'demonstrative pronoun', 'this, this one', 'The he, she, it: this, these, that; this one.'],
  G3956: ['πᾶς', 'pas', 'adjective', 'all, every', 'All, any, every, the whole: all things, everyone, whatsoever.'],
  G1223: ['διά', 'dia', 'preposition', 'through; because of', 'A primary preposition denoting the channel of an act: through; with the accusative, on account of.'],
  G846: ['αὐτός', 'autos', 'personal pronoun', 'he, she, it; self, same', 'The reflexive pronoun self, used of the third person: he, she, it, they; also the same.'],
  G1096: ['γίνομαι', 'ginomai', 'verb', 'to come into being, become', 'To cause to be, to become: to arise, be made, be done, come to pass, happen.'],
  G5565: ['χωρίς', 'chōris', 'adverb', 'apart from, without', 'At a space, separately; as a preposition, apart from, without, beside.'],
  G3761: ['οὐδέ', 'oude', 'conjunction', 'not even, nor', 'Not however, neither, nor, not even.'],
  G1520: ['εἷς', 'heis', 'numeral', 'one', 'A primary numeral: one, a certain one, the first.'],
  G3739: ['ὅς', 'hos', 'relative pronoun', 'who, which, that', 'The relative pronoun: who, which, what, that.'],
  G2222: ['ζωή', 'zōē', 'noun, feminine', 'life', 'Life, whether of the body or, in the New Testament especially, the life that is from God.'],
  G5457: ['φῶς', 'phōs', 'noun, neuter', 'light', 'Luminousness, whether natural or figurative: fire, light.'],
  G444: ['ἄνθρωπος', 'anthrōpos', 'noun, masculine', 'man, human being', 'Man-faced, that is, a human being: certain, man.'],
  G4653: ['σκοτία', 'skotia', 'noun, feminine', 'darkness', 'Dimness, obscurity, whether literal or figurative: dark, darkness.'],
  G5316: ['φαίνω', 'phainō', 'verb', 'to shine, appear', 'To lighten, to shine; to show oneself, appear, be seen.'],
  G3756: ['οὐ', 'ou', 'adverb', 'not', 'The absolute negative adverb: no, not.'],
  G2638: ['καταλαμβάνω', 'katalambanō', 'verb', 'to seize, overtake, grasp', 'To take eagerly, seize, possess; to overtake; to apprehend, comprehend, attain.'],
  H7225: ['רֵאשִׁית', 'rēʾšîṯ', 'noun, feminine', 'beginning, first', 'The first, in place, time, order or rank: beginning, chief, first-fruits.'],
  H1254: ['בָּרָא', 'bārāʾ', 'verb', 'to create', 'To create; in its active forms used of God alone.'],
  H430: ['אֱלֹהִים', 'ʾĕlōhîm', 'noun, masculine plural', 'God, gods', 'Gods in the ordinary sense; used in the plural of majesty of the supreme God.'],
  H853: ['אֵת', 'ʾēṯ', 'particle', 'sign of the direct object', 'Properly self; used to point out the object of a verb or preposition. Not translated.'],
  H8064: ['שָׁמַיִם', 'šāmayim', 'noun, masculine', 'heavens, sky', 'The sky, as aloft; the visible heavens and the higher heaven where God dwells.'],
  H776: ['אֶרֶץ', 'ʾereṣ', 'noun, feminine', 'earth, land', 'To be firm: the earth, land, country, ground.'],
  H1961: ['הָיָה', 'hāyâ', 'verb', 'to be, become', 'To exist, be or become; to come to pass.'],
  H8414: ['תֹּהוּ', 'tōhû', 'noun, masculine', 'formlessness, waste', 'To lie waste: a desolation; figuratively, a worthless thing; without form.'],
  H922: ['בֹּהוּ', 'bōhû', 'noun, masculine', 'emptiness, void', 'To be empty: a vacuity, an undistinguishable ruin; void.'],
  H2822: ['חֹשֶׁךְ', 'ḥōšeḵ', 'noun, masculine', 'darkness', 'The dark; hence misery, destruction, death, ignorance.'],
  H6440: ['פָּנִים', 'pānîm', 'noun, masculine plural', 'face, surface', 'The face, as the part that turns; before, upon the face of.'],
  H8415: ['תְּהוֹם', 'tᵊhôm', 'noun', 'the deep, abyss', 'An abyss, as a surging mass of water; the deep sea.'],
  H7307: ['רוּחַ', 'rûaḥ', 'noun, feminine', 'spirit, wind, breath', 'Wind; by resemblance breath; figuratively, spirit: of God, of a person.'],
  H7363: ['רָחַף', 'rāḥap̄', 'verb', 'to hover, brood', 'To brood; to be relaxed: flutter, move, shake.'],
  H4325: ['מַיִם', 'mayim', 'noun, masculine plural', 'water, waters', 'Water, waters; of the seas, rivers and rain.'],
  H559: ['אָמַר', 'ʾāmar', 'verb', 'to say', 'To say, speak, utter, answer, command.'],
  H216: ['אוֹר', 'ʾôr', 'noun', 'light', 'Illumination or luminary, in every sense, including lightning, happiness.']
};
