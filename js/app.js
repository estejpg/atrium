const $ = (s) => document.querySelector(s)
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
const button = (action, label, svg, attrs = '') =>
  `<button class="icon" data-action="${action}" aria-label="${label}" title="${label}" ${attrs}>${icon(svg)}</button>`
const row = (path, title, note = '', glyph = '') =>
  `<a class="row" href="#${path}">${glyph ? icon(glyph) : ''}<span>${esc(title)}${note ? `<small>${esc(note)}</small>` : ''}</span>${icon('arrow-right', 16)}</a>`
const storage = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem('atrium-' + key)) ?? fallback
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('atrium-' + key, JSON.stringify(value))
    } catch {
      toast('Changes will only last for this visit.')
    }
  },
}
let dark = storage.get('dark', matchMedia('(prefers-color-scheme:dark)').matches)
let saves, recent
const storedSize = storage.get('size', 21)
let fontSize = Number.isInteger(storedSize) && storedSize >= 17 && storedSize <= 33 ? storedSize : 21
let page,
  revision = 0
const expanded = new Set()
const titles = {
  library: 'Library',
  bookmarks: 'Bookmarks',
  about: 'About Atrium',
  sources: 'Sources & licenses',
  ...testaments,
}
const all = { ...books, ...works }
const byGroup = (group) => Object.entries(works).filter(([, w]) => w.group === group)
const bookId = (code) => Object.keys(books).find((id) => books[id].code === code)
const codeRoute = (ref) => ref.replace(/^[^/]+/, bookId)
const brand = '<a href="#library" class="brand"><img class="etch" src="assets/arch.webp" alt="">Atrium</a>'
const sourcesLink = `<a class="sources-link" href="#sources">Sources &amp; licenses ${icon('arrow-up-right', 16)}</a>`
const libraryLink = `<a href="#library">Library</a>`
const own = (obj, key) => Object.hasOwn(obj, key)
function parseRoute(path) {
  const [id, c, v, ...extra] = path.split('/')
  const item = own(all, id) ? all[id] : null
  const chapter = Number(c) || 0,
    verse = Number(v) || 0
  const valid = own(titles, id) || own(groups, id) || item
  if (
    !valid ||
    extra.length ||
    (c !== undefined &&
      (!item || String(chapter) !== c || chapter < 1 || chapter > (item.counts || item.sections).length)) ||
    (v !== undefined &&
      (!item.counts || String(verse) !== v || verse < 1 || verse > item.counts[chapter - 1]))
  )
    return { id: 'missing', title: 'Page not found' }
  const title = item?.title || titles[id] || groups[id][0]
  const label = !chapter
    ? title
    : item.counts
      ? `${item.name} ${chapter}${verse ? ':' + verse : ''}`
      : `${title} · ${item.sections[chapter - 1][0]}`
  const group = item?.group || (own(testaments, id) ? 'scripture' : own(groups, id) ? id : '')
  return { id, item, chapter, verse, title, label, path, group }
}
function storedPaths(key) {
  const value = storage.get(key, [])
  return Array.isArray(value)
    ? value.filter((path) => typeof path === 'string' && parseRoute(path).item)
    : []
}
saves = storedPaths('bookmarks')
recent = storedPaths('recent')
function nav() {
  const active = (id) => (page.id === id ? 'aria-current="page"' : '')
  const book = page.item?.counts ? page.id : 'john'
  const collections = Object.entries(groups)
    .map(([key, [name, glyph]]) => {
      const children =
        key === 'scripture'
          ? [...Object.entries(testaments), [book, books[book].title]]
          : byGroup(key).map(([id, w]) => [id, w.title])
      return `<details data-group="${key}" ${expanded.has(key) ? 'open' : ''}>
    <summary>${icon(glyph)}${name}${icon('chevron-right', 15)}</summary>
    <div class="tree">${children.map(([id, label]) => `<a href="#${id}" ${active(id)}>${label}</a>`).join('')}</div>
   </details>`
    })
    .join('')
  $('#sidebar').innerHTML =
    `<div class="side-head">${brand}${button('collapse', 'Hide sidebar', 'panel-left-close')}${button('close', 'Close menu', 'x')}</div>
 <button class="find" data-action="search">${icon('search', 18)}Search library<kbd>⌘ K</kbd></button>
 <nav><a href="#library" ${active('library')}>${icon('library')}Library</a>
 <a href="#bookmarks" ${active('bookmarks')}>${icon('bookmark')}Bookmarks</a>
 <div class="caption">Collections</div>${collections}</nav>
 <div class="side-foot"><a href="#about">${icon('info', 18)}About Atrium</a>${button('theme', dark ? 'Use light theme' : 'Use dark theme', dark ? 'sun' : 'moon')}</div>`
  $('#mobile').innerHTML =
    button('menu', 'Open menu', 'menu') + brand + button('search', 'Search library', 'search')
}
function toolbar() {
  const { item, id, group, chapter, title, path } = page
  let crumbs =
    group && group !== id
      ? `<a href="#${group}">${groups[group][0]}</a>`
      : id !== 'library'
        ? libraryLink
        : ''
  if (item?.testament) crumbs += `<a href="#${item.testament}">${testaments[item.testament]}</a>`
  if (chapter) crumbs = `<a href="#${id}">${title}</a>`
  const saved = saves.includes(path)
  return `<div class="top">${button('collapse', 'Show sidebar', 'panel-left-open')}<nav aria-label="Breadcrumb">${crumbs}<span>${chapter ? (item.counts ? 'Chapter ' + chapter : 'Section ' + chapter) : title}</span></nav>
 ${item ? button('save', saved ? 'Remove bookmark' : 'Add bookmark', 'bookmark', `aria-pressed="${saved}"`) + button('share', 'Share or copy link', 'share') : ''}</div>`
}
function contents() {
  const { item, id, chapter } = page
  if (item.counts)
    return `<div class="grid">${item.counts.map((_, i) => `<a aria-label="Chapter ${i + 1}" href="#${id}/${i + 1}" ${chapter === i + 1 ? 'aria-current="page"' : ''}>${i + 1}</a>`).join('')}</div>`
  return item.sections.map(([label], i) => row(id + '/' + (i + 1), label)).join('')
}
function tools() {
  const { id, chapter, verse } = page
  return `<section><h2>Study tools</h2>
 <button class="row" data-action="interlinear">${icon('languages')}Interlinear${icon('arrow-right', 16)}</button>
 <button class="row" data-action="lexicon">${icon('book-open')}Strong’s Lexicon${icon('arrow-right', 16)}</button>
 <button class="row" data-ref="${id}/${chapter || 1}/${verse || 1}">${icon('arrow-left-right')}Cross-references${icon('arrow-right', 16)}</button></section>`
}
function editions(item) {
  return item.counts
    ? `<section><h2>Editions</h2><small>English</small>King James Version <small>${item.language}</small>${item.language === 'Greek' ? 'Textus Receptus' : 'STEPBible TAHOT'}</section>`
    : `<section><h2>Source</h2>${item.source}<small>${item.url ? 'Official edition linked below' : 'Public domain'}</small></section>`
}
function citation(item) {
  return `<footer>${item.counts ? `King James Version (1769), CrossWire Bible Society · ${item.language === 'Greek' ? 'Textus Receptus, STEPBible TAGNT' : 'Hebrew, STEPBible TAHOT'} · Tyndale House, Cambridge (CC BY 4.0)` : item.url ? `Atrium reading guide · ${item.source} · <a href="${item.url}" target="_blank" rel="noopener">Official text ↗</a>` : `${item.kind} · Adapted from ${item.source} · Public domain`}<br>${sourcesLink}</footer>`
}
function rail() {
  const { item } = page
  if (!item)
    return `<section><h2>Recently read</h2>${recent.length ? recent.map((path) => row(path, parseRoute(path).label)).join('') : '<p>Open a chapter or section to find it here again.</p>'}</section><section><h2>Explore</h2>${row('john', 'Gospel of John') + row('nicene', 'Nicene Creed') + row('summa', 'Summa Theologiae')}</section>${sourcesLink}`
  return `<section><h2>${item.counts ? 'Chapters' : 'Contents'}</h2>${contents()}</section>${item.counts ? tools() : ''}${editions(item)}${sourcesLink}`
}
function actions() {
  const { id, item } = page
  return `<div class="actions"><a class="primary" href="#${id}/1">${item.url ? 'Read guide' : 'Start reading'}${icon('arrow-right', 17)}</a><button data-action="contents">${icon('list', 18)}Contents</button></div>`
}
function overview() {
  const { item, id, title } = page
  if (!item.counts)
    return `<div class="work-heading">${icon(groups[item.group][1], 38)}<h1>${title}</h1><p class="deck">${item.period} · ${item.kind}</p></div>${actions()}<p class="prose">${item.summary}</p>${item.url ? official(item) : ''}${citation(item)}`
  const intro = introductions[id]
  const meta = intro
    ? [
        [id === 'psalms' ? 'Authors' : 'Traditional author', intro[0]],
        [id === 'john' ? 'Written' : 'Collection', intro[1]],
      ]
    : [
        ['Testament', testaments[item.testament].split(' ')[0]],
        ['Chapters', item.counts.length],
      ]
  meta.push(['Languages', 'English, ' + item.language])
  const opening = scripture[item.code][0][0][0]
  return `<img class="hero etch" src="assets/bible.webp" alt="An open Bible beside an olive branch" width="1860" height="846">
 <h1>${title}</h1><p class="deck">${id === 'john' ? 'In the beginning was the Word.' : esc(opening)}</p>${actions()}
 <div class="meta">${meta.map(([k, v]) => `<div><small>${k}</small>${v}</div>`).join('')}</div>
 <div class="prose">${
   intro
     ? intro
         .slice(2)
         .map((p) => `<p>${p.replace('John 20:30–31', '<a href="#john/20/30">John 20:30–31</a>')}</p>`)
         .join('')
     : `<h2>${item.name} 1</h2><p>${esc(
         scripture[item.code][0]
           .slice(0, 3)
           .map((v) => v[0])
           .join(' '),
       )}</p>`
 }</div>
 <div class="inline-tools">${tools()}</div>${citation(item)}`
}
const official = (item) =>
  `<a href="${item.url}" target="_blank" rel="noopener" class="row">Open official text at the Vatican ${icon('arrow-up-right')}</a>`
function catalog() {
  const { id, title } = page
  let body = ''
  if (id === 'library') {
    body = Object.entries(groups)
      .map(([key, [label, glyph]]) =>
        row(
          key,
          label,
          key === 'scripture'
            ? 'Old and New Testaments'
            : byGroup(key)
                .map(([, w]) => w.title)
                .slice(0, 2)
                .join(' · '),
          glyph,
        ),
      )
      .join('')
  } else if (id === 'bookmarks') {
    body =
      saves
        .map(
          (path) =>
            `<div class="saved">${row(path, parseRoute(path).label)}${button('remove', 'Remove bookmark', 'trash-2', `data-path="${path}"`)}</div>`,
        )
        .join('') ||
      `<p>Use the bookmark beside a title to save a work, chapter or verse on this device.</p>${row('library', 'Browse the library')}`
  } else if (id === 'scripture') {
    body =
      row('ot', 'Old Testament', '39 books · English and Hebrew') +
      row('nt', 'New Testament', '27 books · English and Greek')
  } else if (own(testaments, id)) {
    body = Object.entries(books)
      .filter(([, b]) => b.testament === id)
      .map(([path, b]) =>
        row(path, b.title, b.counts.length + ' chapter' + (b.counts.length > 1 ? 's' : '')),
      )
      .join('')
  } else if (own(groups, id)) {
    body = byGroup(id)
      .map(
        ([path, w], i) =>
          (id === 'councils' && [0, 7].includes(i)
            ? `<h2>${i ? 'Later councils' : 'The seven ecumenical councils'}</h2>`
            : '') + row(path, w.title, w.period + ' · ' + w.kind),
      )
      .join('')
  } else if (id === 'about') {
    body = `<p>Atrium is a reading library of Scripture and Christian texts, from the Didache to the modern Catechism.</p><h2>Finding a passage</h2><p>Search by title or enter a reference such as John 1:1, Gen 2 or Ps 23. Press Ctrl or ⌘ and K to search from anywhere.</p><h2>Reading and study</h2><p>Select a verse number for links, bookmarks and cross-references. Choose Interlinear to see each word with its gloss. Select a Greek or Hebrew word to look it up in the lexicon.</p><p>Bookmarks, recent readings and preferences stay in this browser.</p>${row('sources', 'Sources & licenses')}<a class="row" href="https://github.com/estejpg/atrium">Atrium on GitHub ${icon('arrow-up-right')}</a>`
  } else if (id === 'sources') {
    body = `<h2>Scripture</h2><p>English text from the <a href="https://wiki.crosswire.org/CrossWire_KJV">CrossWire Bible Society</a>, King James Version (1769), general public license for distribution for any purpose. The KJV is public domain in the US. Crown rights apply in the UK.</p>
 <p>Hebrew word tagging from TAHOT, Greek Textus Receptus and morphological tagging from TAGNT, and TBESH and TBESG lexicon data from <a href="https://www.stepbible.org/">STEPBible.org</a> by Tyndale House, Cambridge. Licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
 <p>Atrium uses compact selections of the <a href="https://github.com/STEPBible/STEPBible-Data">STEP data</a> via @metaxia/scriptures. Words follow English verse numbers. Glosses and definitions have been reformatted. Strong’s numbers identify entries in the Hebrew and Greek lexicons, based on Brown–Driver–Briggs and Abbott-Smith.</p>
 <p>Selected links are listed under Cross-references. Shared wording suggests other passages that use some of the same uncommon English words.</p><h2>Christian texts</h2><p>Public-domain selections are adapted for this reader with editorial headings, punctuation and spelling. The Catechism and Vatican II guides are original summaries with links to the official editions.</p>${bySource()}<h2>Design</h2><p>Source Serif 4 and Noto Serif Hebrew (SIL Open Font License). Lucide icons (ISC and MIT). Illustrations created for Atrium with OpenAI.</p>`
  } else
    body =
      '<p>This address does not match a work or passage in Atrium.</p>' +
      row('library', 'Browse the library')
  return `<div class="catalog"><h1>${title}</h1>${body}</div>`
}
const bySource = () =>
  Object.entries(works)
    .map(([id, w]) => row(id, w.title, w.source))
    .join('')
const loading = new Map()
function loadData(code) {
  if (scripture[code]) return Promise.resolve(scripture[code])
  if (!loading.has(code))
    loading.set(
      code,
      new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'data/' + code + '.js'
        script.onload = () => resolve(scripture[code])
        script.onerror = () => {
          loading.delete(code)
          reject(new Error('Unable to load ' + code))
        }
        document.head.append(script)
      }),
    )
  return loading.get(code)
}
async function render() {
  const run = ++revision
  closePanels()
  page = parseRoute(location.hash.slice(1) || 'john')
  const { id, group, item, chapter, verse, label, path } = page
  if (!chapter) mode = 'English'
  if (group) expanded.add(group)
  if (chapter) {
    recent = [path, ...recent.filter((x) => x !== path)].slice(0, 5)
    storage.set('recent', recent)
  }
  document.title = (label || page.title) + ' — Atrium'
  document.body.classList.toggle('dark', dark)
  nav()
  $('#rail').innerHTML = rail()
  $('#rail').scrollTop = 0
  const main = $('#main')
  main.innerHTML = toolbar() + '<div class="content"></div>'
  window.scrollTo(0, 0)
  if (run > 1) main.focus({ preventScroll: true })
  if (item?.counts && !scripture[item.code]) {
    const timer = setTimeout(() => {
      if (run === revision) $('.content').textContent = 'Opening ' + item.title + '…'
    }, 250)
    try {
      await loadData(item.code)
    } catch {
      if (run === revision)
        $('.content').innerHTML =
          '<p>This book could not load.</p><button data-action="retry">Try again</button>'
      return
    } finally {
      clearTimeout(timer)
    }
  }
  if (run !== revision) return
  $('.content').innerHTML = chapter ? reader() : item ? overview() : catalog()
  if (verse) $('#verse-' + verse).scrollIntoView({ block: 'center' })
  const active = $('#rail [aria-current]')
  if (active) $('#rail').scrollTop = Math.max(0, active.offsetTop - $('#rail').clientHeight / 2)
}
