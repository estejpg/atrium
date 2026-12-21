/* The pages that are not the reader: home, library, collection, work,
   lexicon, search, about, and the page for nothing. */
(function () {
  const A = window.A;
  const { $, $$, esc, ic, store, params } = A;

  // --- shared pieces -----------------------------------------------------------------
  const pic = (name, alt, extra = '') => `<img class="dith" src="assets/${name}.png" alt="${esc(alt || '')}" data-dither ${extra}>`;
  const status = (s) => `<span class="status ${s}">${A.STATUS[s] || s}</span>`;
  const langs = (arr) => `<span class="langs">${(arr || []).map((l) => `<span class="lang" title="${A.LANGS[l]}">${l}</span>`).join('')}</span>`;
  const crumbs = (items) => `<nav class="crumbs rise" aria-label="Breadcrumb">${items.map(([l, h], i) => (i ? '<span class="sep">/</span>' : '') + (h ? `<a href="${h}">${esc(l)}</a>` : `<span aria-current="page">${esc(l)}</span>`)).join('')}</nav>`;
  const LINES = {
    toc: [[60, 0, 1], [80, 8], [70, 8], [74, 16], [64, 16], [70, 16], [55, 8]],
    art: [[30, 0, 1], [90, 0], [84, 0], [30, 0, 1], [88, 0], [76, 0], [60, 0]],
    par: [[42, 0, 1], [44, 0], [40, 0], [44, 0], [38, 0], [42, 0], [36, 0]],
    il: [[18, 0, 1], [14, 4], [20, 0, 1], [16, 4], [22, 0, 1], [12, 4], [80, 0]]
  };
  const sheet = (kind) => {
    if (kind === 'par') return `<div class="sheet" style="flex-direction:row;gap:10px">${[0, 1].map((c) => `<div style="flex:1;display:flex;flex-direction:column;gap:6px">${LINES.par.map(([w, x, s], i) => `<span class="${s && !c ? 's' : ''}" style="width:${w * 2 - (c ? 10 : 0) - i * 3}%"></span>`).join('')}</div>`).join('')}</div>`;
    if (kind === 'il') return `<div class="sheet" style="flex-direction:row;flex-wrap:wrap;gap:8px 6px;align-content:flex-start">${Array.from({ length: 12 }, (_, i) => `<div style="display:flex;flex-direction:column;gap:3px;width:${22 + (i * 7) % 12}%"><span class="s"></span><span style="width:70%"></span></div>`).join('')}</div>`;
    return `<div class="sheet">${LINES[kind].map(([w, x, s]) => `<span class="${s ? 's' : ''}" style="width:${w}%;margin-left:${x}%"></span>`).join('')}</div>`;
  };
  const thumbs = (list) => list ? `<div class="thumbs reveal">${list.map(([cap, kind]) => `<figure><div class="frame">${sheet(kind)}</div><figcaption>${esc(cap)}</figcaption></figure>`).join('')}</div>` : '';
  const meta = (rows) => `<div class="meta rise" style="--d:.15s">${rows.map(([k, v]) => `<div><p class="k">${esc(k)}</p><p class="v">${esc(v)}</p></div>`).join('')}</div>`;
  A.editionsTable = (ids) => `<table class="tbl"><thead><tr><th>Text</th><th>Edition</th><th>Licence</th></tr></thead><tbody>${ids.map((id) => { const e = A.EDITIONS[id]; return `<tr><td>${esc(A.LANGS[e.lang])}</td><td>${esc(e.name)}<div class="mute" style="font-size:12.5px">${esc(e.note)}</div></td><td>${esc(e.licence)}</td></tr>`; }).join('')}</tbody></table>`;
  A.sourceLine = (ids, extra = '') => `<p class="source">${ic('info', 'ico-s')}<span>${ids.map((id) => { const e = A.EDITIONS[id]; return `${esc(A.LANGS[e.lang])}: ${esc(e.name)}, ${esc(e.note)}`; }).join(' · ')} · ${esc(licences(ids))}${extra}</span></p>`;
  const licences = (ids) => [...new Set(ids.map((id) => A.EDITIONS[id].licence))].join('; ');
  const workRow = (w) => `<li><a class="row" href="work.html?w=${w.id}"><span class="t">${esc(w.title)}</span><span class="d">${esc([w.group, w.date].filter(Boolean).join(' · ') || w.kick)}</span><span class="r">${status(w.status)}</span></a></li>`;
  const textCount = () => Object.keys(A.TEXTS).length;

  function railWith(sec) {
    return `${sec}<div class="rail-gap"><canvas class="olive" width="120" height="120" aria-hidden="true"></canvas></div>${A.railFoot()}`;
  }

  // --- home ----------------------------------------------------------------------------
  function home() {
    const today = Math.floor(Date.now() / 864e5);
    const daily = [['john-1', 1], ['genesis-1', 3], ['didache-9', 4], ['heidelberg-1', 1], ['john-1', 14], ['nicene', 1], ['didache-1', 3], ['john-1', 5], ['wcf-1', 7]];
    const [dt, dn] = daily[today % daily.length];
    const T = A.TEXTS[dt];
    const unit = (T.verses || T.blocks).find((x) => x.n === dn);
    const dCite = T.kind === 'scripture' || T.kind === 'chapter' ? `${T.cite}:${dn}` : T.kind === 'catechism' ? `Heidelberg Q. ${dn}` : T.kind === 'confession' ? `${T.cite}.${dn}` : `${T.cite}, art. ${dn}`;
    const dHref = `read.html?t=${dt}#${T.kind === 'catechism' ? 'q' : T.kind === 'confession' ? 's' : T.kind === 'creed' ? 'a' : 'v'}${dn}`;
    const last = store.get('last', null);
    const marks = store.get('marks', []);
    const nWorks = Object.keys(A.WORKS).length + A.BOOKS.ot.length + A.BOOKS.nt.length - 2;

    const main = `
    <div class="wrap">
      <div class="hero-pic rise">${pic('atrium', 'A courtyard with a colonnade open to the sky and a fountain in the middle, drawn in dots')}</div>
      <p class="kick rise" style="--d:.05s">${A.mark('ico-s')} A reading library</p>
      <h1 class="h1 rise" style="--d:.1s">The great texts of the Church, set for reading.</h1>
      <p class="lede rise" style="--d:.14s;margin-top:14px">Scripture in the languages it was written in, the creeds and councils, the catechisms and confessions, Aquinas and the Didache. Every text names its edition, and every line can be cited.</p>
      <div class="btns rise" style="--d:.18s;margin-top:24px">
        <a class="btn" href="read.html?t=john-1">Begin with John 1 ${ic('out', 'ico-s')}</a>
        <a class="ghost" href="library.html">${ic('shelf', 'ico-s')}Browse the library</a>
      </div>
      ${meta([['Collections', String(A.COLLECTIONS.length)], ['Works listed', String(nWorks)], ['Languages', 'Hebrew, Greek, Latin, English'], ['Texts', 'Public domain, named'],])}

      ${last || marks.length ? `
      <section class="sec reveal" aria-labelledby="h-cont">
        <div class="sec-head"><h2 class="h2" id="h-cont">Where you left off</h2><span class="mute">Kept on this device</span></div>
        <ul class="rows">
          ${last ? `<li><a class="row" href="${esc(last.href)}"><span class="t">${esc(last.label)}</span><span class="d">${esc(last.snip || last.title)}</span><span class="r"><span class="mono mute">Continue ${ic('arrow', 'ico-s')}</span></span></a></li>` : ''}
          ${marks.slice(0, 4).map((m) => `<li><a class="row" href="${esc(m.href)}"><span class="t">${ic('mark', 'ico-s')} ${esc(m.label)}</span><span class="d">${esc(m.snip)}</span><span class="r"><span class="mono mute">Marked</span></span></a></li>`).join('')}
        </ul>
      </section>` : ''}

      <section class="sec" aria-labelledby="h-coll">
        <div class="sec-head"><h2 class="h2" id="h-coll">The collections</h2><a class="mute" href="library.html">See all as a shelf ${ic('arrow', 'ico-s')}</a></div>
        <div class="cards">
          ${A.COLLECTIONS.map((c, i) => `
          <a class="card reveal" style="--d:${(i % 3) * 0.07}s" href="collection.html?c=${c.id}">
            <div class="pic">${pic(c.img, '')}</div>
            <h3>${esc(c.name)}</h3>
            <p>${esc(c.line)}</p>
            <div class="foot">${langs(c.langs)}<span class="mono mute">${esc(c.span)}</span></div>
          </a>`).join('')}
        </div>
      </section>

      <section class="sec reveal" aria-labelledby="h-day">
        <div class="sec-head"><h2 class="h2" id="h-day">A passage for today</h2><span class="mute">${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span></div>
        <figure style="margin:0;padding:8px 0 0">
          <blockquote style="margin:0;font-family:var(--serif);font-size:clamp(20px,2.4vw,25px);line-height:1.45;letter-spacing:-.005em;max-width:36ch">${esc(unit.q ? unit.q + ' ' + unit.en : unit.en)}</blockquote>
          <figcaption style="margin-top:14px;display:flex;gap:14px;align-items:center;font-size:13.5px"><span class="mono" style="color:var(--rubric)">${esc(dCite)}</span><a href="${dHref}">Read in context ${ic('arrow', 'ico-s')}</a></figcaption>
        </figure>
      </section>

      <section class="sec" aria-labelledby="h-how">
        <div class="sec-head"><h2 class="h2" id="h-how">How the reader works</h2><a class="mute" href="about.html">More ${ic('arrow', 'ico-s')}</a></div>
        <div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(228px,1fr))">
          ${[['par', 'In the original', 'Greek, Hebrew and Latin beside the English, or word over word in the interlinear.'], ['art', 'Cited to the line', 'Every verse, article and section has its own link and a copy-citation button.'], ['toc', 'Sources named', 'Each page says which edition it follows, and under what licence.']].map(([k, t, d], i) => `
            <div class="reveal" style="--d:${i * 0.07}s"><div class="thumbs" style="margin:0"><figure><div class="frame" style="width:100%">${sheet(k)}</div></figure></div><h3 style="font-size:15.5px;margin-top:12px">${t}</h3><p class="mute" style="font-size:13.5px;margin-top:4px">${d}</p></div>`).join('')}
        </div>
      </section>
      <p class="source">${ic('info', 'ico-s')}<span>Illustrations drawn for Atrium and dithered to one bit. Texts from public-domain editions, named on every page; the Catechism and Vatican II are indexed and linked, not reprinted. This is a draft: ${textCount()} texts are keyed so far.</span></p>
    </div>`;
    A.mount({ cur: 'home', main, title: 'A reading library' });
  }

  // --- library ---------------------------------------------------------------------------
  function library() {
    const st = { view: params.get('view') || store.get('libView', 'shelf'), coll: params.get('c') || 'all', lang: 'all', q: '' };
    const all = [];
    A.COLLECTIONS.forEach((c) => {
      if (c.id === 'scripture') {
        A.BOOKS.ot.concat(A.BOOKS.nt).forEach((b) => all.push(A.WORKS[b[0]] || A.bookWork(b[0])));
      } else A.worksIn(c.id).forEach((w) => all.push(w));
    });
    const wl = (w) => w.book ? (A.BOOKS.ot.some((b) => b[0] === w.book) ? ['he', 'en'] : ['grc', 'en']) : (A.coll(w.collection).langs);
    const main = `
    <div class="wrap wrap-wide">
      ${crumbs([['Home', 'index.html'], ['Library']])}
      <p class="kick rise">${ic('shelf', 'ico-s')} Everything in Atrium</p>
      <h1 class="h1 rise" style="--d:.05s">The library</h1>
      <p class="lede rise" style="--d:.1s;margin-top:12px">${all.length} works on one shelf. Dark spines are ready to read; faded ones are listed and on the way.</p>
      <div class="rise" style="--d:.15s;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin:28px 0 14px">
        <div class="chips" role="group" aria-label="Collection">
          <button class="chip" data-coll="all" aria-pressed="true">All<span class="n">${all.length}</span></button>
          ${A.COLLECTIONS.map((c) => `<button class="chip" data-coll="${c.id}" aria-pressed="false">${esc(c.short || c.name)}<span class="n">${all.filter((w) => w.collection === c.id).length}</span></button>`).join('')}
        </div>
      </div>
      <div class="rise" style="--d:.18s;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:18px">
        <label class="field" style="max-width:320px">${ic('search', 'ico-s')}<span class="sr">Filter by title</span><input type="search" id="lib-q" placeholder="Filter by title"></label>
        <div style="display:flex;gap:10px;align-items:center">
          <div class="seg" role="group" aria-label="Language">${['all', 'he', 'grc', 'la', 'en'].map((l) => `<button data-lang="${l}" aria-pressed="${l === 'all'}">${l === 'all' ? 'Any language' : A.LANGS[l]}</button>`).join('')}</div>
          <div class="seg" role="group" aria-label="View">${[['shelf', 'Shelf'], ['list', 'List']].map(([v, l]) => `<button data-view="${v}" aria-pressed="${st.view === v}">${ic(v === 'shelf' ? 'shelf' : 'list', 'ico-s')} ${l}</button>`).join('')}</div>
        </div>
      </div>
      <div id="lib-out"></div>
    </div>`;
    A.mount({ cur: 'library', main, title: 'Library' });
    const out = $('#lib-out');
    const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const draw = () => {
      const f = A.fold(st.q);
      const list = all.filter((w) => (st.coll === 'all' || w.collection === st.coll) && (st.lang === 'all' || wl(w).includes(st.lang)) && (!f || A.fold(w.title).includes(f)));
      if (!list.length) { out.innerHTML = `<div class="empty">${pic('lantern', '')}<h2>Nothing on this shelf</h2><p>No work matches these filters. Try another language or collection.</p></div>`; A.afterRender(out); return; }
      if (st.view === 'shelf') {
        // One shelf per part of the library, so every spine is in view at once.
        const isOT = (w) => w.book && A.BOOKS.ot.some((b) => b[0] === w.book);
        const shelves = [
          ['Old Testament', list.filter(isOT)],
          ['New Testament', list.filter((w) => w.book && !isOT(w))],
          ['Creeds, councils and the Catechism', list.filter((w) => ['creeds', 'councils', 'catechism'].includes(w.collection))],
          ['Confessions, Aquinas and the early church', list.filter((w) => ['confessions', 'summa', 'scg', 'early'].includes(w.collection))]
        ].filter(([, l]) => l.length);
        const spine = (w) => {
          const h = hash(w.id);
          const ready = w.status === 'ready' || w.status === 'partial';
          const pat = ready ? ['p4', 'p1', 'p2'][h % 3] : ['p3', 'p5', 'p1'][h % 3];
          const wd = w.book ? 19 + Math.min(7, Math.round(A.book(w.book)[3] / 9)) : 30 + (h % 12);
          return `<a role="listitem" class="spine ${pat}${ready || w.status === 'link' ? '' : ' dim'}" style="--w:${wd}px;--h:${w.book ? 124 + (h % 46) : 142 + (h % 40)}px" href="work.html?w=${w.id}" data-cap="${esc(w.title)} · ${esc(A.coll(w.collection).short || A.coll(w.collection).name)}${w.date ? ' · ' + esc(w.date) : ''} · ${A.STATUS[w.status]}" aria-label="${esc(w.title)}, ${A.STATUS[w.status]}"><span>${esc(w.book ? A.book(w.book)[2] : (w.short || w.title))}</span></a>`;
        };
        out.innerHTML = shelves.map(([name, l], i) => `<section class="reveal" style="--d:${i * 0.06}s;margin-bottom:26px" aria-label="${esc(name)}"><p class="mono mute" style="margin-bottom:6px">${esc(name)} · ${l.length}</p><div class="shelf" role="list">${l.map(spine).join('')}</div></section>`).join('') + `
        <p id="shelf-cap" class="mono mute" style="margin-top:12px;min-height:18px" aria-live="polite">Hover a spine to read its label.</p>`;
        const cap = $('#shelf-cap');
        $$('.spine', out).forEach((s) => { const show = () => { cap.textContent = s.dataset.cap; }; s.addEventListener('mouseenter', show); s.addEventListener('focus', show); });
      } else {
        const groups = A.COLLECTIONS.map((c) => [c, list.filter((w) => w.collection === c.id)]).filter(([, l]) => l.length);
        out.innerHTML = groups.map(([c, l]) => `<section class="sec reveal" style="margin-top:28px"><div class="sec-head"><h2 class="h2">${esc(c.name)}</h2><a class="mute" href="collection.html?c=${c.id}">${l.length} ${l.length === 1 ? 'work' : 'works'} ${ic('arrow', 'ico-s')}</a></div><ul class="rows">${l.map((w) => `<li><a class="row" href="work.html?w=${w.id}"><span class="t">${esc(w.title)}</span><span class="d">${esc([w.group || w.kick, w.date].filter(Boolean).join(' · '))}</span><span class="r">${status(w.status)}${langs(wl(w))}</span></a></li>`).join('')}</ul></section>`).join('');
      }
      A.afterRender(out);
    };
    document.addEventListener('click', (e) => {
      const c = e.target.closest('[data-coll]'), l = e.target.closest('[data-lang]'), v = e.target.closest('[data-view]');
      if (c) { st.coll = c.dataset.coll; $$('[data-coll]').forEach((b) => b.setAttribute('aria-pressed', b === c)); draw(); }
      if (l) { st.lang = l.dataset.lang; $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b === l)); l.parentElement._place(); draw(); }
      if (v) { st.view = v.dataset.view; store.set('libView', st.view); $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b === v)); v.parentElement._place(); draw(); }
    });
    $('#lib-q').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    if (st.coll !== 'all') { const b = $(`[data-coll="${st.coll}"]`); if (b) b.click(); else draw(); } else draw();
  }

  // --- collection ------------------------------------------------------------------------
  function collection() {
    const c = A.coll(params.get('c')) || A.COLLECTIONS[0];
    const works = A.worksIn(c.id);
    const first = works.find((w) => w.status === 'ready') || works.find((w) => w.status === 'partial') || works[0];
    let body = '';
    if (c.id === 'scripture') {
      const book = (b) => {
        const set = Object.values(A.TEXTS).filter((t) => t.book === b[0]).map((t) => t.ch);
        return `<div class="book${set.length ? ' set' : ''}" data-book="${b[0]}"><button type="button" aria-expanded="false" aria-controls="ch-${b[0]}"><span>${esc(b[1])}</span><span class="n">${b[3]}</span></button></div>`;
      };
      const testament = (key, name, lang) => `
        <section class="sec reveal" id="${key}" aria-labelledby="h-${key}">
          <div class="sec-head"><h2 class="h2" id="h-${key}">${name}</h2><span class="mute">${A.BOOKS[key].length} books · ${lang}</span></div>
          <div class="books">${A.BOOKS[key].map(book).join('')}</div>
        </section>`;
      body = testament('ot', 'Old Testament', 'Hebrew, English') + testament('nt', 'New Testament', 'Greek, English') + `
        <section class="sec reveal"><div class="sec-head"><h2 class="h2">Study tools</h2><span class="mute">Built into every chapter</span></div>
          <div class="cards">
            <a class="card" href="lexicon.html"><div class="pic">${pic('quill', '')}</div><h3>Strong’s Lexicon</h3><p>Every Greek and Hebrew word keyed so far, with its gloss and where it appears.</p></a>
            <a class="card" href="read.html?t=john-1&mode=il"><div class="pic">${pic('book', '')}</div><h3>Interlinear</h3><p>Word over word: the original, its sound, its number and its meaning.</p></a>
            <a class="card" href="read.html?t=john-1#v1"><div class="pic">${pic('scroll', '')}</div><h3>Cross-references</h3><p>From the Treasury of Scripture Knowledge, shown beside the verse you select.</p></a>
          </div></section>`;
    } else if (c.id === 'councils') {
      let prevYear = null;
      body = `<section class="sec reveal" aria-labelledby="h-ctl">
        <div class="sec-head"><h2 class="h2" id="h-ctl">Fourteen councils</h2><span class="mute"><span style="display:inline-block;width:8px;height:8px;background:var(--ink);margin-right:6px"></span>the seven ecumenical councils · <span style="display:inline-block;width:8px;height:8px;border:1px solid var(--ink);margin:0 6px"></span>general councils of the West</span></div>
        <ol class="ctl">${works.map((w) => {
          const gap = prevYear && w.year - prevYear > 300 ? `<li aria-hidden="true"><span></span><span></span><span class="gap">· · · ${w.year - prevYear} years · · ·</span></li>` : '';
          prevYear = w.year;
          return `${gap}<li class="${w.ecumenical ? 'ecu' : ''}"><span class="yr">${w.year}</span><span class="pip"></span><a class="row" href="work.html?w=${w.id}"><span class="t">${esc(w.title)} ${status(w.status)}</span><span class="d">${esc(w.line)}</span></a></li>`;
        }).join('')}</ol></section>`;
    } else if (works.length === 1) {
      const w = works[0];
      body = `<section class="sec reveal"><div class="sec-head"><h2 class="h2">${esc(w.title)}</h2>${status(w.status)}</div><ul class="rows">${workRow(w)}</ul></section>` + (A.TOC[w.id] ? `<section class="sec reveal" id="contents"><div class="sec-head"><h2 class="h2">Contents</h2></div>${toc(w)}</section>` : '');
    } else {
      const groups = [...new Set(works.map((w) => w.group || ''))];
      body = groups.map((g) => `<section class="sec reveal"><div class="sec-head"><h2 class="h2">${esc(g || 'Works')}</h2><span class="mute">${works.filter((w) => (w.group || '') === g).length}</span></div><ul class="rows">${works.filter((w) => (w.group || '') === g).map(workRow).join('')}</ul></section>`).join('');
    }
    const main = `
    <div class="wrap">
      ${crumbs([['Home', 'index.html'], ['Library', 'library.html'], [c.short || c.name]])}
      <div class="hero-pic rise">${pic(c.img, '')}</div>
      <p class="kick rise" style="--d:.05s">${ic(c.icon, 'ico-s')} ${esc(c.kick)}</p>
      <h1 class="h1 rise" style="--d:.1s">${esc(c.name)}</h1>
      <p class="lede rise" style="--d:.14s;margin-top:12px">${esc(c.line)}</p>
      <div class="btns rise" style="--d:.18s;margin-top:22px">
        ${first && first.primary ? `<a class="btn" href="${first.primary[1]}">${esc(first.primary[0])} ${ic('out', 'ico-s')}</a>` : ''}
        <a class="ghost" href="library.html?c=${c.id}">${ic('shelf', 'ico-s')}On the shelf</a>
      </div>
      ${meta([['Works', String(c.id === 'scripture' ? 66 : works.length)], ['Languages', c.langs.map((l) => A.LANGS[l]).join(', ')], ['Span', c.span], ['Editions', String(c.editions.length)]])}
      ${body}
      <section class="sec reveal" id="editions"><div class="sec-head"><h2 class="h2">Editions</h2><a class="mute" href="about.html#sources">All sources ${ic('arrow', 'ico-s')}</a></div>${A.editionsTable(c.editions)}</section>
    </div>`;
    A.mount({ cur: 'c:' + c.id, main, title: c.name, rail: railWith(siblings(c, null)) });
    // chapter pickers
    $$('.book > button').forEach((btn) => btn.addEventListener('click', () => {
      const bk = btn.parentElement, id = bk.dataset.book, b = A.book(id);
      const was = $('.chapters.open');
      const openFor = was && was.dataset.for;
      if (was) { was.classList.remove('open'); $$('.book > button[aria-expanded="true"]').forEach((x) => x.setAttribute('aria-expanded', 'false')); setTimeout(() => was.remove(), 320); }
      if (openFor === id) return;
      // after the last book in this row
      const grid = bk.parentElement, items = [...grid.children].filter((x) => x.classList.contains('book'));
      const top = bk.offsetTop; let lastInRow = bk;
      items.forEach((x) => { if (x.offsetTop === top) lastInRow = x; });
      const set = Object.values(A.TEXTS).filter((t) => t.book === id).map((t) => t.ch);
      const ch = document.createElement('div');
      ch.className = 'chapters'; ch.id = 'ch-' + id; ch.dataset.for = id;
      ch.innerHTML = `<div><div class="head"><span>${esc(b[1])} · ${b[3]} ${b[3] === 1 ? 'chapter' : 'chapters'}</span><a href="work.html?w=${id}">About this book ${ic('arrow', 'ico-s')}</a></div><div class="grid">${Array.from({ length: b[3] }, (_, i) => `<a href="read.html?t=${id}-${i + 1}" class="${set.includes(i + 1) ? 'set' : ''}" title="${set.includes(i + 1) ? 'Keyed' : 'Not yet keyed'}">${i + 1}</a>`).join('')}</div></div>`;
      lastInRow.after(ch);
      btn.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => requestAnimationFrame(() => ch.classList.add('open')));
    }));
  }

  function siblings(c, curId) {
    const list = c.id === 'scripture' ? ['genesis', 'john'].map((id) => A.WORKS[id]) : A.worksIn(c.id);
    return `<section class="rail-sec"><h2>In ${esc(c.short || c.name)} <a class="mono mute" href="collection.html?c=${c.id}">All</a></h2>
      <ul class="rows" style="margin:-6px -6px 0">${list.slice(0, 8).map((w) => `<li style="border:0"><a class="row" href="work.html?w=${w.id}" style="padding:7px 6px;${w.id === curId ? 'background:var(--sel)' : ''}"><span class="t" style="font-size:14px">${esc(w.short || w.title)}</span><span class="r">${status(w.status)}</span></a></li>`).join('')}</ul></section>`;
  }

  function toc(w) {
    const T = A.TOC[w.id];
    if (!T) return '';
    const leaf = (no, title, target, kids) => {
      const href = target && (A.TEXTS[target.split('#')[0]] ? 'read.html?t=' + target.replace('#', '#') : null);
      const k = kids ? `<div style="padding-left:52px">${kids.map(([n2, t2, tg2]) => leaf(n2, t2, tg2)).join('')}</div>` : '';
      return (href ? `<a href="read.html?t=${target}"><span class="no">${esc(no)}</span><span>${esc(title)}</span></a>` : `<span class="leaf" title="Not yet keyed"><span class="no">${esc(no)}</span><span>${esc(title)}</span></span>`) + k;
    };
    return `<div class="toc">${T.map((p, i) => {
      const hasLink = JSON.stringify(p.kids).includes('-');
      return `<details${hasLink || (i === 0 && p.kids.length) ? ' open' : ''}><summary>${ic('chev', 'ico-s chev')}<span>${esc(p.label)} <span class="mute" style="font-size:13px">· ${esc(p.sub)}</span></span><span class="n mono mute">${esc(p.n)}</span></summary>
        <div class="kids">${p.kids.length ? p.kids.map(([no, title, x]) => Array.isArray(x) ? leaf(no, title, null, x) : leaf(no, title, x)).join('') : `<span class="leaf">Being keyed. The questions will open here one at a time.</span>`}
        ${w.id === 'ccc' ? `<a href="https://www.vatican.va/archive/ENG0015/_INDEX.HTM" rel="noopener" target="_blank"><span class="no">${ic('out', 'ico-s')}</span><span>Read this part at vatican.va</span></a>` : ''}</div></details>`;
    }).join('')}</div>`;
  }

  // --- work ------------------------------------------------------------------------------
  function work() {
    const id = params.get('w') || 'st';
    const w = A.WORKS[id] || A.bookWork(id);
    if (!w) return notFound();
    const c = A.coll(w.collection);
    const ext = (h) => /^https?:/.test(h);
    const primary = w.primary
      ? `<a class="btn" href="${w.primary[1]}"${ext(w.primary[1]) ? ' target="_blank" rel="noopener"' : ''}>${esc(w.primary[0])} ${ic('out', 'ico-s')}</a>`
      : `<span class="ghost" aria-disabled="true" style="opacity:.6;cursor:default">${ic('info', 'ico-s')}Not yet keyed</span>`;
    const secondary = w.secondary ? `<a class="ghost" href="${w.secondary[1]}">${ic('list', 'ico-s')}${esc(w.secondary[0])}</a>` : '';
    let extra = '';
    if (w.book) {
      const b = A.book(w.book);
      const set = Object.values(A.TEXTS).filter((t) => t.book === w.book).map((t) => t.ch);
      extra += `<section class="sec reveal" id="contents"><div class="sec-head"><h2 class="h2">Chapters</h2><span class="mute">${set.length ? set.length + ' of ' + b[3] + ' keyed' : 'Not yet keyed'}</span></div>
        <div class="chapters open" style="display:block"><div><div class="grid">${Array.from({ length: b[3] }, (_, i) => `<a href="read.html?t=${w.book}-${i + 1}" class="${set.includes(i + 1) ? 'set' : ''}">${i + 1}</a>`).join('')}</div></div></div></section>`;
    }
    if (w.collection === 'councils') {
      const all = A.worksIn('councils'), i = all.indexOf(w);
      extra += `<div class="pager reveal" style="margin-top:40px;padding:0;max-width:none">${i > 0 ? `<a href="work.html?w=${all[i - 1].id}"><span class="k">${ic('back', 'ico-s')} Before · ${all[i - 1].date}</span><span>${esc(all[i - 1].title)}</span></a>` : '<span></span>'}${i < all.length - 1 ? `<a class="next" href="work.html?w=${all[i + 1].id}"><span class="k">After · ${all[i + 1].date} ${ic('arrow', 'ico-s')}</span><span>${esc(all[i + 1].title)}</span></a>` : ''}</div>`;
    }
    if (A.TOC[w.id]) extra += `<section class="sec reveal" id="contents"><div class="sec-head"><h2 class="h2">Contents</h2><span class="mute">${status(w.status)}</span></div>${toc(w)}</section>`;
    const main = `
    <div class="wrap">
      ${crumbs([['Library', 'library.html'], [c.short || c.name, 'collection.html?c=' + c.id], [w.short || w.title]])}
      <div class="hero-pic rise">${pic(w.img, w.alt)}</div>
      <p class="kick rise" style="--d:.05s">${ic(w.icon || c.icon, 'ico-s')} ${esc(w.kick || w.title)}</p>
      <h1 class="h1 rise" style="--d:.1s">${esc(w.headline || w.title)}</h1>
      <div class="btns rise" style="--d:.15s;margin-top:24px">${primary}${secondary}</div>
      ${w.meta ? meta(w.meta) : meta([['Collection', c.short || c.name], ['Date', w.date || '—'], ['Status', A.STATUS[w.status]], ['Languages', c.langs.map((l) => A.LANGS[l]).join(', ')]])}
      <div class="prose2 reveal">${(w.paras || [`${w.title} is listed in Atrium and waiting to be keyed. When its text is in, it will open here with the same reader as the rest of the library.`]).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      ${thumbs(w.thumbs)}
      ${extra}
      <section class="sec reveal" id="editions"><div class="sec-head"><h2 class="h2">Editions</h2>${status(w.status)}</div>${A.editionsTable(w.editions || c.editions)}</section>
      ${A.sourceLine(w.editions || c.editions)}
    </div>`;
    A.mount({ cur: w.id, main, title: w.title, rail: railWith(siblings(c, w.id)) });
  }

  // --- lexicon ------------------------------------------------------------------------------
  function lexicon() {
    const sn = (params.get('s') || '').toUpperCase();
    const L = A.LEX[sn];
    if (sn && L) {
      const he = sn[0] === 'H';
      const occ = A.occurrences(sn);
      const keys = Object.keys(A.LEX).filter((k) => k[0] === sn[0]).sort((a, b) => +a.slice(1) - +b.slice(1));
      const i = keys.indexOf(sn);
      const main = `
      <div class="wrap">
        ${crumbs([['Scripture', 'collection.html?c=scripture'], ['Strong’s Lexicon', 'lexicon.html'], [sn]])}
        <p class="kick rise">${ic('lex', 'ico-s')} Strong’s ${sn} · ${he ? 'Hebrew' : 'Greek'}</p>
        <h1 class="rise" lang="${he ? 'he' : 'grc'}" style="--d:.05s;font-family:${he ? 'var(--hebrew)' : 'var(--serif)'};font-size:clamp(44px,6vw,64px);line-height:1.1">${esc(L[0])}</h1>
        <p class="rise" style="--d:.1s;margin-top:8px;font-size:17px"><i>${esc(L[1])}</i> <span class="mute">· ${esc(L[2])}</span></p>
        ${meta([['Gloss', L[3]], ['Part of speech', L[2]], ['Language', he ? 'Hebrew' : 'Greek'], ['In Atrium', occ.length + (occ.length === 1 ? ' verse' : ' verses')]])}
        <section class="sec reveal"><div class="sec-head"><h2 class="h2">Definition</h2><span class="mute">After Strong, 1890</span></div>
          <p style="font-family:var(--serif);font-size:19px;line-height:1.6;max-width:60ch">${esc(L[4])}</p></section>
        <section class="sec reveal"><div class="sec-head"><h2 class="h2">Where it appears</h2><span class="mute">In the texts keyed so far</span></div>
          <ul class="rows">${occ.map(({ id, t, v }) => {
            const words = v.w.map((w) => w[1] === sn ? `<mark>${esc(w[0])}</mark>` : esc(w[0])).join(' ');
            return `<li><a class="row" href="read.html?t=${id}&mode=il#v${v.n}"><span class="t">${esc(t.cite)}:${v.n}</span><span class="d"><span lang="${t.orig}" style="font-size:16px;${t.orig === 'he' ? 'font-family:var(--hebrew)' : 'font-family:var(--serif)'}">${words}</span><br>${esc(v.en)}</span><span class="r">${ic('arrow', 'ico-s')}</span></a></li>`;
          }).join('') || '<li class="mute" style="padding:12px 0">Not yet in a keyed verse.</li>'}</ul></section>
        <div class="pager reveal" style="margin-top:40px;padding:0;max-width:none">
          ${i > 0 ? `<a href="lexicon.html?s=${keys[i - 1]}"><span class="k">${ic('back', 'ico-s')} ${keys[i - 1]}</span><span lang="${he ? 'he' : 'grc'}">${esc(A.LEX[keys[i - 1]][0])}</span></a>` : '<span></span>'}
          ${i < keys.length - 1 ? `<a class="next" href="lexicon.html?s=${keys[i + 1]}"><span class="k">${keys[i + 1]} ${ic('arrow', 'ico-s')}</span><span lang="${he ? 'he' : 'grc'}">${esc(A.LEX[keys[i + 1]][0])}</span></a>` : ''}
        </div>
        ${A.sourceLine(['strongs'])}
      </div>`;
      A.mount({ cur: 'lexicon', main, title: sn + ' ' + L[1] });
      return;
    }
    const entries = Object.entries(A.LEX);
    const table = (p) => entries.filter(([k]) => k[0] === p).sort((a, b) => +a[0].slice(1) - +b[0].slice(1)).map(([k, L]) => `<li data-f="${esc(A.fold(k + ' ' + L.join(' ')))}"><a class="row" href="lexicon.html?s=${k}"><span class="t"><span lang="${p === 'H' ? 'he' : 'grc'}" style="font-family:${p === 'H' ? 'var(--hebrew)' : 'var(--serif)'};font-size:18px">${esc(L[0])}</span> <i class="mute" style="font-size:14px">${esc(L[1])}</i></span><span class="d">${esc(L[3])}</span><span class="r"><span class="mono mute">${k}</span></span></a></li>`).join('');
    const main = `
    <div class="wrap">
      ${crumbs([['Scripture', 'collection.html?c=scripture'], ['Strong’s Lexicon']])}
      <div class="hero-pic rise">${pic('quill', 'An inkwell with a quill, drawn in dots')}</div>
      <p class="kick rise" style="--d:.05s">${ic('lex', 'ico-s')} Strong’s Exhaustive Concordance, 1890</p>
      <h1 class="h1 rise" style="--d:.1s">The words behind the words.</h1>
      <p class="lede rise" style="--d:.14s;margin-top:12px">Every Hebrew and Greek word keyed so far, with its number, its sound, its gloss and each place it appears. Tap a word in any chapter to come here.</p>
      <label class="field rise" style="--d:.18s;margin-top:24px;max-width:360px">${ic('search', 'ico-s')}<span class="sr">Filter the lexicon</span><input type="search" id="lx-q" placeholder="λόγος, logos, word, G3056"></label>
      <section class="sec"><div class="sec-head"><h2 class="h2">Greek</h2><span class="mute">New Testament</span></div><ul class="rows lx">${table('G')}</ul></section>
      <section class="sec"><div class="sec-head"><h2 class="h2">Hebrew</h2><span class="mute">Old Testament</span></div><ul class="rows lx">${table('H')}</ul></section>
      ${A.sourceLine(['strongs'])}
    </div>`;
    A.mount({ cur: 'lexicon', main, title: 'Strong’s Lexicon' });
    $('#lx-q').addEventListener('input', (e) => { const f = A.fold(e.target.value); $$('.lx li').forEach((li) => { li.hidden = f && !li.dataset.f.includes(f); }); });
  }

  // --- search ---------------------------------------------------------------------------------
  function search() {
    const q = (params.get('q') || '').trim();
    const idx = [];
    Object.entries(A.TEXTS).forEach(([id, t]) => {
      const w = A.WORKS[t.work];
      const units = t.verses || t.blocks || (t.sections || []).flatMap((s) => s.blocks.map((b) => Array.isArray(b) ? { n: b[0], en: b[1], canon: true } : b));
      units.forEach((u) => t.langs.forEach((l) => {
        if (!u[l]) return;
        const anchor = u.canon ? 'canon' + u.n : t.kind === 'article' ? (u.k === 'sc' ? 'sc' : u.k + (u.n || 0)) : t.kind === 'confession' ? 's' + u.n : t.kind === 'catechism' ? 'q' + u.n : t.kind === 'creed' ? 'a' + u.n : 'v' + u.n;
        const lbl = t.kind === 'article' ? t.cite + ({ obj: ', obj. ' + u.n, sc: ', s.c.', resp: ', co.', ad: ', ad ' + u.n }[u.k]) : t.kind === 'scripture' || t.kind === 'chapter' ? t.cite + ':' + u.n : t.kind === 'confession' ? t.cite + '.' + u.n : t.kind === 'catechism' ? 'Heidelberg Q. ' + u.n : t.cite + ' ' + u.n;
        idx.push({ id, t, w, lang: l, text: (u.q ? u.q + ' ' : '') + u[l].replace(/\{[^}]+\}/g, ''), href: `read.html?t=${id}${l !== 'en' ? '&mode=' + l : ''}#${anchor}`, lbl });
      }));
    });
    const main = `
    <div class="wrap">
      ${crumbs([['Home', 'index.html'], ['Search']])}
      <form role="search" class="rise" action="search.html" style="display:flex;gap:8px">
        <label class="field" style="min-height:44px;font-size:17px">${ic('search')}<span class="sr">Search the texts</span><input type="search" name="q" value="${esc(q)}" placeholder="Search the texts, or type a reference" autofocus></label>
        <button class="btn" style="min-height:44px">Search</button>
      </form>
      <div id="s-facets" class="rise" style="--d:.06s;margin-top:16px"></div>
      <div id="s-out" style="margin-top:8px"></div>
    </div>`;
    A.mount({ cur: 'search', main, title: q ? '“' + q + '”' : 'Search' });
    const out = $('#s-out');
    if (!q) {
      out.innerHTML = `<div class="empty">${pic('lantern', 'A lantern, drawn in dots')}<h2>Search the library</h2><p>Every keyed line, in every language. Accents and breathings are optional: <i>logos</i> finds λόγος only through the lexicon, but <i>λογος</i> finds it in the text.</p><div class="chips" style="justify-content:center">${['light', 'λόγος', 'Word', 'substantia', 'comfort', 'Eucharist', 'Jn 1:14', 'WCF 1.8'].map((s) => `<a class="chip" href="search.html?q=${encodeURIComponent(s)}">${esc(s)}</a>`).join('')}</div></div>`;
      A.afterRender(out); return;
    }
    const f = A.fold(q);
    const ref = A.parseRef(q);
    const hits = idx.filter((x) => A.fold(x.text).includes(f));
    const works = Object.values(A.WORKS).filter((w) => A.fold(w.title + ' ' + (w.kick || '')).includes(f));
    const lex = Object.entries(A.LEX).filter(([k, L]) => A.fold(k + ' ' + L[0] + ' ' + L[1] + ' ' + L[3]).includes(f));
    const st = { coll: 'all', lang: 'all' };
    const snip = (text) => {
      const ft = A.fold(text), i = ft.indexOf(f);
      const a = Math.max(0, i - 70), b = Math.min(text.length, i + f.length + 110);
      return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + f.length)) + '</mark>' + esc(text.slice(i + f.length, b)) + (b < text.length ? '…' : '');
    };
    const draw = () => {
      const list = hits.filter((x) => (st.coll === 'all' || x.w.collection === st.coll) && (st.lang === 'all' || x.lang === st.lang));
      const by = {};
      list.forEach((x) => { (by[x.id] = by[x.id] || []).push(x); });
      out.innerHTML = `
        ${ref ? `<a class="card reveal" href="${ref.href}" style="flex-direction:row;align-items:center;margin:14px 0 8px">${ic('arrow')}<span><span class="mute" style="font-size:12.5px">Go to</span><br><span style="font-size:17px">${esc(ref.label)}</span></span></a>` : ''}
        ${works.length || lex.length ? `<section class="sec reveal" style="margin-top:28px"><div class="sec-head"><h2 class="h2">Works and words</h2><span class="mute">${works.length + lex.length}</span></div><ul class="rows">${works.map(workRow).join('')}${lex.map(([k, L]) => `<li><a class="row" href="lexicon.html?s=${k}"><span class="t">${esc(L[0])} <i class="mute">${esc(L[1])}</i></span><span class="d">${esc(L[3])}</span><span class="r"><span class="mono mute">${k}</span></span></a></li>`).join('')}</ul></section>` : ''}
        <section class="sec" style="margin-top:28px"><div class="sec-head"><h2 class="h2">In the texts</h2><span class="mute">${list.length} ${list.length === 1 ? 'passage' : 'passages'}</span></div>
        ${Object.values(by).map((g) => `<div class="reveal" style="margin-bottom:22px"><p class="kick" style="margin:0 0 6px">${ic(g[0].w.icon || 'book', 'ico-s')} ${esc(g[0].w.title)} · ${esc(g[0].t.title)}</p><ul class="rows">${g.map((x) => `<li><a class="row" href="${x.href}"><span class="t" style="font-size:14px"><span class="mono" style="color:var(--rubric)">${esc(x.lbl)}</span> <span class="lang">${x.lang}</span></span><span class="d" lang="${x.lang}" style="font-family:${x.lang === 'he' ? 'var(--hebrew)' : 'var(--serif)'};font-size:15.5px;color:var(--ink2);line-height:1.5">${snip(x.text)}</span></a></li>`).join('')}</ul></div>`).join('') || `<div class="empty">${pic('lantern', '')}<h2>No passage holds “${esc(q)}”</h2><p>Only keyed texts are searched. Try another word, or another language: Greek and Hebrew can be typed without accents.</p></div>`}
        </section>`;
      A.afterRender(out);
    };
    const cc = {}, lc = {};
    hits.forEach((x) => { cc[x.w.collection] = (cc[x.w.collection] || 0) + 1; lc[x.lang] = (lc[x.lang] || 0) + 1; });
    $('#s-facets').innerHTML = hits.length ? `<div class="chips"><button class="chip" data-fc="all" aria-pressed="true">All<span class="n">${hits.length}</span></button>${Object.entries(cc).map(([k, n]) => `<button class="chip" data-fc="${k}" aria-pressed="false">${esc(A.coll(k).short || A.coll(k).name)}<span class="n">${n}</span></button>`).join('')}<span style="width:12px"></span>${Object.entries(lc).map(([k, n]) => `<button class="chip" data-fl="${k}" aria-pressed="false">${A.LANGS[k]}<span class="n">${n}</span></button>`).join('')}</div>` : '';
    document.addEventListener('click', (e) => {
      const c = e.target.closest('[data-fc]'), l = e.target.closest('[data-fl]');
      if (c) { st.coll = c.dataset.fc; $$('[data-fc]').forEach((b) => b.setAttribute('aria-pressed', b === c)); draw(); }
      if (l) { const on = l.getAttribute('aria-pressed') !== 'true'; st.lang = on ? l.dataset.fl : 'all'; $$('[data-fl]').forEach((b) => b.setAttribute('aria-pressed', on && b === l)); draw(); }
    });
    draw();
  }

  // --- about -------------------------------------------------------------------------------------
  function about() {
    const allEd = Object.keys(A.EDITIONS);
    const used = (id) => Object.values(A.WORKS).filter((w) => (w.editions || []).includes(id)).map((w) => w.title);
    const main = `
    <div class="wrap">
      ${crumbs([['Home', 'index.html'], ['About']])}
      <div class="hero-pic rise">${pic('lamp', 'An oil lamp burning, drawn in dots')}</div>
      <p class="kick rise" style="--d:.05s">${ic('info', 'ico-s')} About Atrium</p>
      <h1 class="h1 rise" style="--d:.1s">A courtyard to read in.</h1>
      <p class="lede rise" style="--d:.14s;margin-top:12px">An atrium was the open court before a church, where anyone could come in out of the street. Atrium is meant the same way: the Church’s great texts, open, quiet and set for reading, with nothing between you and the page.</p>
      <section class="sec reveal" id="how"><div class="sec-head"><h2 class="h2">How it works</h2></div>
        <div class="prose2" style="margin-top:0">
          <p><b style="font-weight:500;color:var(--ink)">Read in the original.</b> Scripture comes in English and in Hebrew or Greek; the creeds in Greek and Latin; Aquinas in Latin. Show one language, two side by side, or Scripture word by word in the interlinear.</p>
          <p><b style="font-weight:500;color:var(--ink)">Cite to the line.</b> Every verse, article, section and question has its own address. Select it to copy a citation, a link, or the text itself.</p>
          <p><b style="font-weight:500;color:var(--ink)">Study beside the text.</b> The right column stays quiet until you select something, then brings cross-references, the words of the verse with their Strong’s numbers, and a note kept on your device.</p>
          <p><b style="font-weight:500;color:var(--ink)">Name every source.</b> Each page says which edition it follows. Texts are public domain or openly licensed; where none exists, as with the Catechism and Vatican II, Atrium indexes the text and links to the official one.</p>
        </div></section>
      <section class="sec reveal" id="keys"><div class="sec-head"><h2 class="h2">Keys</h2><span class="mute">On a keyboard</span></div>
        <table class="tbl"><tbody>${[['⌘ K or /', 'Search, or go to a reference'], ['[', 'Hide or show the library column'], ['← →', 'Previous or next chapter'], ['J K', 'Next or previous verse'], ['C', 'Copy the citation of the selected verse'], ['Esc', 'Close whatever is open']].map(([k, d]) => `<tr><td><span class="kbd" style="font-size:12px;padding:1px 6px">${k}</span></td><td>${d}</td></tr>`).join('')}</tbody></table></section>
      <section class="sec reveal" id="cite"><div class="sec-head"><h2 class="h2">How to cite</h2><span class="mute">The forms Atrium copies</span></div>
        <table class="tbl"><tbody>${[['Scripture', 'John 1:14 (KJV)'], ['Creeds', 'Nicene Creed, art. 2'], ['Councils', 'Nicaea I, Creed, 2'], ['Summa', 'ST I, q. 2, a. 3, ad 1'], ['Confessions', 'WCF 1.4 · Heidelberg Q. 1'], ['Didache', 'Did. 9.4']].map(([k, d]) => `<tr><td class="mute">${k}</td><td class="mono" style="font-size:13px">${d}</td></tr>`).join('')}</tbody></table></section>
      <section class="sec reveal" id="sources"><div class="sec-head"><h2 class="h2">Sources &amp; licences</h2><span class="mute">${allEd.length} editions</span></div>
        <table class="tbl"><thead><tr><th>Edition</th><th>Used for</th><th>Licence</th></tr></thead><tbody>${allEd.map((id) => { const e = A.EDITIONS[id]; const u = used(id); return `<tr><td>${esc(e.name)}<div class="mute" style="font-size:12.5px">${esc(e.note)}</div></td><td style="font-size:13px">${esc(u.slice(0, 4).join(', ') + (u.length > 4 ? ' and ' + (u.length - 4) + ' more' : '') || 'Scripture')}</td><td>${esc(e.licence)}</td></tr>`; }).join('')}</tbody></table>
        <p class="note" style="margin-top:16px">This is a draft. The texts here were keyed for the layout from the editions named and must be proofread against them before Atrium opens. Strong’s definitions are shortened; cross-references follow the Treasury of Scripture Knowledge in kind, not yet in full.</p></section>
      <section class="sec reveal" id="changes"><div class="sec-head"><h2 class="h2">What’s new</h2></div>
        <ol class="timeline">${A.UPDATES.map(([tag, date, text]) => `<li><span class="dot"></span><div class="row" style="justify-content:flex-start;gap:12px"><span class="tag">${esc(tag)}</span><span class="mute">${esc(date)}</span></div><p>${esc(text)}</p></li>`).join('')}</ol></section>
      <section class="sec reveal" id="corrections"><div class="sec-head"><h2 class="h2">Corrections</h2></div>
        <p style="max-width:60ch;color:var(--ink2)">Found a misprint, or a verse that does not match its edition? Select it, copy its link, and send it with the correction. Every correction is checked against the printed edition before it goes in.</p></section>
      <section class="sec reveal" id="colophon"><div class="sec-head"><h2 class="h2">Colophon</h2></div>
        <div class="prose2" style="margin-top:0">
          <p>Set in Inter for the interface, Gentium Book Plus (SIL) for reading, Greek included, Noto Serif Hebrew for the pointed Hebrew, and JetBrains Mono for numbers and references.</p>
          <p>The pictures are drawn in code from shaded shapes, then dithered to one bit with Atkinson’s method by <span class="mono">tools/render.py</span>, so every one shares the same grain. They arrive in their own dots, coarse to fine.</p>
          <p>The layout follows sanrok.studio: a library column, the page, a quiet column. The tone follows mektxt.com; the reading, esv.org and catechismus.wiki.</p>
          <p>No accounts, no tracking. Your place, your marks and your notes stay in this browser.</p>
        </div></section>
    </div>`;
    A.mount({ cur: location.hash === '#sources' ? 'sources' : 'about', main, title: 'About' });
  }

  function notFound() {
    const main = `<div class="wrap"><div class="empty" style="padding-top:12vh">${pic('plinth', 'A broken column on its base, drawn in dots')}<h2>Nothing stands here</h2><p>This page is not in the library. It may have moved, or it may not be keyed yet.</p><div class="btns" style="justify-content:center"><a class="btn" href="index.html">Go home</a><button class="ghost" data-act="palette">${ic('search', 'ico-s')}Search</button></div></div></div>`;
    A.mount({ cur: null, main, title: 'Not found' });
  }

  A.pages = { home, library, collection, work, lexicon, search, about, notFound };
  A.pic = pic; A.status = status; A.crumbs = crumbs;
})();
