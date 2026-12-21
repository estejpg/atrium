/* The frame every page shares: the library column on the left, the page in
   the middle, the quiet column on the right. Plus what floats over them:
   the palette (⌘K), popovers, the toast, and the motion. */
(function () {
  const A = window.A;
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${A.ICONS[name] || ''}"/></svg>`;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('atrium.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('atrium.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const params = new URLSearchParams(location.search);
  Object.assign(A, { $, $$, esc, ic, store, params, reduce });

  // The mark: a pediment on two columns, in pixels (tools/render.py draws the same).
  const MARK = ['......####......', '....########....', '..############..', '################', '................', '################', '.##..........##.', '.##...####...##.', '.##..##..##..##.', '.##..##..##..##.', '.##..##..##..##.', '.##..##..##..##.', '.##..........##.', '################', '................', '################'];
  A.mark = (cls = 'mark') => {
    let r = '';
    MARK.forEach((row, y) => { row.replace(/#+/g, (m, x) => { r += `<rect x="${x}" y="${y}" width="${m.length}" height="1"/>`; }); });
    return `<svg class="${cls}" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${r}</svg>`;
  };

  // --- references: "Jn 1:14", "ST I q2 a3", "WCF 1.4", "HC 1", "Did 9", "G3056" -----
  const BOOKS = A.BOOKS.ot.concat(A.BOOKS.nt);
  const alias = {};
  const key = (s) => s.toLowerCase().replace(/[.\s]/g, '');
  BOOKS.forEach(([id, name, ab]) => { alias[key(name)] = id; alias[key(ab)] = id; alias[id] = id; });
  Object.assign(alias, { jn: 'john', jhn: 'john', joh: 'john', gn: 'genesis', ge: 'genesis', ex: 'exodus', mt: 'matthew', mk: 'mark', mr: 'mark', lk: 'luke', ps: 'psalms', psa: 'psalms', psalm: 'psalms', pss: 'psalms', pr: 'proverbs', is: 'isaiah', jer: 'jeremiah', ro: 'romans', heb: 'hebrews', re: 'revelation', rv: 'revelation', '1jn': '1john', '2jn': '2john', '3jn': '3john', '1co': '1corinthians', '2co': '2corinthians', ac: 'acts', php: 'philippians', song: 'song', sos: 'song', canticles: 'song', jas: 'james', jm: 'james' });
  A.book = (id) => BOOKS.find((b) => b[0] === id);
  A.bookByWord = (w) => {
    const k = key(w);
    if (alias[k]) return alias[k];
    if (k.length < 3) return null;
    const hits = BOOKS.filter((b) => key(b[1]).startsWith(k));
    return hits.length === 1 ? hits[0][0] : null;
  };
  A.parseRef = function (q) {
    const s = String(q || '').trim().replace(/[–—]/g, '-');
    if (!s) return null;
    let m;
    if ((m = s.match(/^([GH])\s*0*(\d{1,4})$/i))) {
      const id = m[1].toUpperCase() + m[2];
      return { label: 'Strong’s ' + id, href: 'lexicon.html?s=' + id, kind: 'lexicon' };
    }
    if ((m = s.match(/^(?:st|summa(?:\s+theologiae)?)\s*(?:i|1)\b[\s,.]*(?:q\.?\s*)?(\d+)[\s,.]*(?:a\.?\s*)?(\d+)?/i))) {
      const t = 'st-1-' + m[1] + '-' + (m[2] || '1');
      return { label: 'ST I, q. ' + m[1] + (m[2] ? ', a. ' + m[2] : ''), href: 'read.html?t=' + t, kind: 'text' };
    }
    if ((m = s.match(/^wcf\s*(\d+)(?:[.:\s]+(\d+))?$/i))) return { label: 'WCF ' + m[1] + (m[2] ? '.' + m[2] : ''), href: 'read.html?t=wcf-' + m[1] + (m[2] ? '#s' + m[2] : ''), kind: 'text' };
    if ((m = s.match(/^(?:hc|heidelberg)\s*(?:q\.?\s*)?(\d+)$/i))) return { label: 'Heidelberg Q. ' + m[1], href: 'read.html?t=heidelberg-1#q' + m[1], kind: 'text' };
    if ((m = s.match(/^(?:did|didache)\.?\s*(\d+)(?:[.:\s]+(\d+))?$/i))) return { label: 'Didache ' + m[1] + (m[2] ? '.' + m[2] : ''), href: 'read.html?t=didache-' + m[1] + (m[2] ? '#v' + m[2] : ''), kind: 'text' };
    if ((m = s.match(/^ccc\s*¶?\s*(\d+)$/i))) return { label: 'CCC ¶ ' + m[1], href: 'work.html?w=ccc#contents', kind: 'text' };
    if ((m = s.match(/^((?:[123]\s*)?[a-z][a-z.\s]*?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?)?$/i))) {
      const id = A.bookByWord(m[1]);
      if (!id) return null;
      const b = A.book(id);
      const ch = Math.min(+m[2], b[3]);
      const v = m[3] ? +m[3] : null;
      return { label: b[1] + ' ' + ch + (v ? ':' + v + (m[4] ? '–' + m[4] : '') : ''), href: 'read.html?t=' + id + '-' + ch + (v ? '#v' + v : ''), kind: 'scripture', book: id, ch, v };
    }
    return null;
  };
  // Text for a reference, for the hover previews.
  A.refText = function (label) {
    if (A.SNIPS[label]) return A.SNIPS[label];
    const r = A.parseRef(label);
    if (r && r.book) {
      const t = A.TEXTS[r.book + '-' + r.ch];
      const v = t && r.v && t.verses.find((x) => x.n === r.v);
      if (v) return v.en;
    }
    return null;
  };
  A.refLink = (label) => {
    const r = A.parseRef(label);
    return `<a class="ref" href="${esc(r ? r.href : 'search.html?q=' + encodeURIComponent(label))}" data-ref="${esc(label)}">${esc(label)}</a>`;
  };

  // Greek to Latin letters, for the interlinear and the lexicon.
  A.translit = function (word) {
    const map = { α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'ē', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'ph', χ: 'ch', ψ: 'ps', ω: 'ō' };
    const nfd = word.normalize('NFD');
    const rough = /̔/.test(nfd.slice(0, 4));
    const cap = /^[Α-Ω]/.test(nfd);
    let out = '';
    for (const ch of nfd.toLowerCase()) if (map[ch]) out += map[ch];
    out = out.replace(/ay/g, 'au').replace(/ey/g, 'eu').replace(/ēy/g, 'ēu').replace(/oy/g, 'ou').replace(/yi/g, 'ui').replace(/g([gkxc])/g, 'n$1');
    if (rough) out = 'h' + out;
    out = out.replace(/^y/, 'hy');
    return cap ? out.charAt(0).toUpperCase() + out.slice(1) : out;
  };
  A.fold = (s) => String(s).normalize('NFD').replace(/[̀-֑ͯ-ׇ]/g, '').toLowerCase();

  // --- the frame ---------------------------------------------------------------
  function treeGroups() {
    const W = A.WORKS;
    const it = (label, href, icon, id) => ({ label, href, icon, id });
    return [
      ['scripture', 'Scripture', [it('Overview', 'collection.html?c=scripture', 'grid', 'c:scripture'), it('Genesis', 'work.html?w=genesis', 'book', 'genesis'), it('Gospel of John', 'work.html?w=john', 'book', 'john'), it('Strong’s Lexicon', 'lexicon.html', 'lex', 'lexicon')]],
      ['creeds', 'Creeds', [it('Overview', 'collection.html?c=creeds', 'grid', 'c:creeds'), it('Apostles’ Creed', 'work.html?w=apostles', 'creed', 'apostles'), it('Nicene Creed', 'work.html?w=nicene', 'creed', 'nicene')]],
      ['councils', 'Councils', [it('All fourteen', 'collection.html?c=councils', 'grid', 'c:councils'), it('Nicaea I, 325', 'work.html?w=nicaea-i', 'columns', 'nicaea-i'), it('Trent, 1545', 'work.html?w=trent', 'columns', 'trent'), it('Vatican II, 1962', 'work.html?w=vatican-ii', 'columns', 'vatican-ii')]],
      ['catechism', 'Catechism', [it('Catechism of the Catholic Church', 'work.html?w=ccc', 'key', 'ccc')]],
      ['confessions', 'Confessions', [it('Overview', 'collection.html?c=confessions', 'grid', 'c:confessions'), it('Heidelberg Catechism', 'work.html?w=heidelberg', 'list', 'heidelberg'), it('Westminster Confession', 'work.html?w=wcf', 'list', 'wcf')]],
      ['aquinas', 'Aquinas', [it('Summa Theologiae', 'work.html?w=st', 'question', 'st'), it('Summa Contra Gentiles', 'work.html?w=scg', 'sun', 'scg')]],
      ['early', 'Early church', [it('Didache', 'work.html?w=didache', 'bread', 'didache')]],
      ['about', 'About & sources', [it('How Atrium works', 'about.html', 'info', 'about'), it('Sources & licences', 'about.html#sources', 'info', 'sources')]]
    ].map(([k, label, items]) => ({ k, label, items, n: items.length }));
  }
  const groupOf = { scripture: 'scripture', creeds: 'creeds', councils: 'councils', catechism: 'catechism', confessions: 'confessions', summa: 'aquinas', scg: 'aquinas', early: 'early' };

  function left(cur) {
    const groups = treeGroups();
    const curW = A.WORKS[cur] || A.bookWork(cur);
    const want = cur && cur.startsWith('c:') ? groupOf[cur.slice(2)] : curW ? groupOf[curW.collection] : cur === 'lexicon' ? 'scripture' : (cur === 'about' || cur === 'sources') ? 'about' : null;
    const open = Object.assign({ scripture: true, creeds: true }, store.get('open', {}));
    if (want) open[want] = true;
    const tree = groups.map((g) => `
      <div class="grp${open[g.k] ? ' open' : ''}" data-grp="${g.k}">
        <button type="button" class="grp-head" aria-expanded="${!!open[g.k]}" data-act="grp">
          <svg class="ico-s grp-sign" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M5.5 8h5"/><path class="v" d="M8 5.5v5"/></svg>
          ${esc(g.label)}</button>
        <div class="grp-body"><ul>${g.items.map((i) => `<li><a href="${i.href}"${i.id === cur ? ' aria-current="page"' : ''}>${ic(i.icon, 'ico-s')}${esc(i.label)}</a></li>`).join('')}</ul></div>
      </div>`).join('');
    const dark = html.classList.contains('dark');
    return `
    <aside class="side left" aria-label="Library">
      <div class="left-top">
        <a href="index.html" class="brand" aria-label="Atrium, home">${A.mark()}<span class="brand-name">Atrium</span></a>
        <div style="display:flex;gap:2px">
          <button type="button" class="iconbtn side-toggle" data-act="side" aria-label="Hide the library column" title="Hide sidebar  [">${ic('side')}</button>
          <button type="button" class="iconbtn only-sm" data-act="nav" aria-label="Close menu">${ic('close')}</button>
        </div>
      </div>
      <p class="brand-blurb"><b>Atrium</b> is a quiet library of Scripture, creeds, councils, catechisms, confessions and the Summa, set for reading in English, Hebrew, Greek and Latin.</p>
      <a href="read.html?t=john-1" class="ghost sm" style="align-self:flex-start">Start reading ${ic('arrow', 'ico-s')}</a>
      <div class="tools">
        <button type="button" class="iconbtn" data-act="expand" aria-label="Expand all" title="Expand all">${ic('expand')}</button>
        <button type="button" class="iconbtn" data-act="collapse" aria-label="Collapse all" title="Collapse all">${ic('collapse')}</button>
        <button type="button" class="iconbtn" data-act="palette" aria-label="Search the library" title="Search  ⌘K">${ic('search')}</button>
        <a class="iconbtn" href="library.html" aria-label="The whole library" title="The whole library"${cur === 'library' ? ' aria-current="page"' : ''}>${ic('shelf')}</a>
      </div>
      <nav class="tree" aria-label="Collections">
        <a href="index.html"${cur === 'home' ? ' aria-current="page"' : ''}>${ic('home', 'ico-s')}Home</a>
        ${tree}
      </nav>
      <div class="left-foot">
        <div class="links">
          <a class="iconbtn" href="about.html#changes" aria-label="What’s new" title="What’s new">${ic('rss')}</a>
          <a class="iconbtn" href="about.html#colophon" aria-label="How it is made" title="How it is made">${ic('code')}</a>
          <a class="iconbtn" href="about.html#corrections" aria-label="Send a correction" title="Send a correction">${ic('mail')}</a>
        </div>
        <button type="button" class="iconbtn on" data-act="theme" aria-label="${dark ? 'Switch to light theme' : 'Switch to dark theme'}" title="Theme">${ic(dark ? 'sunt' : 'moon')}</button>
      </div>
    </aside>`;
  }

  A.railDefault = function () {
    return `
      <section class="rail-sec">
        <h2>Recently added <a class="mono mute" href="about.html#changes">All</a></h2>
        <ol class="timeline">${A.UPDATES.slice(0, 3).map(([tag, date, text]) => `<li><span class="dot"></span><div class="row"><span class="tag">${esc(tag)}</span><span class="mute">${esc(date)}</span></div><p>${esc(text)}</p></li>`).join('')}</ol>
      </section>
      <div class="rail-gap"><canvas class="olive" width="120" height="120" aria-hidden="true"></canvas></div>
      ${A.railFoot()}`;
  };
  A.railFoot = () => `
      <section class="rail-foot">
        <p class="hint">Find a passage, or go straight to a reference like <a href="read.html?t=john-1#v1">Jn 1:1</a>, <a href="read.html?t=st-1-2-3">ST I q2 a3</a> or <a href="read.html?t=wcf-1#s4">WCF 1.4</a>.</p>
        <form class="goto" data-act="goto" role="search">
          <label class="field"><span class="sr">Go to a reference or search</span>
            <input type="text" name="q" placeholder="Go to, or search" autocomplete="off" spellcheck="false"><span class="kbd">↵</span></label>
        </form>
        <nav class="rail-links" aria-label="Help"><a href="about.html">Help</a><a href="about.html#sources">Sources &amp; licences</a></nav>
      </section>`;

  A.mount = function ({ cur, main, rail, title }) {
    if (title) document.title = title + ' · Atrium';
    const top = `
      <header class="topbar">
        <a href="index.html" class="brand" aria-label="Atrium, home">${A.mark()}<span class="brand-name">Atrium</span></a>
        <div style="display:flex;gap:4px">
          <button type="button" class="iconbtn" data-act="palette" aria-label="Search">${ic('search')}</button>
          <button type="button" class="ghost sm" data-act="nav" aria-expanded="false">${ic('menu', 'ico-s')} Menu</button>
        </div>
      </header>`;
    document.body.innerHTML = `
      <a class="skip" href="#main">Skip to the text</a>${top}
      <div class="shell">
        ${left(cur)}
        <main class="center" id="main" tabindex="-1">${main}</main>
        <aside class="side rail" aria-label="${rail && rail.includes('study') ? 'Study' : 'Updates and help'}">${rail == null ? A.railDefault() : rail}</aside>
      </div>
      <div class="scrim" data-act="scrim"></div>
      <div class="pop" role="dialog" aria-live="polite"></div>
      <div class="toast" role="status" aria-live="polite"></div>`;
    requestAnimationFrame(() => html.classList.remove('no-slide'));
    A.afterRender(document);
  };

  // Things to wire on any fresh HTML.
  A.afterRender = function (root) {
    $$('img.dith[data-dither]', root).forEach(ditherIn);
    $$('.reveal', root).forEach((el) => sight.observe(el));
    $$('.seg', root).forEach(segThumb);
    $$('canvas.olive', root).forEach(olive);
  };

  // --- actions -------------------------------------------------------------------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'grp') {
      const g = t.closest('.grp');
      g.classList.toggle('open');
      t.setAttribute('aria-expanded', g.classList.contains('open'));
      const o = store.get('open', {}); o[g.dataset.grp] = g.classList.contains('open'); store.set('open', o);
    } else if (act === 'expand' || act === 'collapse') {
      const o = {};
      $$('.grp').forEach((g) => { g.classList.toggle('open', act === 'expand'); $('.grp-head', g).setAttribute('aria-expanded', act === 'expand'); o[g.dataset.grp] = act === 'expand'; });
      store.set('open', o);
    } else if (act === 'side') {
      html.classList.toggle('side-off');
      store.set('sideOff', html.classList.contains('side-off'));
      t.setAttribute('aria-label', html.classList.contains('side-off') ? 'Show the library column' : 'Hide the library column');
    } else if (act === 'theme') {
      setTheme(html.classList.contains('dark') ? 'light' : 'dark');
    } else if (act === 'palette') {
      e.preventDefault(); palette.open();
    } else if (act === 'nav') {
      html.classList.toggle('nav-open'); scrim();
    } else if (act === 'study') {
      html.classList.toggle('rail-open'); scrim();
    } else if (act === 'scrim') {
      html.classList.remove('nav-open', 'rail-open'); palette.close(); scrim();
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-act="goto"]');
    if (!f) return;
    e.preventDefault();
    const q = f.q.value.trim();
    if (!q) return;
    const r = A.parseRef(q);
    location.href = r ? r.href : 'search.html?q=' + encodeURIComponent(q);
  });
  function scrim() {
    const on = html.classList.contains('nav-open') || html.classList.contains('rail-open') || palette.isOpen;
    const s = $('.scrim'); if (s) s.classList.toggle('show', on);
  }
  A.scrim = scrim;
  function setTheme(t) {
    store.set('theme', t);
    const go = () => {
      html.classList.toggle('dark', t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
      const b = $('[data-act="theme"]');
      if (b) { const d = html.classList.contains('dark'); b.innerHTML = ic(d ? 'sunt' : 'moon'); b.setAttribute('aria-label', d ? 'Switch to light theme' : 'Switch to dark theme'); }
      document.dispatchEvent(new CustomEvent('atrium:theme'));
    };
    go();
  }
  A.setTheme = setTheme;

  // keys: ⌘K or / for the palette, [ for the sidebar, Esc to close
  document.addEventListener('keydown', (e) => {
    const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.isOpen ? palette.close() : palette.open(); return; }
    if (e.key === 'Escape') { if (palette.isOpen) palette.close(); A.pop.hide(); html.classList.remove('nav-open', 'rail-open'); scrim(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); palette.open(); }
    else if (e.key === '[') { $('[data-act="side"]') && $('[data-act="side"]').click(); }
  });

  // --- popover ------------------------------------------------------------------------
  let popT = 0, popFor = null;
  A.pop = {
    show(anchor, body, opts = {}) {
      const p = $('.pop'); if (!p) return;
      clearTimeout(popT);
      p.innerHTML = body; p.className = 'pop' + (opts.cls ? ' ' + opts.cls : '');
      popFor = anchor;
      const r = anchor.getBoundingClientRect();
      p.style.left = '0px'; p.style.top = '0px';
      const pw = p.offsetWidth, ph = p.offsetHeight;
      let x = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), innerWidth - pw - 12);
      let below = r.bottom + 8 + ph < innerHeight || r.top < ph + 16;
      let y = below ? r.bottom + 8 : r.top - ph - 8;
      p.style.left = x + 'px'; p.style.top = Math.max(8, y) + 'px';
      p.style.setProperty('--ox', (r.left + r.width / 2 - x) + 'px');
      p.style.setProperty('--oy', below ? '0%' : '100%');
      requestAnimationFrame(() => p.classList.add('show'));
    },
    hide(delay = 0) {
      clearTimeout(popT);
      popT = setTimeout(() => { const p = $('.pop'); if (p) p.classList.remove('show'); popFor = null; }, delay);
    },
    keep() { clearTimeout(popT); },
    get anchor() { return popFor; }
  };
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest('.pop')) { A.pop.keep(); return; }
    const a = e.target.closest('[data-ref]');
    if (!a || a === popFor) return;
    clearTimeout(popT);
    popT = setTimeout(() => {
      const label = a.dataset.ref, txt = A.refText(label), r = A.parseRef(label);
      A.pop.show(a, `<div class="r"><b>${esc(label)}</b><span class="mono mute">KJV</span></div>
        <div class="txt">${txt ? esc(txt) : '<span class="mute" style="font-family:var(--ui);font-size:13.5px">This passage is not yet keyed in Atrium.</span>'}</div>
        <div class="more"><span class="mute">${r && r.book ? 'Scripture' : ''}</span><a href="${esc(r ? r.href : '#')}">Open ${ic('arrow', 'ico-s')}</a></div>`);
    }, 240);
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('[data-ref]') || e.target.closest('.pop.show:not(.sticky)')) {
      const to = e.relatedTarget;
      if (to && (to.closest('.pop') || to.closest('[data-ref]') === popFor)) return;
      if ($('.pop.sticky')) return;
      A.pop.hide(140);
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.pop') && !e.target.closest('[data-pop]')) A.pop.hide();
  });
  // Strong's: click a word with data-s
  A.lexPop = function (anchor, sn, surface) {
    const L = A.LEX[sn];
    if (!L) return;
    const he = sn[0] === 'H';
    A.pop.show(anchor, `<div class="r"><span class="mono" style="color:var(--rubric)">Strong’s ${sn}</span><span class="mono mute">${esc(L[2])}</span></div>
      <div class="lem" lang="${he ? 'he' : 'grc'}">${esc(L[0])}</div>
      <div class="mute" style="font-style:italic">${esc(L[1])}${surface && surface !== L[0] ? ` · here <span lang="${he ? 'he' : 'grc'}" style="font-style:normal">${esc(surface)}</span>` : ''}</div>
      <div class="def"><b style="font-weight:500">${esc(L[3])}.</b> ${esc(L[4])}</div>
      <div class="more"><span class="mute">${A.occurrences(sn).length} in Atrium</span><a href="lexicon.html?s=${sn}">Open entry ${ic('arrow', 'ico-s')}</a></div>`, { cls: 'sticky' });
  };
  A.occurrences = function (sn) {
    const out = [];
    Object.entries(A.TEXTS).forEach(([id, t]) => (t.verses || []).forEach((v) => {
      if ((v.w || []).some((w) => w[1] === sn)) out.push({ id, t, v });
    }));
    return out;
  };

  // --- toast ----------------------------------------------------------------------------
  let toastT = 0;
  A.toast = function (msg) {
    const t = $('.toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800);
  };
  A.copy = async function (text, msg = 'Copied') {
    try { await navigator.clipboard.writeText(text); A.toast(msg); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); A.toast(msg); }
  };

  // --- palette (⌘K) -----------------------------------------------------------------
  const palette = {
    isOpen: false, sel: 0, items: [],
    el() {
      let p = $('.palette');
      if (!p) {
        p = document.createElement('div');
        p.className = 'palette'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Search and go to');
        p.innerHTML = `<div class="in">${ic('search')}<input type="text" placeholder="Search, or type a reference like Jn 1:14" aria-label="Search, or type a reference" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="pal-list"><span class="kbd">esc</span></div>
          <ul id="pal-list" role="listbox"></ul>
          <div class="foot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> to move</span><span><span class="kbd">↵</span> to open</span><span style="margin-left:auto">References: Jn 1:14 · ST I q2 a3 · WCF 1.4 · G3056</span></div>`;
        document.body.appendChild(p);
        const input = $('input', p);
        input.addEventListener('input', () => { this.sel = 0; this.render(input.value); });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); }
          else if (e.key === 'Enter') { e.preventDefault(); const it = this.items[this.sel]; if (it) this.go(it); }
        });
        $('ul', p).addEventListener('mousemove', (e) => { const a = e.target.closest('a[data-i]'); if (a && +a.dataset.i !== this.sel) { this.sel = +a.dataset.i; this.mark(); } });
        $('ul', p).addEventListener('click', (e) => { const a = e.target.closest('a[data-i]'); if (!a) return; const it = this.items[+a.dataset.i]; if (it && it.run) { e.preventDefault(); this.go(it); } });
      }
      return p;
    },
    open() {
      const p = this.el();
      this.isOpen = true; scrim();
      requestAnimationFrame(() => p.classList.add('show'));
      const input = $('input', p); input.value = ''; this.render('');
      setTimeout(() => input.focus(), 20);
    },
    close() { const p = $('.palette'); if (p) p.classList.remove('show'); this.isOpen = false; scrim(); },
    move(d) { if (!this.items.length) return; this.sel = (this.sel + d + this.items.length) % this.items.length; this.mark(true); },
    mark(scroll) { $$('.palette li a').forEach((a) => a.setAttribute('aria-selected', +a.dataset.i === this.sel)); const a = $(`.palette li a[data-i="${this.sel}"]`); if (a && scroll) a.scrollIntoView({ block: 'nearest' }); },
    go(it) { if (it.run) { it.run(); this.close(); } else location.href = it.href; },
    all() {
      if (this._all) return this._all;
      const out = [];
      A.COLLECTIONS.forEach((c) => out.push({ g: 'Collections', label: c.name, sub: c.kick, href: 'collection.html?c=' + c.id, icon: c.icon }));
      Object.values(A.WORKS).forEach((w) => out.push({ g: 'Works', label: w.title, sub: (A.coll(w.collection).short || A.coll(w.collection).name) + (w.date ? ' · ' + w.date : ''), href: 'work.html?w=' + w.id, icon: w.icon || 'book' }));
      BOOKS.forEach((b) => out.push({ g: 'Books of the Bible', label: b[1], sub: b[3] + ' chapters', href: 'work.html?w=' + b[0], icon: 'book', quiet: true }));
      Object.entries(A.LEX).forEach(([sn, L]) => out.push({ g: 'Lexicon', label: L[0] + ' · ' + L[1], sub: sn + ' · ' + L[3], href: 'lexicon.html?s=' + sn, icon: 'lex', quiet: true, extra: sn }));
      out.push({ g: 'Pages', label: 'The whole library', sub: 'Shelf and list', href: 'library.html', icon: 'shelf' });
      out.push({ g: 'Pages', label: 'Sources & licences', sub: 'Every edition', href: 'about.html#sources', icon: 'info' });
      out.push({ g: 'Pages', label: 'How Atrium works', sub: 'About', href: 'about.html', icon: 'info' });
      out.push({ g: 'Settings', label: 'Switch theme', sub: 'Light or dark', icon: 'moon', run: () => setTheme(html.classList.contains('dark') ? 'light' : 'dark') });
      out.push({ g: 'Settings', label: 'Hide or show the library column', sub: '[', icon: 'side', run: () => $('[data-act="side"]').click() });
      return (this._all = out);
    },
    render(q) {
      const list = [];
      const r = A.parseRef(q);
      if (r) list.push({ g: 'Go to', label: r.label, sub: r.kind === 'lexicon' ? 'Lexicon' : 'Open', href: r.href, icon: 'arrow' });
      const f = A.fold(q.trim());
      if (!f) {
        const last = store.get('last', null);
        if (last) list.push({ g: 'Continue', label: last.label, sub: last.title, href: last.href, icon: 'mark' });
        ['john', 'nicene', 'st', 'wcf', 'didache'].forEach((id) => { const w = A.WORKS[id]; list.push({ g: 'Suggested', label: w.title, sub: w.kick, href: 'work.html?w=' + id, icon: w.icon }); });
      } else {
        const hits = this.all().filter((x) => A.fold(x.label + ' ' + (x.sub || '') + ' ' + (x.extra || '')).includes(f));
        hits.sort((a, b) => (A.fold(a.label).startsWith(f) ? 0 : 1) - (A.fold(b.label).startsWith(f) ? 0 : 1) || (a.quiet ? 1 : 0) - (b.quiet ? 1 : 0));
        list.push(...hits.slice(0, 14));
        list.push({ g: 'Search', label: 'Search the texts for “' + q.trim() + '”', sub: 'Full text', href: 'search.html?q=' + encodeURIComponent(q.trim()), icon: 'search' });
      }
      this.items = list;
      let g = '';
      $('.palette ul').innerHTML = list.map((x, i) => {
        const head = x.g !== g ? `<li class="grp" role="presentation">${esc((g = x.g))}</li>` : '';
        return head + `<li role="presentation"><a role="option" data-i="${i}" href="${esc(x.href || '#')}" aria-selected="${i === this.sel}">${ic(x.icon || 'arrow')}<span>${esc(x.label)}</span><span class="s">${esc(x.sub || '')}</span></a></li>`;
      }).join('') || `<li class="grp">Nothing found</li>`;
    }
  };
  A.palette = palette;

  // --- motion: reveal on scroll, segmented thumbs, dither-in, the olive tree ------------
  const sight = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('seen'); sight.unobserve(e.target); }
  }), { rootMargin: '100000px 0px -6% 0px' }) : { observe: (el) => el.classList.add('seen') };

  function segThumb(seg) {
    let th = $('.thumb', seg);
    if (!th) { th = document.createElement('span'); th.className = 'thumb'; seg.prepend(th); }
    const place = () => {
      const on = $('button[aria-pressed="true"]', seg);
      if (!on) { th.style.width = '0'; return; }
      th.style.left = on.offsetLeft + 'px'; th.style.width = on.offsetWidth + 'px';
    };
    th.style.transition = 'none'; place(); th.offsetWidth; th.style.transition = '';
    seg._place = place;
    if (document.fonts) document.fonts.ready.then(place);
  }
  A.segThumb = segThumb;

  // A picture arrives the way a dithered one should: in its own dots, coarse to fine.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function ditherIn(img) {
    if (reduce) return;
    const run = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w) return;
      const c = document.createElement('canvas');
      c.width = w; c.height = h; c.className = img.className; c.setAttribute('aria-hidden', 'true');
      c.style.cssText = img.style.cssText;
      const ctx = c.getContext('2d');
      let src;
      try { ctx.drawImage(img, 0, 0); src = ctx.getImageData(0, 0, w, h); } catch (e) { return; }
      const out = ctx.createImageData(w, h);
      ctx.clearRect(0, 0, w, h);
      img.style.display = 'none';
      img.after(c);
      let step = 0;
      const tick = () => {
        step++;
        const d = out.data, s = src.data;
        for (let y = 0; y < h; y++) {
          const by = ((y >> 1) & 3) << 2;
          for (let x = 0; x < w; x++) {
            if (BAYER[by + ((x >> 1) & 3)] < step) { const i = (y * w + x) << 2; d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = s[i + 3]; }
          }
        }
        ctx.putImageData(out, 0, 0);
        if (step < 16) setTimeout(tick, 42);
        else { img.style.display = ''; c.remove(); }
      };
      tick();
    };
    const start = () => (img.complete && img.naturalWidth ? run() : img.addEventListener('load', run, { once: true }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { rootMargin: '0px 0px -10% 0px' });
      io.observe(img);
    } else start();
  }

  // An olive branch grows in the quiet column: one-bit pixels, a new shape each day.
  function olive(cv) {
    const W = cv.width, H = cv.height;
    const ctx = cv.getContext('2d');
    cv.style.width = W * 2 + 'px'; cv.style.height = H * 2 + 'px';
    const day = Math.floor(Date.now() / 864e5);
    let seed = day * 9301 + 49297;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const ops = [];
    const px = (x, y, k = 'i') => ops.push([Math.round(x), Math.round(y), k]);
    // ground
    for (let x = 22; x < W - 22; x++) if ((x * 7) % 3) px(x, H - 2);
    for (let x = 30; x < W - 30; x += 2) px(x, H - 1);
    function branch(x, y, a, len, wdt, depth) {
      const steps = Math.max(2, Math.round(len));
      for (let i = 0; i < steps; i++) {
        x += Math.cos(a); y -= Math.sin(a);
        a += (rnd() - 0.5) * 0.18;
        for (let k = 0; k < wdt; k++) px(x + k * Math.sin(a) * 0.9, y + k * Math.cos(a) * 0.9);
        if (depth < 2 && i > steps * 0.4 && rnd() < 0.08) leaf(x, y, a + (rnd() < 0.5 ? 1 : -1) * 0.9);
      }
      if (depth >= 4 || len < 4) { for (let j = 0; j < 3; j++) leaf(x, y, a + (j - 1) * 0.7); if (rnd() < 0.35) fruit(x + 2, y + 2); return; }
      const n = depth < 1 ? 2 : 1 + (rnd() < 0.6 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const da = (j === 0 ? -1 : 1) * (0.35 + rnd() * 0.45);
        branch(x, y, a + da, len * (0.62 + rnd() * 0.18), Math.max(1, wdt - 1), depth + 1);
      }
    }
    function leaf(x, y, a) {
      const L = 4 + Math.round(rnd() * 2);
      for (let i = 1; i <= L; i++) {
        const t = i / L, wv = Math.sin(t * Math.PI) * 1.2;
        const cx = x + Math.cos(a) * i, cy = y - Math.sin(a) * i;
        px(cx, cy, 'l');
        if (wv > 0.8) px(cx + Math.sin(a), cy + Math.cos(a), 'l');
      }
    }
    function fruit(x, y) { px(x, y, 'o'); px(x + 1, y, 'o'); px(x, y + 1, 'o'); px(x + 1, y + 1, 'o'); }
    branch(W / 2, H - 2, Math.PI / 2 + (rnd() - 0.5) * 0.2, 26, 3, 0);
    const draw = (n) => {
      const ink = getComputedStyle(html).getPropertyValue('--ink').trim() || '#262826';
      const mute = getComputedStyle(html).getPropertyValue('--mute').trim() || '#686A65';
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < n; i++) { const [x, y, k] = ops[i]; ctx.fillStyle = k === 'l' ? mute : ink; ctx.fillRect(x, y, 1, 1); }
    };
    if (reduce) { draw(ops.length); }
    else {
      let n = 0;
      const per = Math.ceil(ops.length / 90);
      const grow = () => { n = Math.min(ops.length, n + per); draw(n); if (n < ops.length) requestAnimationFrame(grow); };
      setTimeout(grow, 300);
    }
    document.addEventListener('atrium:theme', () => draw(ops.length));
  }
})();
