const modal = $('#modal'),
  drawer = $('#drawer')
function closePanels() {
  modal.close()
  if (drawer.open) {
    drawer.close()
    $('#mobile').after($('#sidebar'))
  }
}
let toastTimer
function toast(message) {
  clearTimeout(toastTimer)
  $('#toast').textContent = message
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 2400)
}
function show(title, body) {
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${button('close', 'Close', 'x')}</div>${body}`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  if (!modal.querySelector('.definition')) modal.querySelector('input')?.focus({ preventScroll: true })
}
function toggleSave(path) {
  saves = saves.includes(path) ? saves.filter((s) => s !== path) : [path, ...saves]
  storage.set('bookmarks', saves)
  if (page.id === 'bookmarks') render()
  else {
    const focused = document.activeElement?.dataset.action === 'save'
    $('.top').outerHTML = toolbar()
    if (focused) $('[data-action=save]').focus({ preventScroll: true })
  }
  toast(saves.includes(path) ? 'Bookmark added' : 'Bookmark removed')
}
const actionsMap = {
  menu() {
    drawer.append($('#sidebar'))
    drawer.showModal()
  },
  collapse() {
    const hidden = document.body.classList.toggle('collapsed')
    $(hidden ? '.top [data-action=collapse]' : '#sidebar [data-action=collapse]').focus({
      preventScroll: true,
    })
  },
  close: closePanels,
  retry: render,
  theme() {
    dark = !dark
    document.body.classList.toggle('dark', dark)
    storage.set('dark', dark)
    nav()
    $('#sidebar [data-action=theme]').focus()
  },
  save: () => toggleSave(page.path),
  remove: (btn) => toggleSave(btn.dataset.path),
  contents: () => show(page.title, contents()),
  search: () => {
    closePanels()
    searchLibrary()
  },
  interlinear() {
    mode = 'Interlinear'
    if (page.chapter) updateReader()
    else location.hash = page.id + '/1'
  },
  lexicon: () => lexicon(),
  share: () => share(page.path),
  copy: async () => {
    const input = $('#copy')
    input.select()
    try {
      await navigator.clipboard.writeText(input.value)
      closePanels()
      toast('Link copied')
    } catch {
      if (document.execCommand('copy')) {
        closePanels()
        toast('Link copied')
      } else toast('Select and copy this link')
    }
  },
  smaller: () => setSize(-2),
  larger: () => setSize(2),
}
function share(path) {
  show(
    'Share ' + parseRoute(path).label,
    `<label>Link to this reading<input id="copy" readonly value="${esc(location.href.split('#')[0])}#${path}"></label><button class="primary" data-action="copy">${icon('copy')}Copy link</button>`,
  )
}
document.addEventListener(
  'toggle',
  (e) => {
    const key = e.target.dataset.group
    if (key && e.target.isConnected) e.target.open ? expanded.add(key) : expanded.delete(key)
  },
  true,
)
document.addEventListener('click', (e) => {
  const target = e.target.closest('button,a,dialog')
  if (!target) return
  if (target === e.target && target.matches('dialog')) {
    const rect = target.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      closePanels()
  }
  if (target.matches('a[href^="#"]')) {
    if (target.matches('.skip')) {
      e.preventDefault()
      $('#main').focus()
      return
    }
    closePanels()
    if (target.hash === location.hash) render()
  }
  const { action, ref, strong, save, sharePath, mode: view } = target.dataset
  if (action) actionsMap[action](target)
  if (ref) references(ref)
  if (strong) lexicon(strong)
  if (save) {
    closePanels()
    toggleSave(save)
  }
  if (sharePath) share(sharePath)
  if (view) {
    mode = view
    updateReader()
  }
})
drawer.addEventListener('cancel', (e) => {
  e.preventDefault()
  closePanels()
})
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    closePanels()
    searchLibrary()
  }
})
matchMedia('(max-width:850px)').addEventListener('change', () => {
  if (drawer.open) closePanels()
})
window.addEventListener('hashchange', render)
render()
