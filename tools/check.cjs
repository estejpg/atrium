// Run from the project root with Node. No npm dependencies required.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const context = vm.createContext({ scripture: {}, matchMedia: () => ({ matches: false }) })
const run = (file) => vm.runInContext(readFileSync(file, 'utf8'), context, { filename: file })
for (const file of [
  'data/index',
  'data/Greek',
  'data/Hebrew',
  'js/icons',
  'js/library',
  'js/app',
  'js/study',
])
  run(file + '.js')
const { scripture, parseRoute, lookupReference } = context
const { works, links, codeRoute } = vm.runInContext('({works,links,codeRoute})', context)
assert.equal(scripture.index.length, 66)
assert.equal(Object.values(works).filter((w) => w.group === 'councils').length, 13)
for (const [path, work] of Object.entries(works)) {
  assert(work.source && work.sections.length, path)
  work.sections.forEach(([title, text], i) => {
    assert(title && text, path)
    assert.equal(parseRoute(path + '/' + (i + 1)).title, work.title)
  })
}
assert.equal(lookupReference('Jn 1:1').path, 'john/1/1')
assert.equal(lookupReference('1 John 1:10').path, '1-john/1/10')
assert.equal(lookupReference('Ps 23').path, 'psalms/23')
for (const route of ['john/0', 'john/22', 'john/1/52', 'summa/1/2', 'constructor', 'no-such-book'])
  assert.equal(parseRoute(route).id, 'missing')
for (const ref of links.flat()) assert(parseRoute(codeRoute(ref)).verse, ref)

let chapters = 0,
  verses = 0,
  words = 0,
  parallels = 0
const index = new Map(scripture.index.map(([id, , counts]) => [id, counts]))
for (const [i, [code, , counts]] of scripture.index.entries()) {
  run('data/' + code + '.js')
  const book = scripture[code]
  const lexicon = i < 39 ? scripture.Hebrew : scripture.Greek
  const keys = new Set(Object.keys(lexicon).map((k) => k.slice(0, 5)))
  assert.equal(book.length, counts.length, code)
  book.forEach((chapter, c) => {
    chapters++
    assert.equal(chapter.length, counts[c], code)
    for (const [english, tokens, refs] of chapter) {
      verses++
      assert(english.trim() && tokens.length, code)
      for (const [text, gloss, key] of tokens) {
        words++
        assert(text && gloss && key && keys.has(key.slice(0, 5)), code + ' ' + key)
      }
      for (const ref of refs) {
        parallels++
        const [target, n, v] = ref.split('/')
        assert(v >= 1 && v <= index.get(target)[n - 1], ref)
      }
    }
  })
}
assert.equal(chapters, 1189)
assert.equal(verses, 31102)
console.log({ chapters, verses, words, parallels, works: Object.keys(works).length })
