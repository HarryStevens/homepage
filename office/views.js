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
  page.append(element('hr'), link('/', '', 'Return to the office'))
  root.append(browser)
}

export function showBlocks(root, { blocks }) {
  root.innerHTML = `<section class="drawer">
    <h1>Blocks</h1>
    <div class="box">
      <div class="tabs"></div>
      <div class="deck" aria-live="polite"></div>
      <div class="rail">
        <button aria-label="Previous block">←</button>
        <input aria-label="Browse blocks" type="range" min="1" value="1" max="${blocks.length}">
        <button aria-label="Next block">→</button>
      </div>
    </div>
    <p class="directions">Flip through the files &nbsp; · &nbsp; Open a card to see the block</p>
  </section>`
  const deck = root.querySelector('.deck')
  const tabs = root.querySelector('.tabs')
  const [prev, next] = root.querySelectorAll('.rail button')
  const range = root.querySelector('input')
  const number = (i) => String(i + 1).padStart(2, '0')
  let index = 0
  blocks.forEach(({ headline }, i) => {
    const tab = element('button', '', number(i))
    tab.title = headline
    tab.setAttribute('aria-label', headline)
    tab.onclick = () => select(i)
    tabs.append(tab)
  })
  function select(value) {
    const direction = value - index
    index = (value + blocks.length) % blocks.length
    const { headline, url, date, img } = blocks[index]
    const card = link(url, 'file')
    card.setAttribute('aria-label', 'Open ' + headline + ' in a new tab')
    const cover = element('div', 'preview')
    const image = new Image()
    image.alt = headline + ' preview'
    image.referrerPolicy = 'no-referrer'
    image.onerror = () => {
      image.hidden = true
      cover.append('Preview unavailable')
    }
    image.src = img
    cover.append(image)
    card.append(
      element('div', 'serial', 'Nº ' + number(index) + ' / ' + blocks.length + '  ·  ' + date),
      cover,
      element('h2', '', headline),
      element('span', 'open', 'Open block ↗'),
    )
    deck.replaceChildren(card)
    if (direction && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      card.animate(
        [
          { transform: 'rotateX(' + Math.sign(direction) * -45 + 'deg)', opacity: 0.4 },
          { transform: 'rotateX(0deg)', opacity: 1 },
        ],
        { duration: 265, easing: 'ease-out' },
      )
    range.value = index + 1
    Array.from(tabs.children).forEach((tab, i) => tab.setAttribute('aria-pressed', i === index))
  }
  prev.onclick = () => select(index - 1)
  next.onclick = () => select(index + 1)
  range.oninput = () => select(Number(range.value) - 1)
  const key = (e) => {
    if (e.target === range) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      select(index + 1)
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      select(index - 1)
    }
  }
  document.addEventListener('keydown', key)
  let x, y
  deck.ontouchstart = (e) => {
    x = e.touches[0].clientX
    y = e.touches[0].clientY
  }
  deck.ontouchend = (e) => {
    const dx = x - e.changedTouches[0].clientX
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(y - e.changedTouches[0].clientY)) {
      e.preventDefault()
      select(index + Math.sign(dx))
    }
  }
  let latest = 0
  deck.onwheel = (e) => {
    const now = performance.now()
    if (now - latest > 235 && Math.abs(e.deltaY) > 8 && root.scrollHeight <= root.clientHeight) {
      select(index + Math.sign(e.deltaY))
      latest = now
    }
  }
  select(0)
  return () => {
    document.removeEventListener('keydown', key)
  }
}
