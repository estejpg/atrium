let mode = 'English'
const numbers = (key) => (key ? key[0] + parseInt(key.slice(1), 10) : '')
function readingText() {
  const { item, id, chapter, verse } = page
  if (!item.counts)
    return item.sections[chapter - 1][1]
      .split('\n')
      .map((text) => `<p ${item.source.includes('Latin') ? 'lang="la"' : ''}>${esc(text)}</p>`)
      .join('')
  const hebrew = item.language === 'Hebrew'
  const interlinear = mode === 'Interlinear'
  return scripture[item.code][chapter - 1]
    .map(([en, words], i) => {
      const ref = id + '/' + chapter + '/' + (i + 1)
      const translated = mode === 'English' || mode === 'Parallel' ? `<span>${esc(en)}</span>` : ''
      const original =
        mode === 'English'
          ? ''
          : `<span class="original ${interlinear ? 'gloss' : ''}" lang="${hebrew ? 'he' : 'grc'}" dir="${hebrew ? 'rtl' : 'ltr'}">${words.map(([text, gloss, key]) => (key ? `<button data-strong="${esc(key)}" title="${esc(numbers(key) + ' · ' + gloss)}">${esc(text)}${interlinear ? `<small lang="en" dir="ltr">${esc(gloss)}<br>${numbers(key)}</small>` : ''}</button>` : esc(text))).join(' ')}</span>`
      return `<div class="verse ${verse === i + 1 ? 'target' : ''}" id="verse-${i + 1}"><button class="verse-num" data-ref="${ref}" aria-label="Study verse ${i + 1}">${i + 1}</button>${translated}${original}</div>`
    })
    .join('')
}
function reader() {
  const { item, chapter, id } = page
  const count = (item.counts || item.sections).length
  const heading = item.counts ? item.name + ' ' + chapter : item.sections[chapter - 1][0]
  return `<div class="reader-head">
 <div class="view"><button data-action="contents">${icon('list')} Contents</button>
 <div>${button('smaller', 'Decrease text size', 'minus')}Aa${button('larger', 'Increase text size', 'plus')}</div></div>
 <h1>${heading}</h1>
 ${item.counts ? `<div class="view modes">${['English', 'Original', 'Parallel', 'Interlinear'].map((m) => `<button data-mode="${m}" aria-pressed="${mode === m}">${m === 'Original' ? item.language : m}</button>`).join('')}</div>` : `<small>${item.kind} · ${item.period}</small>`}
 </div>
 <article class="${item.counts ? mode : ''}" style="font-size:${fontSize}px">${readingText()}</article>
 ${item.url ? official(item) : ''}
 <nav class="pager" aria-label="Read another section">
 <a href="#${chapter > 1 ? id + '/' + (chapter - 1) : id}">${icon('arrow-left', 16)} ${chapter > 1 ? 'Previous' : 'Overview'}</a>
 ${chapter < count ? `<a href="#${id}/${chapter + 1}">Next ${item.counts ? 'chapter' : 'section'} ${icon('arrow-right', 16)}</a>` : `<a href="#${item.testament || item.group}">${testaments[item.testament] || groups[item.group][0]} ${icon('arrow-right', 16)}</a>`}</nav>
 ${item.counts ? `<div class="inline-tools">${tools()}</div>` : ''}${citation(item)}`
}
function updateReader() {
  const current = [...document.querySelectorAll('.verse')].find(
    (el) => el.getBoundingClientRect().bottom > 0,
  )
  const offset = current?.getBoundingClientRect().top
  $('.content').innerHTML = reader()
  if (current && window.scrollY > 120)
    window.scrollBy(0, $('#' + current.id).getBoundingClientRect().top - offset)
  $('.modes [aria-pressed=true]').focus({ preventScroll: true })
}
function setSize(delta) {
  fontSize = Math.min(33, Math.max(17, fontSize + delta))
  storage.set('size', fontSize)
  $('article').style.fontSize = fontSize + 'px'
  toast('Text size · ' + fontSize + ' px')
}
function lookupReference(text) {
  const normalized = text.toLowerCase().trim().replace(/\s+/g, '').replaceAll('.', '')
  const parts = normalized.match(/^([1-3]?[a-z]+)(\d+)(?::(\d+))?$/)
  if (!parts) return
  const [, name, c, v] = parts
  const aliases = {
    jn: 'john',
    jhn: 'john',
    psalm: 'psalms',
    mt: 'matthew',
    mk: 'mark',
    lk: 'luke',
    gn: 'genesis',
    ex: 'exodus',
    psa: 'psalms',
  }
  const book = Object.keys(books).find(
    (id) => [id.replaceAll('-', ''), books[id].code.toLowerCase()].includes(name) || aliases[name] === id,
  )
  if (!book) return
  const path = [book, c, v].filter(Boolean).join('/')
  const result = parseRoute(path)
  return result.item ? result : null
}
function searchLibrary() {
  show(
    'Search library',
    `<input type="search" id="query" aria-label="Search titles and references" placeholder="Title or passage, e.g. John 1:1"><div id="results"></div>`,
  )
  const input = $('#query')
  const results = $('#results')
  const entries = [
    ...Object.entries(groups).map(([id, [label]]) => [id, label, 'Collection']),
    ...Object.entries(testaments),
    ...Object.entries(all).map(([id, w]) => [id, w.title, groups[w.group][0]]),
    ...Object.entries(works).flatMap(([id, w]) =>
      w.sections.map(([label, text], i) => [id + '/' + (i + 1), label, w.title, text]),
    ),
  ]
  function search() {
    const q = input.value.toLowerCase().trim()
    const passage = lookupReference(q)
    let list = entries.filter(
      ([, label, , text]) => label.toLowerCase().includes(q) || text?.toLowerCase().includes(q),
    )
    if (!q)
      list = [
        ...recent.map((path) => [path, parseRoute(path).label, 'Recently read']),
        ['john/1', 'John 1'],
        ['genesis/1', 'Genesis 1'],
        ['nicene', 'Nicene Creed'],
        ['didache', 'Didache'],
      ]
    if (passage) list = [[passage.path, passage.label, 'Go to passage']]
    const strong = q.match(/^([gh])(\d{1,4})$/i)
    results.innerHTML =
      (strong
        ? `<button class="row" data-strong="${strong[1].toUpperCase() + strong[2].padStart(4, '0')}">Look up ${q.toUpperCase()} in Strong’s Lexicon ${icon('arrow-right')}</button>`
        : '') +
        list
          .slice(0, 30)
          .map(([id, title, note]) => row(id, title, note))
          .join('') || '<p>No matches. Try a title or reference such as Psalm 23.</p>'
  }
  input.oninput = search
  input.onkeydown = (e) => {
    if (e.key === 'Enter') results.firstElementChild?.click()
  }
  search()
}
async function lexicon(key) {
  const lang = key ? (key[0] === 'H' ? 'Hebrew' : 'Greek') : page.item.language
  show('Strong’s Lexicon', '<p>Opening dictionary…</p>')
  const target = modal.lastElementChild
  let dict
  try {
    dict = await loadData(lang)
  } catch {
    target.textContent = 'The dictionary could not load. Close and try again.'
    return
  }
  if (!target.isConnected) return
  const fallback = key?.slice(0, 5)
  const entry = dict[key] || dict[fallback]
  const intro = entry
    ? `<div class="definition"><small>${lang} · ${numbers(key)}</small><h3>${esc(entry[0])} <em>${esc(entry[1])}</em></h3><p>${esc(entry[2])}</p><p>${esc(entry[3])}</p></div>`
    : key
      ? `<p>No exact entry for ${esc(numbers(key))}. Try a related form below.</p>`
      : ''
  show(
    'Strong’s Lexicon',
    `${intro}<label>${lang} dictionary<input id="lex-search" type="search" placeholder="${lang === 'Greek' ? 'G3056, λόγος, word' : 'H7225, beginning'}"></label><div id="lex-results"></div><footer>STEPBible · ${lang === 'Greek' ? 'TBESG' : 'TBESH'} · CC BY 4.0 ${sourcesLink}</footer>`,
  )
  if (key) modal.querySelector('button').focus({ preventScroll: true })
  const input = $('#lex-search')
  const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const results = $('#lex-results')
  const keys = Object.keys(dict)
  function search() {
    const term = normalize(input.value.trim())
    if (!term && entry) {
      results.innerHTML = ''
      return
    }
    const code = term.match(/^[hg]?(\d+)$/)
    const query = code ? lang[0] + code[1].padStart(4, '0') : ''
    const choices = term
      ? keys.filter((k) =>
          query
            ? k.startsWith(query)
            : dict[k].slice(0, 3).some((text) => normalize(text || '').includes(term)),
        )
      : key
        ? keys.filter((k) => k.startsWith(fallback))
        : lang === 'Greek'
          ? ['G3056', 'G2316', 'G0746']
          : ['H7225G', 'H0430G', 'H1254A']
    results.innerHTML =
      choices
        .slice(0, 20)
        .map(
          (k) =>
            `<button class="row" data-strong="${esc(k)}"><span>${esc(dict[k][0])} · ${numbers(k)}<small>${esc(dict[k][2])}</small></span>${icon('arrow-right', 15)}</button>`,
        )
        .join('') || '<p>No matching entries.</p>'
  }
  input.oninput = search
  input.onkeydown = (e) => {
    if (e.key === 'Enter') results.firstElementChild?.click()
  }
  search()
}
// Related readings, in addition to the generated verbal parallels.
const links = [
  ['John/1/1', 'Gen/1/1', '1John/1/1', 'Rev/19/13', 'Col/1/17'],
  ['John/1/2', 'John/17/5'],
  ['John/1/3', 'Col/1/16', 'Heb/1/2'],
  ['John/1/4', 'John/8/12', 'John/11/25'],
  ['John/1/5', '1John/2/8'],
  ['John/1/14', 'Phil/2/7', 'Gal/4/4'],
  ['John/1/29', 'Isa/53/7', '1Pet/1/19'],
  ['John/3/16', 'Rom/5/8', '1John/4/9'],
  ['Gen/1/2', 'Ps/104/30'],
  ['Gen/1/3', '2Cor/4/6'],
  ['Ps/23/1', 'John/10/11', 'Ezek/34/15'],
  ['Isa/7/14', 'Matt/1/23'],
  ['Matt/5/5', 'Ps/37/11'],
  ['John/20/31', '1John/5/13'],
  ['John/14/6', 'Acts/4/12'],
  ['Rom/1/17', 'Hab/2/4', 'Gal/3/11'],
]
function references(path) {
  const { label, item, chapter, verse } = parseRoute(path)
  const verseData = scripture[item.code][chapter - 1][verse - 1]
  const ref = item.code + '/' + chapter + '/' + verse
  const related = links
    .filter((group) => group.includes(ref))
    .flat()
    .filter((x) => x !== ref)
  const parallels = verseData[2].filter((x) => !related.includes(x))
  const options = item.counts[chapter - 1]
  const selector = `<label>Verse <select id="verse-choice">${Array.from({ length: options }, (_, i) => `<option ${verse === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>`
  const section = (label, refs) =>
    refs.length
      ? `<section><h2>${label}</h2>${refs.map((r) => row(codeRoute(r), parseRoute(codeRoute(r)).label)).join('')}</section>`
      : ''
  show(
    label,
    `<p>${esc(verseData[0])}</p><div class="view verse-actions">${selector}<div><button class="icon" data-save="${path}" aria-pressed="${saves.includes(path)}" aria-label="Bookmark verse">${icon('bookmark')}</button><button class="icon" data-share-path="${path}" aria-label="Share verse">${icon('share')}</button></div></div>
 ${row(path, 'Read in context')}${section('Cross-references', related)}
 ${section('Shared wording', parallels)}
 ${!related.length && !parallels.length ? '<p>No related passages listed for this verse.</p>' : ''}
 <footer>King James Version (1769) · CrossWire Bible Society ${sourcesLink}</footer>`,
  )
  $('#verse-choice').onchange = (e) => {
    references(page.id + '/' + chapter + '/' + e.target.value)
    $('#verse-choice').focus({ preventScroll: true })
  }
  // Only fetch the other books when a reader asks to preview a passage.
  for (const link of modal.querySelectorAll('section a')) {
    const target = parseRoute(link.hash.slice(1))
    const preview = document.createElement('small')
    link.querySelector('span').append(preview)
    async function loadPreview() {
      if (preview.textContent) return
      try {
        const book = await loadData(target.item.code)
        preview.textContent = book[target.chapter - 1][target.verse - 1][0]
      } catch {
        preview.textContent = 'Preview unavailable'
      }
    }
    link.onfocus = link.onpointerenter = loadPreview
  }
}
