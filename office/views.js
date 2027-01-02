import { blogIndex } from './weblog.js'

function element(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text) node.textContent = text
  return node
}

function link(url, cls, text) {
  const a = element('a', cls, text)
  a.href = url
  if (!url.startsWith('/')) {
    a.target = '_blank'
    a.rel = 'noopener'
  }
  return a
}

export function showArticles(root, { articles }) {
  const stack = element('div', 'papers')
  const title = element('h1', '', 'Selected clips')
  root.append(title, stack)
  articles.forEach(({ url, headline, publication, date, img }, i) => {
    const clip = link(url, 'clip')
    clip.style.setProperty('--tilt', [-3, 1.4, -1, 3, -2, 1, -1, 2, -2.5][i % 9] + 'deg')
    const masthead = element('div', 'masthead', publication)
    const name = element('h2', '', headline)
    clip.append(masthead, element('time', '', date))
    if (img) {
      const image = new Image()
      image.loading = 'lazy'
      image.alt = ''
      image.src = '/' + img
      clip.append(image)
    } else clip.classList.add('type-only')
    clip.append(name)
    stack.append(clip)
  })
}

export function showBlog(root, { blog }) {
  root.innerHTML = blogIndex(blog)
}

// A card file viewed from slightly above. Each folder is a single section,
// so keyboard and screen reader order follow the physical order of the tabs.
export function showLibraries(root, { libraries }) {
  const drawer = element('section', 'drawer')
  const cabinet = element('div', 'files')
  const icons = { npm: '\uf1b2', GitHub: '\uf09b', Introduction: '\uf040', Website: '\uf14e' }
  drawer.append(element('h1', '', 'Open-source libraries'), cabinet)
  root.append(drawer)
  const folders = libraries.map(({ name, summary, links }, i) => {
    const folder = element('section', 'folder')
    const button = element('button', 'filetab')
    button.append(element('span', '', name))
    button.id = 'library-' + i
    const contents = element('div', 'contents')
    contents.id = 'papers-' + i
    button.setAttribute('aria-controls', contents.id)
    contents.setAttribute('role', 'region')
    contents.setAttribute('aria-labelledby', button.id)
    const slips = element('div', 'slips')
    for (const [title, url] of Object.entries(links)) {
      const slip = link(url, 'slip')
      slip.setAttribute('aria-label', name + ' — ' + title + ' (opens in a new tab)')
      const icon = element('i', 'ink', Object.hasOwn(icons, title) ? icons[title] : '\uf0c1')
      icon.setAttribute('aria-hidden', 'true')
      slip.append(icon, element('strong', '', title))
      slips.append(slip)
    }
    contents.append(element('p', '', summary), slips)
    // Repeat five tab positions so longer catalogs still fit inside the drawer.
    folder.style.setProperty('--index', i % 5)
    folder.style.setProperty('--letters', name.length)
    folder.append(button, contents)
    cabinet.append(folder)
    button.onclick = () => select(i, true)
    return { folder, button, contents }
  })
  let active = 0
  function select(index, focus = false) {
    active = (index + folders.length) % folders.length
    folders.forEach(({ button, contents }, i) => {
      button.setAttribute('aria-expanded', i === active)
      contents.hidden = i !== active
    })
    if (focus) {
      folders[active].button.focus({ preventScroll: true })
      folders[active].folder.scrollIntoView({ block: 'nearest' })
    }
  }
  function keys(event) {
    const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!delta || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    select(active + delta, true)
  }
  document.addEventListener('keydown', keys)
  let start
  cabinet.ontouchstart = (e) => {
    start = e.touches[0]
  }
  cabinet.ontouchend = (e) => {
    const dx = start.clientX - e.changedTouches[0].clientX
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(start.clientY - e.changedTouches[0].clientY)) {
      if (e.cancelable) e.preventDefault()
      select(active + Math.sign(dx), true)
    }
  }
  select(0)
  return () => document.removeEventListener('keydown', keys)
}
