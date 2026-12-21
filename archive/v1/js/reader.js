/* The reader: one page for every kind of text. Scripture by verse (with the
   original, side by side, or word over word), creeds by article, the Summa by
   objection and reply, confessions by section with their proofs. */
(function () {
  const A = window.A;
  const { $, $$, esc, ic, store, params } = A;
  const html = document.documentElement;
  const SHORT = { kjv: 'KJV', tr: 'TR', wlc: 'WLC', schaff2: 'Schaff', schaff3: 'Schaff', npnf14: 'NPNF', dominicans: 'Dominican Fathers', leonine: 'Leonine', anf7: 'ANF', lightfoot: 'Lightfoot', wcf1648: '1648' };
  const LANGNAME = { en: 'English', grc: 'Greek', he: 'Hebrew', la: 'Latin' };

  function reader() {
    const tid = params.get('t') || 'john-1';
    const T = A.TEXTS[tid];
    if (!T) return unkeyed(tid);
    const W = A.WORKS[T.work];
    const C = A.coll(W.collection);
    const multi = T.langs.length > 1;
    const orig = T.orig || T.langs.find((l) => l !== 'en');

    // modes ------------------------------------------------------------------
    const modes = !multi ? [] : T.kind === 'scripture'
      ? [['en', 'English'], ['orig', LANGNAME[orig]], ['par', 'Both'], ['il', 'Interlinear']]
      : T.langs.map((l) => [l === 'en' ? 'en' : l, LANGNAME[l]]).concat([['par', T.langs.length > 2 ? 'All' : 'Both']]);
    const modeKey = 'mode.' + T.kind + '.' + T.langs.join('');
    let mode = params.get('mode') || store.get(modeKey, 'en');
    if (mode === orig && T.kind === 'scripture') mode = 'orig';
    if (!modes.some((m) => m[0] === mode)) mode = 'en';
    const prefs = Object.assign({ vn: true, lines: false, proofs: false }, store.get('prefs', {}));

    // units: everything that can be selected, cited and linked ------------------
    const units = [];
    const unitOf = {};
    const addUnit = (u) => { units.push(u); unitOf[u.id] = u; return u; };
    if (T.verses) T.verses.forEach((v) => addUnit({ id: 'v' + v.n, n: v.n, src: v, cite: T.kind === 'chapter' ? `${T.cite.replace(/\s*\d+$/, '')} ${T.ch}.${v.n}` : `${T.cite}:${v.n}`, refs: v.x || [], words: v.w || [] }));
    if (T.kind === 'creed') T.blocks.forEach((b) => addUnit({ id: 'a' + b.n, n: b.n, src: b, cite: `${T.cite}, art. ${b.n}`, refs: b.x || [] }));
    if (T.kind === 'confession') T.blocks.forEach((b) => addUnit({ id: 's' + b.n, n: b.n, src: b, cite: `${T.cite}.${b.n}`, refs: Object.values(b.p || {}).flat() }));
    if (T.kind === 'catechism') T.blocks.forEach((b) => addUnit({ id: 'q' + b.n, n: b.n, src: b, cite: `Heidelberg Q. ${b.n}`, refs: b.x || [] }));
    if (T.kind === 'article') T.blocks.forEach((b) => {
      const id = b.k === 'sc' ? 'sc' : b.k + (b.n || 0);
      const tail = { obj: ', obj. ' + b.n, sc: ', s.c.', resp: ', co.', ad: ', ad ' + b.n }[b.k];
      const refs = [...(b.en.match(/\{([^}]+)\}/g) || [])].map((m) => m.slice(1, -1));
      addUnit({ id, n: b.n, src: b, cite: T.cite + tail, refs });
    });
    if (T.kind === 'council') T.sections.forEach((s) => s.blocks.forEach((b) => {
      if (Array.isArray(b)) addUnit({ id: 'canon' + b[0], n: b[0], src: { en: b[1] }, cite: `${T.cite}, can. ${b[0]}`, refs: [], summary: true });
      else addUnit({ id: 'v' + b.n, n: b.n, src: b, cite: `${T.cite}, Creed${b.lbl ? ', anathema' : ', ' + b.n}`, refs: [] });
    }));

    // word lookup for clickable originals
    const forms = {};
    (T.verses || []).forEach((v) => (v.w || []).forEach(([o, s]) => { forms[o.replace(/[.,;·:’׃]/g, '')] = s; }));
    const clickable = (text, lang) => text.split(/(\s+)/).map((tok) => {
      const bare = tok.replace(/[.,;·:’׃()“”]/g, '');
      const sn = forms[bare];
      return sn ? tok.replace(bare, `<span class="gw" data-s="${sn}" data-pop role="button" tabindex="0">${esc(bare)}</span>`) : esc(tok);
    }).join('');
    const withRefs = (s) => esc(s).replace(/\{([^}]+)\}/g, (m, r) => (r.length === 1 ? m : A.refLink(r)));

    // bodies ---------------------------------------------------------------------
    function bodyScripture() {
      const V = T.verses;
      const ln = (l) => (l === 'orig' ? orig : l);
      if (mode === 'il') {
        return V.map((v) => `<div class="il-verse" id="v${v.n}" data-u="v${v.n}">
          <span class="vn" style="cursor:pointer" data-sel="v${v.n}">${T.cite}:${v.n}</span>
          ${v.w ? `<div class="il" ${orig === 'he' ? 'dir="rtl"' : ''}>${v.w.map(([o, sn, gl, tr]) => `<button type="button" class="w" data-s="${sn}" data-pop data-f="${esc(o)}"><span class="o" lang="${orig}">${esc(o)}</span><span class="tr">${esc(tr || A.translit(o))}</span><span class="sn">${sn}</span><span class="gl">${esc(gl)}</span></button>`).join('')}</div>`
            : `<p lang="${orig}" ${orig === 'he' ? 'dir="rtl"' : ''} style="margin:0">${esc(v[orig])}</p><p class="unkeyed" style="margin:8px 0 0">The word-by-word for this verse is not yet keyed.</p>`}
          <p class="il-en">${esc(v.en)}</p></div>`).join('');
      }
      if (mode === 'par') {
        return `<div class="prow-head" style="--cols:2"><span>English · ${SHORT[T.ed.en]}</span><span ${orig === 'he' ? 'style="text-align:right"' : ''}>${LANGNAME[orig]} · ${SHORT[T.ed[orig]]}</span></div>` +
          V.map((v) => `${T.heads && T.heads[v.n] ? `<h3 class="head">${esc(T.heads[v.n])}</h3>` : ''}<div class="prow v" id="v${v.n}" data-u="v${v.n}" style="--cols:2"><div><span class="vn">${v.n}</span>${esc(v.en)}</div><div lang="${orig}" ${orig === 'he' ? 'dir="rtl"' : ''}><span class="vn">${v.n}</span>${clickable(v[orig], orig)}</div></div>`).join('');
      }
      const l = ln(mode);
      const heads = T.heads || { 1: '' };
      const starts = Object.keys(heads).map(Number).sort((a, b) => a - b);
      return starts.map((s, i) => {
        const end = starts[i + 1] || 1e9;
        const vs = V.filter((v) => v.n >= s && v.n < end);
        const inner = vs.map((v) => `<span class="v" id="v${v.n}" data-u="v${v.n}"><span class="vn">${v.n}</span>${l === 'en' ? esc(v.en) : clickable(v[l], l)}</span>`).join(' ');
        return `${heads[s] ? `<h3 class="head">${esc(heads[s])}</h3>` : ''}<p class="para" ${l !== 'en' ? `lang="${l}"` : ''} ${l === 'he' ? 'dir="rtl"' : ''}>${i === 0 && T.ch ? `<span class="chapnum" aria-hidden="true">${T.ch}</span>` : ''}${inner}</p>`;
      }).join('') + (T.keyed ? `<p class="unkeyed">Keyed so far: ${esc(T.keyed)}. The rest of the chapter is on the way.</p>` : '');
    }
    function cols(b, ls, label) {
      const cell = (l) => `<div ${l !== 'en' ? `lang="${l}"` : ''}>${l === 'en' ? withRefs(b.en) : esc(b[l])}</div>`;
      if (mode === 'par') return `<div class="blk par-blk" style="--cols:${ls.length}">${label}${ls.map(cell).join('')}</div>`;
      return `${label}<div ${mode !== 'en' ? `lang="${mode}"` : ''}>${mode === 'en' ? withRefs(b.en) : esc(b[mode] || b.en)}</div>`;
    }
    function bodyCreed() {
      return (mode === 'par' ? `<div class="prow-head" style="--cols:${T.langs.length}">${T.langs.map((l) => `<span>${LANGNAME[l]}</span>`).join('')}</div>` : '') +
        T.blocks.map((b) => `<div class="blk${mode === 'par' ? '' : ''}" id="a${b.n}" data-u="a${b.n}">
          <a class="anchor" href="#a${b.n}" aria-label="Link to article ${b.n}">§</a>
          ${mode === 'par' ? cols(b, T.langs, `<span class="lbl">Article ${b.n}</span>`) : `<span class="lbl">Article ${b.n}</span>${cols(b, T.langs, '')}`}
          ${b.x && b.x.length ? `<div class="refs">${b.x.map(A.refLink).join('')}</div>` : ''}
          ${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}</div>`).join('');
    }
    function bodyArticle() {
      const lbl = (b) => b.k === 'obj' ? `Objection ${b.n}` : b.k === 'sc' ? 'On the contrary' : b.k === 'ad' ? `Reply to Objection ${b.n}` : b.n === 0 ? 'I answer that' : b.way;
      let out = '', inResp = false;
      T.blocks.forEach((b) => {
        const id = b.k === 'sc' ? 'sc' : b.k + (b.n || 0);
        if (b.k === 'resp' && !inResp) { inResp = true; out += `<h3 class="head">The answer</h3>`; }
        if (b.k === 'ad' && inResp) { inResp = false; out += `<h3 class="head">Replies</h3>`; }
        if (b.k === 'obj' && b.n === 1) out += `<h3 class="head">Objections</h3>`;
        const label = `<span class="lbl">${esc(lbl(b))}</span>`;
        out += `<div class="blk ${b.k}" id="${id}" data-u="${id}"><a class="anchor" href="#${id}" aria-label="Link">§</a>${mode === 'par' ? cols(b, T.langs, label) : label + cols(b, T.langs, '')}</div>`;
      });
      return (mode === 'par' ? `<div class="prow-head" style="--cols:2"><span>English · Dominican Fathers</span><span>Latin · Leonine</span></div>` : '') + out;
    }
    function bodyConfession() {
      return T.blocks.map((b) => {
        let text = esc(b.en).replace(/\{([a-z])\}/g, (m, l) => `<sup class="pl" data-pl="${l}" data-u-of="s${b.n}" role="button" tabindex="0" aria-label="Proof ${l}">${l}</sup>`);
        if (b.books) text = text.replace('[the sixty-six books]', `<button type="button" class="ref" data-books="s${b.n}" style="background:none;border:0;border-bottom:1px dotted var(--mute);padding:0;font:inherit;color:inherit">the sixty-six books, listed by name</button>`);
        const books = b.books ? `<div class="proofs" data-booklist="s${b.n}" style="display:none;columns:3 140px;font-size:12.5px;line-height:1.7">${['ot', 'nt'].map((k) => `<b style="display:block;break-after:avoid">${k === 'ot' ? 'Of the Old Testament' : 'Of the New Testament'}</b>${A.BOOKS[k].map((x) => esc(x[1])).join('<br>')}`).join('<br><br>')}</div>` : '';
        const proofs = b.p ? `<div class="proofs">${Object.entries(b.p).map(([l, refs]) => `<div id="p-${b.n}-${l}"><b>${l}</b>${refs.map(A.refLink).join(' · ')}</div>`).join('')}</div>` : '';
        return `<div class="blk" id="s${b.n}" data-u="s${b.n}"><a class="anchor" href="#s${b.n}" aria-label="Link to section ${b.n}">§</a><span class="lbl">${T.chn}. ${b.n}</span><div>${text}</div>${books}${proofs}</div>`;
      }).join('');
    }
    function bodyCatechism() {
      return T.blocks.map((b) => `<div class="blk q" id="q${b.n}" data-u="q${b.n}"><a class="anchor" href="#q${b.n}" aria-label="Link">§</a><span class="lbl">Question ${b.n}</span><span class="qq">${esc(b.q)}</span><div>${esc(b.en)}</div>${b.x && b.x.length ? `<div class="refs">${b.x.map(A.refLink).join('')}</div>` : ''}</div>`).join('');
    }
    function bodyCouncil() {
      return T.sections.map((s) => `<section id="${s.id}"><h3 class="head">${esc(s.head)}</h3>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}${s.blocks.map((b) => Array.isArray(b)
        ? `<div class="blk" id="canon${b[0]}" data-u="canon${b[0]}" style="font-family:var(--ui);font-size:15px;line-height:1.5;display:grid;grid-template-columns:56px 1fr;gap:10px;padding:6px 0;border-bottom:1px dashed var(--line);margin:0"><span class="mono" style="color:var(--rubric);padding-top:2px">Can. ${b[0]}</span><span>${esc(b[1])}</span></div>`
        : `<div class="blk" id="v${b.n}" data-u="v${b.n}"><a class="anchor" href="#v${b.n}" aria-label="Link">§</a>${b.lbl ? `<span class="lbl">${esc(b.lbl)}</span>` : `<span class="art-n">${b.n}</span>`}${esc(b.en)}</div>`).join('')}</section>`).join('');
    }
    function bodyChapter() {
      if (mode === 'par') return `<div class="prow-head" style="--cols:2"><span>English · ANF</span><span>Greek · Lightfoot</span></div>` + T.verses.map((v) => `<div class="prow v" id="v${v.n}" data-u="v${v.n}" style="--cols:2"><div><span class="vn">${v.n}</span>${esc(v.en)}</div><div lang="grc"><span class="vn">${v.n}</span>${esc(v.grc)}</div></div>`).join('');
      return `<p class="para" ${mode !== 'en' ? `lang="${mode}"` : ''}><span class="chapnum" aria-hidden="true">${T.ch}</span>${T.verses.map((v) => `<span class="v" id="v${v.n}" data-u="v${v.n}"><span class="vn">${v.n}</span>${esc(v[mode] || v.en)}</span>`).join(' ')}</p>` + (T.keyed ? `<p class="unkeyed">Keyed so far: ${esc(T.keyed)}.</p>` : '');
    }
    const body = () => ({ scripture: bodyScripture, creed: bodyCreed, article: bodyArticle, confession: bodyConfession, catechism: bodyCatechism, council: bodyCouncil, chapter: bodyChapter }[T.kind])();

    // pager ------------------------------------------------------------------------
    let prev = null, next = null;
    if (T.kind === 'scripture') {
      const b = A.book(T.book);
      if (T.ch > 1) prev = [`${T.book}-${T.ch - 1}`, `${b[1]} ${T.ch - 1}`];
      if (T.ch < b[3]) next = [`${T.book}-${T.ch + 1}`, `${b[1]} ${T.ch + 1}`];
    } else {
      if (T.prev) prev = [T.prev, A.TEXTS[T.prev].title];
      if (T.next) next = [T.next, A.TEXTS[T.next].title];
    }
    const pagerHtml = `<nav class="pager" aria-label="Chapters">
      ${prev ? `<a href="read.html?t=${prev[0]}" rel="prev"><span class="k">${ic('back', 'ico-s')} Previous${A.TEXTS[prev[0]] ? '' : ' · not yet keyed'}</span><span>${esc(prev[1])}</span></a>` : `<a href="work.html?w=${W.id}"><span class="k">${ic('back', 'ico-s')} Back to</span><span>${esc(W.title)}</span></a>`}
      ${next ? `<a class="next" href="read.html?t=${next[0]}" rel="next"><span class="k">Next${A.TEXTS[next[0]] ? '' : ' · not yet keyed'} ${ic('arrow', 'ico-s')}</span><span>${esc(next[1])}</span></a>` : `<a class="next" href="work.html?w=${W.id}#contents"><span class="k">Contents ${ic('arrow', 'ico-s')}</span><span>${esc(W.title)}</span></a>`}
    </nav>`;

    // the page ------------------------------------------------------------------------
    const seg = modes.length ? `<div class="seg" role="group" aria-label="Language">${modes.map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${k === mode}">${l}</button>`).join('')}</div>` : '';
    const proofSw = T.kind === 'confession' ? `<span class="hide-sm" style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--mute)">Proofs <button type="button" class="switch" role="switch" aria-checked="${prefs.proofs}" data-proofs aria-label="Show Scripture proofs"></button></span>` : '';
    const main = `
      <div class="progress" aria-hidden="true"><i></i></div>
      <div class="rbar">
        <div class="where"><a class="iconbtn" href="work.html?w=${W.id}" aria-label="Back to ${esc(W.title)}" title="${esc(W.title)}">${ic('back')}</a><span class="t">${esc(W.title)} · ${esc(T.title)}</span></div>
        <div class="acts">${seg}${proofSw}
          <button type="button" class="iconbtn" data-aa data-pop aria-label="Reading settings" title="Reading settings">${ic('aa')}</button>
          <button type="button" class="iconbtn study-btn" data-act="study" aria-label="Study column" title="Study">${ic('study')}</button>
        </div>
      </div>
      <header class="rhead">
        ${A.crumbs([[C.short || C.name, 'collection.html?c=' + C.id], [W.short || W.title, 'work.html?w=' + W.id], [T.title]])}
        <h1 class="h1 rise" style="--d:.04s">${esc(T.title)}</h1>
        <p class="sub rise" style="--d:.08s">${esc(T.sub || W.title)}${T.la_title ? ` · <i lang="la">${esc(T.la_title)}</i>` : ''}</p>
      </header>
      <article class="reader rise${mode === 'par' || mode === 'il' ? ' wide' : ''}${prefs.vn ? '' : ' hide-vn'}${prefs.lines && T.kind === 'scripture' ? ' lines' : ''}${prefs.proofs ? ' show-proofs' : ''}" style="--d:.12s" id="reader" aria-label="${esc(T.title)}">${body()}</article>
      ${pagerHtml}
      <footer class="rfoot">${A.sourceLine(T.langs.map((l) => T.ed[l]).filter((v, i, a) => a.indexOf(v) === i), ' · Keyed for this draft; to be proofread against the edition.')}</footer>
      <div class="vtools" role="toolbar" aria-label="Verse">
        <button type="button" data-vt="copy">${ic('copy', 'ico-s')}Copy</button>
        <button type="button" data-vt="cite">${ic('quote', 'ico-s')}Cite</button>
        <button type="button" data-vt="link">${ic('link', 'ico-s')}Link</button>
        <button type="button" data-vt="mark">${ic('mark', 'ico-s')}<span>Mark</span></button>
      </div>`;
    A.mount({ cur: W.id, main, title: T.title + ' · ' + W.title, rail: `<div class="study" id="study"></div>` });
    const style = document.createElement('style');
    style.textContent = '@media (min-width:1181px){.study-btn{display:none}}';
    document.head.appendChild(style);

    const R = $('#reader');
    let sel = null;
    const marks = () => store.get('marks', []);
    const markKey = (u) => tid + '#' + u.id;
    const paintMarks = () => { const m = marks().map((x) => x.key); $$('[data-u]', R).forEach((el) => el.classList.toggle('marked', m.includes(tid + '#' + el.dataset.u) && el.classList.contains('v'))); };
    const textOf = (u) => {
      const l = mode === 'orig' ? orig : (mode === 'par' || mode === 'il' ? 'en' : mode);
      return ((u.src.q ? u.src.q + ' ' : '') + (u.src[l] || u.src.en)).replace(/\{[^}]+\}/g, '').replace(/\s+/g, ' ').trim();
    };
    const citeOf = (u) => u.cite + (T.kind === 'scripture' ? ` (${mode === 'orig' ? SHORT[T.ed[orig]] : 'KJV'})` : '');
    const urlOf = (u) => location.origin + location.pathname + '?t=' + tid + '#' + u.id;

    // study column -----------------------------------------------------------------
    function study() {
      const u = sel && unitOf[sel];
      const outline = T.kind === 'article'
        ? units.map((x) => `<a class="xref" href="#${x.id}" data-sel="${x.id}"><span class="r">${esc(x.src.way || ({ obj: 'Objection ' + x.n, sc: 'On the contrary', resp: 'I answer that', ad: 'Reply ' + x.n }[x.src.k]))}</span></a>`).join('')
        : T.heads ? Object.entries(T.heads).map(([n, h]) => `<a class="xref" href="#v${n}" data-sel="v${n}"><span class="r">${esc(h)}</span><span class="s">from verse ${n}</span></a>`).join('')
        : units.slice(0, 12).map((x) => `<a class="xref" href="#${x.id}" data-sel="${x.id}"><span class="r">${esc(x.cite)}</span><span class="s">${esc(textOf(x).slice(0, 90))}</span></a>`).join('');
      const xr = u ? u.refs : [];
      const words = u && u.words ? u.words.filter((w, i, a) => a.findIndex((z) => z[1] === w[1]) === i) : [];
      const note = u ? (store.get('notes', {})[tid + '#' + u.id] || '') : '';
      $('#study').innerHTML = `
        <section class="rail-sec">
          <h2>${u ? `<span>Study <span class="mono">${esc(u.cite)}</span></span>` : 'Study'}<span style="display:flex;gap:2px">${u ? `<button type="button" class="iconbtn" data-clear aria-label="Clear selection" title="Clear (Esc)">${ic('close', 'ico-s')}</button>` : ''}<button type="button" class="iconbtn study-close" data-act="study" aria-label="Close study column">${ic('side', 'ico-s')}</button></span></h2>
          ${u ? `<p style="font-family:var(--serif);font-size:15px;line-height:1.5;color:var(--ink2)">${esc(textOf(u).slice(0, 240))}${textOf(u).length > 240 ? '…' : ''}</p>` : `<p class="empty-s">Select a ${T.kind === 'scripture' || T.kind === 'chapter' ? 'verse' : T.kind === 'article' ? 'block' : T.kind === 'catechism' ? 'question' : T.kind === 'creed' ? 'article' : 'section'} to see its cross-references${T.kind === 'scripture' ? ', its words' : ''} and your note. In the original, tap any word.</p>`}
        </section>
        ${u ? `
        <section class="rail-sec"><h2>Cross-references <span class="mono mute">${xr.length || ''}</span></h2>
          ${xr.length ? xr.map((r) => { const p = A.parseRef(r), t = A.refText(r); return `<a class="xref" href="${esc(p ? p.href : '#')}" data-ref="${esc(r)}"><span class="r">${esc(r)}</span>${t ? `<span class="s">${esc(t)}</span>` : ''}</a>`; }).join('') : '<p class="empty-s">None listed for this one.</p>'}
        </section>
        ${words.length ? `<section class="rail-sec"><h2>Words <span class="mono mute">${words.length}</span></h2><div class="words">${words.map(([o, sn, gl]) => { const L = A.LEX[sn]; return `<a href="lexicon.html?s=${sn}"><span class="o" lang="${orig}">${esc(L ? L[0] : o)}</span><span class="g">${esc(L ? L[3] : gl)}</span><span class="mono mute">${sn}</span></a>`; }).join('')}</div></section>` : ''}
        <section class="rail-sec"><h2>Your note <span class="mono mute" id="note-st"></span></h2><textarea class="mynote" id="note" placeholder="Kept on this device only">${esc(note)}</textarea></section>`
        : `<section class="rail-sec"><h2>${T.kind === 'article' ? 'The article' : T.heads ? 'In this chapter' : 'Contents'}</h2>${outline}</section>`}
        <div style="flex:1"></div>
        ${A.railFoot()}`;
      const ta = $('#note');
      if (ta) {
        let t = 0;
        ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { const n = store.get('notes', {}); n[tid + '#' + u.id] = ta.value; if (!ta.value) delete n[tid + '#' + u.id]; store.set('notes', n); $('#note-st').textContent = 'saved'; setTimeout(() => { const s = $('#note-st'); if (s) s.textContent = ''; }, 1200); }, 400); });
      }
    }

    // selection ------------------------------------------------------------------------
    const vt = $('.vtools');
    function placeTools() {
      if (!sel) { vt.classList.remove('show'); return; }
      const el = R.querySelector(`[data-u="${sel}"]`);
      if (!el) return;
      const rects = el.getClientRects(), r = rects[0] || el.getBoundingClientRect();
      const bar = $('.rbar').getBoundingClientRect().bottom;
      if (r.top < bar + 40 || r.top > innerHeight - 20) { vt.classList.remove('show'); return; }
      const w = vt.offsetWidth;
      vt.style.left = Math.min(Math.max(12, r.left), innerWidth - w - 12) + 'px';
      vt.style.top = (r.top - 44) + 'px';
      vt.classList.add('show');
    }
    function select(id, opts = {}) {
      $$('.sel', R).forEach((x) => x.classList.remove('sel'));
      sel = unitOf[id] ? id : null;
      if (sel) {
        const el = R.querySelector(`[data-u="${sel}"]`);
        if (el) {
          el.classList.add('sel');
          if (opts.scroll) el.scrollIntoView({ block: 'center', behavior: A.reduce ? 'auto' : 'smooth' });
          if (opts.flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
        }
        history.replaceState(null, '', '#' + sel);
        const u = unitOf[sel];
        store.set('last', { href: 'read.html?t=' + tid + '#' + sel, label: u.cite, title: W.title, snip: textOf(u).slice(0, 120) });
        const isMarked = marks().some((m) => m.key === markKey(u));
        $('[data-vt="mark"] span', vt).textContent = isMarked ? 'Unmark' : 'Mark';
      } else history.replaceState(null, '', location.pathname + location.search);
      study();
      setTimeout(placeTools, opts.scroll ? 450 : 0);
    }
    R.addEventListener('click', (e) => {
      const w = e.target.closest('[data-s]');
      if (w) { e.stopPropagation(); A.lexPop(w, w.dataset.s, w.dataset.f || w.textContent); return; }
      const pl = e.target.closest('[data-pl]');
      if (pl) {
        if (!R.classList.contains('show-proofs')) toggleProofs(true);
        const n = pl.dataset.uOf.slice(1), row = $(`#p-${n}-${pl.dataset.pl}`);
        if (row) { row.style.transition = 'background .2s'; row.style.background = 'var(--hl)'; setTimeout(() => { row.style.background = ''; }, 1200); }
        return;
      }
      const bk = e.target.closest('[data-books]');
      if (bk) { const d = $(`[data-booklist="${bk.dataset.books}"]`); d.style.display = d.style.display === 'none' ? 'block' : 'none'; return; }
      if (e.target.closest('a, button, .ref')) return;
      const s = e.target.closest('[data-sel]');
      const u = s ? s.dataset.sel : (e.target.closest('[data-u]') || {}).dataset?.u;
      if (!u) return;
      if (window.getSelection && String(getSelection()).length > 2) return; // reading, not choosing
      select(u === sel ? null : u);
    });
    $('#study').addEventListener('click', (e) => {
      const s = e.target.closest('[data-sel]');
      if (s) { e.preventDefault(); select(s.dataset.sel, { scroll: true, flash: true }); html.classList.remove('rail-open'); A.scrim(); }
      if (e.target.closest('[data-clear]')) select(null);
    });
    vt.addEventListener('click', (e) => {
      const b = e.target.closest('[data-vt]'); if (!b || !sel) return;
      const u = unitOf[sel];
      if (b.dataset.vt === 'copy') A.copy(`“${textOf(u)}” (${citeOf(u)})`, 'Copied with citation');
      if (b.dataset.vt === 'cite') A.copy(citeOf(u), 'Citation copied');
      if (b.dataset.vt === 'link') A.copy(urlOf(u), 'Link copied');
      if (b.dataset.vt === 'mark') {
        let m = marks(); const k = markKey(u);
        if (m.some((x) => x.key === k)) { m = m.filter((x) => x.key !== k); A.toast('Mark removed'); }
        else { m.unshift({ key: k, href: 'read.html?t=' + tid + '#' + u.id, label: u.cite, snip: textOf(u).slice(0, 120) }); A.toast('Marked. You will find it on the home page.'); }
        store.set('marks', m.slice(0, 50)); paintMarks(); select(sel);
      }
    });

    // modes, proofs, settings ------------------------------------------------------------
    function rerender() {
      R.classList.toggle('wide', mode === 'par' || mode === 'il');
      R.style.opacity = '0';
      setTimeout(() => {
        R.innerHTML = body(); paintMarks();
        if (sel) { const el = R.querySelector(`[data-u="${sel}"]`); if (el) el.classList.add('sel'); }
        R.style.transition = 'opacity .3s ease'; R.style.opacity = '1';
        study(); placeTools();
      }, 140);
    }
    $$('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode; store.set(modeKey, mode);
      $$('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', x === b)); b.parentElement._place();
      const u = new URL(location.href); u.searchParams.set('mode', mode); history.replaceState(null, '', u);
      rerender();
    }));
    function toggleProofs(on) {
      prefs.proofs = on; store.set('prefs', Object.assign(store.get('prefs', {}), { proofs: on }));
      R.classList.toggle('show-proofs', on);
      const sw = $('[data-proofs]'); if (sw) sw.setAttribute('aria-checked', on);
    }
    const ps = $('[data-proofs]'); if (ps) ps.addEventListener('click', () => toggleProofs(!R.classList.contains('show-proofs')));

    const aa = $('[data-aa]');
    aa.addEventListener('click', (e) => {
      e.stopPropagation();
      if ($('.pop.show') && A.pop.anchor === aa) { A.pop.hide(); return; }
      const p = Object.assign({ size: 'm', font: 'serif', width: 'narrow', vn: true, lines: false }, store.get('prefs', {}));
      const theme = store.get('theme', 'auto');
      const segRow = (label, key, opts, cur) => `<div class="rowp"><span>${label}</span><div class="seg" data-pk="${key}">${opts.map(([v, l]) => `<button type="button" data-pv="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div></div>`;
      A.pop.show(aa, `<div class="prefs">
        ${segRow('Size', 'size', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']], p.size)}
        ${segRow('Type', 'font', [['serif', 'Serif'], ['sans', 'Sans']], p.font)}
        ${segRow('Width', 'width', [['narrow', 'Narrow'], ['wide', 'Wide']], p.width)}
        ${segRow('Theme', 'theme', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']], theme)}
        <div class="rowp"><span>Verse numbers</span><button type="button" class="switch" role="switch" data-pb="vn" aria-checked="${p.vn !== false}"></button></div>
        ${T.kind === 'scripture' ? `<div class="rowp"><span>A verse to a line</span><button type="button" class="switch" role="switch" data-pb="lines" aria-checked="${!!p.lines}"></button></div>` : ''}
      </div>`, { cls: 'sticky' });
      $$('.pop .seg').forEach(A.segThumb);
    });
    document.addEventListener('click', (e) => {
      const pv = e.target.closest('.pop [data-pv]'), pb = e.target.closest('.pop [data-pb]');
      if (pv) {
        const key = pv.parentElement.dataset.pk, v = pv.dataset.pv;
        $$('[data-pv]', pv.parentElement).forEach((x) => x.setAttribute('aria-pressed', x === pv)); pv.parentElement._place();
        if (key === 'theme') { A.setTheme(v); return; }
        const p = store.get('prefs', {}); p[key] = v; store.set('prefs', p);
        if (key === 'size') html.style.setProperty('--fs', { s: '17px', m: '19px', l: '21px', xl: '24px' }[v]);
        if (key === 'font') html.classList.toggle('read-sans', v === 'sans');
        if (key === 'width') html.style.setProperty('--measure', v === 'wide' ? '760px' : '660px');
        setTimeout(placeTools, 360);
      }
      if (pb) {
        const on = pb.getAttribute('aria-checked') !== 'true'; pb.setAttribute('aria-checked', on);
        const p = store.get('prefs', {}); p[pb.dataset.pb] = on; store.set('prefs', p);
        if (pb.dataset.pb === 'vn') R.classList.toggle('hide-vn', !on);
        if (pb.dataset.pb === 'lines') R.classList.toggle('lines', on);
        setTimeout(placeTools, 50);
      }
    });

    // scroll: progress, sticky bar, tools follow --------------------------------------------
    const bar = $('.rbar'), prog = $('.progress i');
    let raf = 0;
    addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const h = document.documentElement.scrollHeight - innerHeight;
        prog.style.setProperty('--p', h > 0 ? Math.min(1, scrollY / h) : 0);
        bar.classList.toggle('stuck', scrollY > 90);
        placeTools();
        A.pop.hide();
      });
    }, { passive: true });
    addEventListener('resize', placeTools);

    // keys ---------------------------------------------------------------------------------
    document.addEventListener('keydown', (e) => {
      if (/input|textarea/i.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || A.palette.isOpen) return;
      if (e.key === 'ArrowLeft' && prev) location.href = 'read.html?t=' + prev[0];
      else if (e.key === 'ArrowRight' && next) location.href = 'read.html?t=' + next[0];
      else if (e.key === 'j' || e.key === 'k') {
        const i = sel ? units.findIndex((u) => u.id === sel) : -1;
        const n = Math.min(units.length - 1, Math.max(0, i + (e.key === 'j' ? 1 : -1)));
        select(units[n].id, { scroll: true });
      } else if (e.key === 'c' && sel) A.copy(citeOf(unitOf[sel]), 'Citation copied');
      else if (e.key === 'Escape' && sel) select(null);
    });

    // start ------------------------------------------------------------------------------------
    paintMarks();
    study();
    const first = location.hash.slice(1);
    const okHash = first && (unitOf[first] || $('#' + CSS.escape(first)));
    if (okHash && unitOf[first]) setTimeout(() => select(first, { scroll: true, flash: true }), 350);
    else if (okHash) setTimeout(() => $('#' + CSS.escape(first)).scrollIntoView({ block: 'start' }), 200);
    if (!first) store.set('last', { href: 'read.html?t=' + tid, label: T.title, title: W.title, snip: textOf(units[0]).slice(0, 120) });
  }

  // A chapter or text not keyed yet: say so plainly, and offer what is ready.
  function unkeyed(tid) {
    const m = tid.match(/^(.+?)-(\d+)(?:-.+)?$/);
    const base = m ? m[1] : tid;
    const W = A.WORKS[base] || A.bookWork(base) || A.WORKS[{ st: 'st', wcf: 'wcf', heidelberg: 'heidelberg', didache: 'didache' }[base]];
    if (!W) return A.pages.notFound();
    const C = A.coll(W.collection);
    const b = W.book ? A.book(W.book) : null;
    const label = b ? `${b[1]} ${m[2]}` : W.title + (m ? ' ' + m[2] : '');
    const ready = Object.entries(A.TEXTS).filter(([, t]) => t.work === W.id || (b && t.book === b[0]));
    const main = `<div class="wrap">
      ${A.crumbs([[C.short || C.name, 'collection.html?c=' + C.id], [W.title, 'work.html?w=' + W.id], [label]])}
      <div class="empty">${A.pic('plinth', 'A broken column on its base, drawn in dots')}
        <h2>${esc(label)} is not keyed yet</h2>
        <p>${ready.length ? `It is listed and on the way. ${esc(W.title)} has ${ready.length === 1 ? 'one part' : ready.length + ' parts'} ready to read now.` : `${esc(W.title)} is listed in the library and waiting for its text.`}</p>
        <div class="btns" style="justify-content:center">${ready.slice(0, 2).map(([id, t]) => `<a class="btn" href="read.html?t=${id}">Read ${esc(t.title)} ${ic('out', 'ico-s')}</a>`).join('')}<a class="ghost" href="work.html?w=${W.id}">About ${esc(W.short || W.title)}</a></div>
      </div>
      ${b ? `<nav class="pager" style="padding:0;max-width:none" aria-label="Chapters">${+m[2] > 1 ? `<a href="read.html?t=${b[0]}-${+m[2] - 1}"><span class="k">${ic('back', 'ico-s')} Previous</span><span>${esc(b[1])} ${+m[2] - 1}</span></a>` : '<span></span>'}${+m[2] < b[3] ? `<a class="next" href="read.html?t=${b[0]}-${+m[2] + 1}"><span class="k">Next ${ic('arrow', 'ico-s')}</span><span>${esc(b[1])} ${+m[2] + 1}</span></a>` : ''}</nav>` : ''}
    </div>`;
    A.mount({ cur: W.id, main, title: label });
  }

  A.pages = A.pages || {};
  A.pages.read = reader;
})();
