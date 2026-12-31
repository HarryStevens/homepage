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
  const title = element('h1', '', 'Article clippings')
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
  const browser = element('section', 'browser')
  browser.innerHTML = `<div class="titlebar"><b>◈ &nbsp; Harry’s Blog — Internet Explorer</b><a href="/" aria-label="Back to office">×</a></div>
    <div class="address">Address <span>http://harryjstevens.com/blog/</span></div>
    <div class="web"><h1>Harry’s Blog</h1><p class="welcome">✧ &nbsp; Notes, talks &amp; links &nbsp; ✧</p><hr></div>
    <div class="status">✓ &nbsp; Done</div>`
  const page = browser.querySelector('.web')
  let last = ''
  for (const row of blog) {
    const year = row.date.match(/\d{4}/)[0]
    if (year !== last) {
      page.append(element('h2', '', year))
      last = year
    }
    const entry = element('p', 'entry')
    entry.append(
      link(row.url, '', row.headline),
      element('small', '', row.publication + ' · ' + row.date),
    )
    page.append(entry)
  }
  page.append(element('hr'), link('/', '', 'Return home'))
  root.append(browser)
}

// A card file viewed from slightly above. Each folder is a single section,
// so keyboard and screen reader order follow the physical order of the tabs.
export function showLibraries(root, { libraries }) {
  const drawer = element('section', 'drawer')
  const cabinet = element('div', 'files')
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
      const icon = element(
        'i',
        'ink',
        { npm: '\uf1b2', GitHub: '\uf09b', Introduction: '\uf040', Website: '\uf14e' }[title],
      )
      icon.setAttribute('aria-hidden', 'true')
      slip.append(icon, element('strong', '', title))
      slips.append(slip)
    }
    contents.append(element('p', '', summary), slips)
    folder.style.setProperty('--index', i)
    folder.append(button, contents)
    cabinet.append(folder)
    button.onclick = () => select(i)
    return { button, contents }
  })
  let active = 0
  function select(index, focus = false) {
    active = (index + folders.length) % folders.length
    folders.forEach(({ button, contents }, i) => {
      button.setAttribute('aria-expanded', i === active)
      contents.hidden = i !== active
    })
    if (focus) folders[active].button.focus()
    if (document.activeElement === folders[active].button)
      folders[active].button.scrollIntoView({ block: 'nearest' })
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
      select(active + Math.sign(dx))
    }
  }
  select(0)
  return () => document.removeEventListener('keydown', keys)
}
