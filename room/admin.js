import {
  legacySlugs,
  maxImagePixels,
  maxUploadBytes,
  maxUploadFiles,
  validateCollection,
} from '/collections.js?v=2'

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
// Staged files are keyed by their final path. Work in progress follows the clip,
// even when it moves in the list or the user switches tabs while decoding.
const staged = new Map()
const reading = new Map()
let imageErrors = new WeakMap()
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
  else if (reading.size) node.textContent = 'Preparing clip images…'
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
  $('#discard').disabled = (!dirty.length && !reading.size) || locked()
  $('#review').disabled = !dirty.length || locked() || reading.size > 0
  $('#reload').hidden = !stale && !retry
  $('#download').hidden = !rejected
  $('#discard').hidden = $('#review').hidden = stale
  tabs.forEach((tab) => tab.classList.toggle('dirty', dirty.includes(tab.dataset.key)))
}

function reset() {
  reading.clear()
  staged.clear()
  imageErrors = new WeakMap()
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
    button.dataset.index = i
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

function changed(item = current()) {
  dirty = names.filter((name) => differs(rows[name], source[name]))
  error('')
  const i = rows[key].indexOf(item)
  const button = $('#items [data-index="' + i + '"]')
  if (button) describe(button, item, i)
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

const uploadLimit = maxUploadBytes / 1048576 + ' MiB'
const allowedImages = 'JPEG, PNG, GIF or WebP'

async function readImage(file) {
  if (file.size > maxUploadBytes) throw Error('Choose an image of ' + uploadLimit + ' or less.')
  const bytes = await file.arrayBuffer()
  const header = String.fromCharCode(...new Uint8Array(bytes).subarray(0, 12))
  const signatures = {
    'image/jpeg': /^\xff\xd8\xff/,
    'image/png': /^\x89PNG\r\n\x1a\n/,
    'image/gif': /^GIF8[79]a/,
    'image/webp': /^RIFF[\s\S]{4}WEBP/,
  }
  if (!Object.hasOwn(signatures, file.type) || !signatures[file.type].test(header))
    throw Error('Choose a valid ' + allowedImages + ' file.')
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(Error('Could not read this image. Try selecting it again.'))
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = data
  try {
    await image.decode()
  } catch {
    throw Error('Could not decode this image. Try saving a fresh copy.')
  }
  const { naturalWidth: width, naturalHeight: height } = image
  if (width * height > maxImagePixels)
    throw Error('Resize this image to ' + maxImagePixels / 1000000 + ' megapixels or less.')
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const path = 'img/clip-' + Array.from(hash, (n) => n.toString(16).padStart(2, '0')).join('') + '.webp'
  return { path, data, width, height, size: file.size, name: file.name }
}

function newImages(except) {
  const used = new Set(rows.published.filter((clip) => clip !== except).map((clip) => clip.img))
  return new Map([...staged].filter(([path]) => used.has(path) && !images.includes(path)))
}

function pruneImages() {
  for (const name of staged.keys())
    if (!rows.published.some((clip) => clip.img === name)) staged.delete(name)
}

function setImage(item, path) {
  reading.delete(item)
  imageErrors.delete(item)
  item.img = path
  pruneImages()
  changed(item)
  if (key === 'published' && current()) showImage(current())
}

async function selectFile(item, file) {
  reading.set(item, file)
  imageErrors.delete(item)
  showImage(item)
  status()
  try {
    const image = await readImage(file)
    if (reading.get(item) !== file) return
    const files = newImages(item)
    if (!images.includes(image.path)) files.set(image.path, image)
    if (files.size > maxUploadFiles)
      throw Error('Publish up to ' + maxUploadFiles + ' new images at once.')
    if ([...files.values()].reduce((total, entry) => total + entry.size, 0) > maxUploadBytes)
      throw Error(
        'New images exceed ' + uploadLimit + ' in total. Choose a smaller image or publish in batches.',
      )
    staged.set(image.path, image)
    setImage(item, image.path)
  } catch (err) {
    if (reading.get(item) !== file) return
    reading.delete(item)
    imageErrors.set(item, err.message)
    if (current() === item) {
      showImage(item)
      $('#image-error').scrollIntoView({ block: 'nearest' })
    } else error('Image for “' + title(item) + '” was unchanged. ' + err.message)
    status()
  }
}

function showImage(item) {
  const path = item.img
  const image = staged.get(path)
  const select = $('#img')
  select.replaceChildren(new Option('No image', ''))
  for (const [name, file] of newImages()) select.add(new Option('New · ' + file.name, name))
  for (const name of images) select.add(new Option(name.slice(4), name))
  if (path && !image && !images.includes(path)) select.add(new Option(path + ' (unavailable)', path))
  select.value = path
  $('#clear-image').disabled = !path && !reading.has(item)
  $('#image-error').textContent = imageErrors.has(item)
    ? 'Image unchanged. ' + imageErrors.get(item)
    : ''
  $('#image-status').textContent = reading.has(item)
    ? 'Preparing image…'
    : image
      ? image.width +
        ' × ' +
        image.height +
        (images.includes(path) ? ' · Already in library.' : ' · Publishes as WebP.')
      : allowedImages + ' · Up to ' + maxUploadFiles + ' images, ' + uploadLimit + ' total.'
  const frame = $('#thumbnail')
  const preview = () => {
    // Hidden clips can have artwork in the repository but no live copy.
    // Never send a staged file to a preview service.
    const file = path.split('/').map(encodeURIComponent).join('/')
    const sources = image
      ? [image.data]
      : [
          'https://www.harryjstevens.com/' + file,
          'https://raw.githubusercontent.com/HarryStevens/homepage/main/' + file,
        ]
    const img = new Image()
    img.id = 'image-preview'
    img.alt = 'Clip image preview'
    img.referrerPolicy = 'no-referrer'
    img.onerror = () => {
      if (!img.isConnected) return
      if (sources.length) img.src = sources.shift()
      else frame.textContent = 'Preview unavailable'
    }
    frame.replaceChildren(img)
    img.src = sources.shift()
  }
  if (!path) frame.textContent = 'No image'
  else if (!image && !images.includes(path)) frame.textContent = 'Missing image'
  else if (image || enabled) preview()
  else {
    const button = element('button', 'Preview')
    button.onclick = preview
    frame.replaceChildren(button)
  }
}

function imageField(item) {
  fields.append($('#image-field').content.cloneNode(true))
  $('#img').onchange = (event) => setImage(item, event.target.value)
  const file = $('#upload')
  $('#choose-image').onclick = () => file.click()
  file.onchange = () => {
    if (file.files.length) selectFile(item, file.files[0])
    file.value = ''
  }
  $('#clear-image').onclick = () => {
    setImage(item, '')
    $('#choose-image').focus()
  }
  showImage(item)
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
    imageField(item)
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
  const [removed] = rows[key].splice(index, 1)
  reading.delete(removed)
  if (key === 'published') pruneImages()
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
  if ((!dirty.length && !reading.size) || confirm('Discard your edits and reload from GitHub?')) load()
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
  const files = newImages()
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
      collections[name] = validateCollection(name, items, [...images, ...files.keys()])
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
  if (files.size) {
    const list = element('ul')
    for (const file of files.values()) list.append(element('li', file.name))
    $('#summary-list').append(element('strong', 'New images · WebP on publication'), list)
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
      if (files.size && collections.published)
        batch.uploads = Object.fromEntries([...files].map(([path, image]) => [path, image.data]))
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
  if ((dirty.length || reading.size) && receipt.status !== 'queued') {
    event.preventDefault()
    event.returnValue = true
  }
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload()
})
load()
