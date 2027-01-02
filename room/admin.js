import { legacySlugs, validateCollection } from '/collections.js'

const $ = (selector) => document.querySelector(selector)
const tabs = [...document.querySelectorAll('nav button')]
const dialog = $('dialog')
const fields = $('#fields')
const search = $('#search')
const visibility = $('#visibility')
const titles = { blog: 'Blog links', published: 'Clips', libraries: 'Projects' }
const names = Object.keys(titles)
const months =
  'January February March April May June July August September October November December'.split(' ')
const title = (item) => item.name || item.headline || 'Untitled'
const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b)
let source, rows, versions, images, enabled, receipt, rejected, timer
let key = 'blog'
let index = 0
let busy = false
let stale = false
let retry = false
let dirty = []
const original = new Map()
const current = () => rows[key][index]
const locked = () => busy || stale || receipt.status === 'queued'
const archived = () => key === 'blog' && legacySlugs.includes(original.get(current())?.slug)

function element(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text || ''
  return node
}

async function api(action, body = {}) {
  const response = await fetch('/?action=' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Could not reach the writing room.')
  return data
}

function error(message) {
  $('#error').textContent = message
}

function githubLink(text, path) {
  const link = element('a', text)
  link.href = 'https://github.com/HarryStevens/homepage/' + path
  link.target = '_blank'
  link.rel = 'noopener'
  return link
}

function status() {
  const node = $('#status')
  const { status, commit } = receipt
  if (busy) node.textContent = 'Sending changes…'
  else if (status === 'queued')
    node.textContent = 'Queued for GitHub. Checks run about every 15 minutes.'
  else if (stale) node.textContent = 'Reload the current files before editing.'
  else if (!enabled) node.textContent = 'Publishing disabled. Edits stay in this window.'
  else if (dirty.length) node.textContent = 'Unpublished changes in this window'
  else if (status === 'conflict') node.textContent = 'Last update conflicted. Current files loaded.'
  else if (status === 'invalid') node.textContent = 'Last update rejected. Current files loaded.'
  else if (status === 'submitted' && /^[a-f0-9]{40}$/.test(commit))
    node.replaceChildren(
      'Submitted to GitHub. ',
      githubLink('View commit', 'commit/' + commit),
      ' · ',
      githubLink('Check deployment', 'actions/workflows/publish.yml'),
    )
  else node.textContent = 'Up to date with GitHub'
  $('#discard').disabled = !dirty.length || locked()
  $('#review').disabled = !dirty.length || locked() || stale
  $('#reload').hidden = !stale && !retry
  $('#download').hidden = !rejected
  $('#discard').hidden = $('#review').hidden = stale
  tabs.forEach((tab) => tab.classList.toggle('dirty', dirty.includes(tab.dataset.key)))
}

function reset() {
  rows = structuredClone(source)
  original.clear()
  for (const name of names) rows[name].forEach((row, i) => original.set(row, source[name][i]))
  index = Math.min(index, rows[key].length - 1)
  dirty = []
  search.value = visibility.value = ''
  render()
}

async function load() {
  clearTimeout(timer)
  $('#workspace').inert = $('footer').inert = true
  $('#status').textContent = 'Loading site content…'
  error('')
  try {
    const data = await api('collections')
    ;({ collections: source, versions, images, enabled, receipt, rejected } = data)
    // Keep partially typed labels, including duplicates, until review.
    for (const project of source.libraries) project.links = Object.entries(project.links)
    stale = retry = false
    reset()
    $('#workspace').hidden = false
    if (receipt.status === 'queued') poll()
  } catch (err) {
    error(err.message)
    retry = true
    $('#status').textContent = 'Could not load the current files.'
    $('#reload').hidden = false
  } finally {
    $('#workspace').inert = $('footer').inert = false
  }
}

function poll(batch) {
  timer = setTimeout(async () => {
    try {
      const result = await api('collectionStatus')
      if (result.status === 'queued') return poll(batch)
      if (result.status === 'submitted' || !batch) return load()
      receipt = result
      rejected = batch
      stale = result.status === 'conflict'
      error(
        stale
          ? 'The files changed on GitHub. Your changes were not published.'
          : 'GitHub rejected this update. Check your edits before trying again.',
      )
      render()
    } catch (err) {
      error(err.message)
      retry = true
      $('#reload').hidden = false
    }
  }, 30000)
}

function describe(button, item, i) {
  const label = element('span', title(item))
  const was = original.get(item)
  if (!was || differs(item, was)) label.prepend('* ')
  const info =
    key === 'libraries'
      ? item.links.map(([name]) => name).join(' · ')
      : [item.publication, item.date].filter(Boolean).join(' · ')
  const detail = element('small', info)
  if (key === 'published') {
    if (item.hide) detail.prepend(element('b', 'Hidden · '))
    else if (i === rows.published.findIndex((clip) => !clip.hide))
      detail.prepend(element('b', 'On desk · '))
  }
  button.replaceChildren(label, detail)
}

function list() {
  const items = $('#items')
  const query = search.value.trim().toLowerCase()
  const matches = []
  items.replaceChildren()
  rows[key].forEach((item, i) => {
    if (
      key === 'published' &&
      visibility.value &&
      visibility.value !== (item.hide ? 'hidden' : 'visible')
    )
      return
    if (query && !Object.values(item).join(' ').toLowerCase().includes(query)) return
    matches.push(i)
  })
  if (!matches.includes(index)) index = matches[0] ?? -1
  $('#editor').hidden = !matches.length
  if (!matches.length) $('#workspace').classList.remove('editing')
  for (const i of matches) {
    const button = element('button')
    describe(button, rows[key][i], i)
    button.setAttribute('aria-current', String(index === i))
    button.onclick = (event) => {
      index = i
      $('#workspace').classList.add('editing')
      items.querySelector('[aria-current=true]')?.setAttribute('aria-current', 'false')
      button.setAttribute('aria-current', 'true')
      edit()
      if (getComputedStyle($('#directory')).display === 'none') $('#back').focus()
      else if (!event.detail && !locked()) fields.querySelector('input, textarea').focus()
    }
    items.append(button)
  }
  const total = rows[key].length
  $('#count').textContent =
    (query || visibility.value ? items.childElementCount + ' of ' : '') + total + ' items'
  if (!items.childElementCount) items.append(element('p', 'No matches'))
  items.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' })
}

function render() {
  for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.key === key))
  search.placeholder = 'Search ' + titles[key].toLowerCase()
  visibility.hidden = key !== 'published'
  $('#new').disabled = locked() || rows[key].length >= 500
  list()
  edit()
  status()
}

function changed() {
  dirty = names.filter((name) => differs(rows[name], source[name]))
  error('')
  const selected = $('#items [aria-current=true]')
  if (selected) describe(selected, current(), index)
  status()
}

function field(label, name, obj, property = name, type = 'text', length) {
  const wrapper = element('label', label)
  const input = element(['textarea', 'select'].includes(type) ? type : 'input')
  if (input.tagName === 'INPUT') input.type = type
  if (length) input.maxLength = length
  input.id = name
  if (type !== 'date') input.value = obj[property]
  input.oninput = () => {
    obj[property] = input.value
    changed()
  }
  wrapper.append(input)
  fields.append(wrapper)
  return input
}

function projectFields(item) {
  field('Name', 'name', item, 'name', 'text', 60)
  field('Summary', 'summary', item, 'summary', 'textarea', 300)
  const heading = element('div')
  heading.className = 'row actions'
  const add = element('button', '+ Add link')
  add.disabled = item.links.length >= 8
  add.onclick = () => {
    item.links.push(['', ''])
    changed()
    edit()
    $('#label-' + item.links.length).focus()
  }
  heading.append(element('strong', 'Project links'), add)
  fields.append(heading)
  item.links.forEach((pair, i) => {
    const row = element('div')
    row.className = 'row link'
    const label = field('Link label ' + (i + 1), 'label-' + (i + 1), pair, 0, 'text', 40)
    label.onchange = () => {
      pair[0] = label.value = label.value.trim()
      changed()
    }
    const url = field('Link URL ' + (i + 1), 'url-' + (i + 1), pair, 1, 'url', 2048)
    const remove = element('button', '×')
    remove.setAttribute('aria-label', 'Remove link ' + (i + 1))
    remove.disabled = item.links.length === 1
    remove.onclick = () => {
      item.links.splice(i, 1)
      changed()
      edit()
      $('#label-' + Math.min(i + 1, item.links.length)).focus()
    }
    row.append(label.parentNode, url.parentNode, remove)
    fields.append(row)
  })
}

function dateParts(date) {
  if (!date) return ''
  const [day, month, year] = date.split(/,? /)
  return [year, String(months.indexOf(month) + 1).padStart(2, '0'), day.padStart(2, '0')].join('-')
}

function articleFields(item) {
  const headline = field('Headline', 'headline', item, 'headline', 'textarea', 300)
  field(archived() ? 'Original source URL' : 'URL', 'url', item, 'url', 'url', 2048)
  const publication = field('Publication', 'publication', item, 'publication', 'text', 120)
  const date = field('Date', 'date', item, 'date', 'date')
  date.value = dateParts(item.date)
  date.oninput = () => {
    const [year, month, day] = date.value.split('-')
    item.date = year ? Number(day) + ' ' + months[month - 1] + ', ' + year : ''
    changed()
  }
  const meta = element('div')
  meta.className = 'row meta'
  meta.append(publication.parentNode, date.parentNode)
  fields.append(meta)
  const slug = field('Slug', 'slug', item, 'slug', 'text', 96)
  if (archived()) {
    slug.readOnly = true
    fields.append(
      element(
        'small',
        'This slug belongs to an archived local post. Its blog link opens the local page.',
      ),
    )
  } else if (!original.has(item) && !item.slug) {
    // Stop suggesting a slug as soon as the author edits it by hand.
    const suggest = () => {
      item.slug = slug.value = item.headline
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[\u0300-\u036f’']/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 96)
        .replace(/^-|-$/g, '')
      changed()
    }
    headline.addEventListener('input', suggest)
    slug.addEventListener('input', () => headline.removeEventListener('input', suggest))
  }
  if (key === 'blog' && !archived())
    fields.append(
      element('small', 'The blog directory lists these links below posts from the Blog editor.'),
    )
  if (key === 'published') {
    const image = field('Clip image', 'img', item, 'img', 'select')
    image.add(new Option('No image', ''))
    for (const path of images) image.add(new Option(path.slice(4), path))
    if (item.img && !images.includes(item.img))
      image.add(new Option(item.img + ' (unavailable)', item.img))
    image.value = item.img
    const visible = field('Show in selected clips', 'visible', item, 'hide', 'checkbox')
    visible.checked = !item.hide
    visible.oninput = () => {
      item.hide = visible.checked ? '' : 'TRUE'
      // Keep this clip selected even when its old visibility matched the filter.
      search.value = visibility.value = ''
      changed()
      list()
    }
    fields.append(element('small', 'The first visible clip also appears on the desk.'))
  }
}

function edit() {
  const item = current()
  fields.replaceChildren()
  if (!item) return
  $('#position').textContent = index + 1 + ' of ' + rows[key].length
  $('#top').disabled = $('#up').disabled = locked() || !index
  $('#down').disabled = locked() || index === rows[key].length - 1
  $('#remove').disabled = locked() || archived() || rows[key].length === 1
  fields.disabled = locked()
  if (key === 'libraries') projectFields(item)
  else articleFields(item)
  fields.scrollTop = 0
}

for (const tab of tabs)
  tab.onclick = () => {
    key = tab.dataset.key
    index = 0
    search.value = visibility.value = ''
    $('#workspace').classList.remove('editing')
    render()
  }
search.oninput = render
visibility.onchange = render
$('#back').onclick = () => {
  $('#workspace').classList.remove('editing')
  render()
  const selected = $('#items [aria-current=true]')
  if (selected) selected.focus()
  else search.focus()
}

function move(to) {
  const [item] = rows[key].splice(index, 1)
  rows[key].splice(to, 0, item)
  index = to
  search.value = visibility.value = ''
  changed()
  render()
}
$('#top').onclick = () => move(0)
$('#up').onclick = () => move(index - 1)
$('#down').onclick = () => move(index + 1)
$('#new').onclick = () => {
  const now = new Date()
  const date = now.getDate() + ' ' + months[now.getMonth()] + ', ' + now.getFullYear()
  const blank = { headline: '', date, publication: '', slug: '', url: '' }
  const item =
    key === 'libraries'
      ? { name: '', summary: '', links: [['GitHub', '']] }
      : key === 'blog'
        ? { internal: false, category: 'Blog', ...blank }
        : { category: 'Published', ...blank, img: '', hide: '' }
  rows[key].unshift(item)
  index = 0
  search.value = visibility.value = ''
  $('#workspace').classList.add('editing')
  changed()
  render()
  fields.querySelector('input, textarea').focus()
}
$('#remove').onclick = () => {
  if (!confirm('Remove “' + title(current()) + '” from ' + titles[key] + '?')) return
  rows[key].splice(index, 1)
  index = Math.min(index, rows[key].length - 1)
  search.value = visibility.value = ''
  $('#workspace').classList.remove('editing')
  changed()
  render()
}

$('#discard').onclick = () => {
  if (!confirm('Discard all unpublished changes in this window?')) return
  error('')
  reset()
}
$('#reload').onclick = () => {
  if (!dirty.length || confirm('Discard your edits and reload from GitHub?')) load()
}
$('#download').onclick = () => {
  const file = new Blob([JSON.stringify(rejected, null, 2)], { type: 'application/json' })
  const link = element('a')
  link.href = URL.createObjectURL(file)
  link.download = 'rejected-edits.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

function summarize(name) {
  const list = element('ul')
  const seen = new Set()
  let last = -1
  let moved = false
  for (const item of rows[name]) {
    const before = original.get(item)
    if (!before) list.append(element('li', 'Add “' + title(item) + '”'))
    else {
      seen.add(before)
      const position = source[name].indexOf(before)
      if (position < last) moved = true
      last = position
      if (differs(item, before)) list.append(element('li', 'Edit “' + title(item) + '”'))
    }
  }
  if (moved) list.append(element('li', 'Change order'))
  for (const item of source[name]) {
    if (!seen.has(item)) list.append(element('li', 'Remove “' + title(item) + '”'))
  }
  $('#summary-list').append(element('strong', titles[name]), list)
}

function review() {
  const collections = {}
  const revisions = {}
  $('#summary-list').replaceChildren()
  for (const name of dirty) {
    try {
      let items = rows[name]
      if (name === 'libraries') {
        items = items.map((item, i) => {
          const pairs = item.links.map(([label, url]) => [label.trim(), url])
          if (new Set(pairs.map(([label]) => label.toLowerCase())).size !== pairs.length)
            throw Error('Item ' + (i + 1) + ' — Use distinct project link labels.')
          return { ...item, links: Object.fromEntries(pairs) }
        })
      }
      collections[name] = validateCollection(name, items, images)
    } catch (err) {
      const item = err.message.match(/^Item (\d+) /)
      key = name
      index = item ? Number(item[1]) - 1 : 0
      search.value = visibility.value = ''
      $('#workspace').classList.toggle('editing', !!item)
      render()
      throw Error(titles[name] + ' · ' + err.message)
    }
    revisions[name] = versions[name]
    summarize(name)
  }
  $('#notice').textContent = enabled
    ? 'Publishing sends these changes to the public main branch on GitHub. The site deploys after checks pass.'
    : 'Publishing is disabled. These edits stay in this window.'
  $('#publish').disabled = !enabled
  $('#publish').onclick = async () => {
    dialog.close()
    busy = true
    render()
    try {
      const batch = { collections, versions: revisions }
      receipt = await api('publishCollections', { confirm: true, ...batch })
      rejected = null
      poll(structuredClone(batch))
    } catch (err) {
      error(err.message)
    } finally {
      busy = false
      render()
    }
  }
  dialog.showModal()
}
$('#review').onclick = () => {
  error('')
  try {
    review()
  } catch (err) {
    error(err.message)
  }
}
$('#cancel').onclick = () => dialog.close()
window.addEventListener('beforeunload', (event) => {
  if (dirty.length && receipt.status !== 'queued') {
    event.preventDefault()
    event.returnValue = true
  }
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload()
})
load()
