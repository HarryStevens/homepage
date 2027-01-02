const hosted = document.body.classList.contains('hosted')
let version,
  published = []
const $ = (id) => document.querySelector(id)
const editor = new Quill('#editor', {
  theme: 'snow',
  placeholder: 'Start writing…',
  modules: {
    toolbar: [
      [{ header: [2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ list: 'ordered' }, { list: 'bullet' }],
      ['blockquote', 'code-block'],
      ['link', 'image'],
      ['clean'],
    ],
  },
})
const title = $('#title'),
  date = $('#date'),
  slug = $('#slug'),
  menu = $('#library')
let id,
  editing,
  manual,
  dirty,
  timer,
  revision = 0,
  pending = Promise.resolve()
function message(text, error = false) {
  $('output').textContent = text
  $('output').classList.toggle('error', error)
}
async function api(path, body = {}) {
  const r = await fetch(hosted ? '/?action=' + path : '/' + path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error)
  return data
}
function content() {
  return {
    id,
    editing,
    version,
    title: title.value,
    date: date.value,
    slug: slug.value,
    html: editor.getSemanticHTML().replaceAll('&nbsp;', ' '),
  }
}
function save() {
  clearTimeout(timer)
  if (!dirty) return pending
  const body = content(),
    savedRevision = revision
  pending = pending
    .catch(() => {})
    .then(() => api('save', body))
    .then(() => {
      if (revision === savedRevision) {
        dirty = false
        message(hosted ? 'Private draft saved' : 'Draft saved on this computer')
        refresh()
      }
    })
  return pending
}
function changed() {
  dirty = true
  revision++
  clearTimeout(timer)
  message('Saving…')
  timer = setTimeout(() => save().catch((err) => message(err.message, true)), 650)
}
let publicationTimer
async function checkPublication(draft) {
  clearTimeout(publicationTimer)
  const status = $('#publication')
  status.textContent = ''
  const result = await api('status', { id: draft })
  if (id !== draft) return
  if (result.status === 'queued') {
    status.textContent =
      'Queued for GitHub. Checks run about every 15 minutes and may be delayed. You can close this tab.'
    publicationTimer = setTimeout(
      () => checkPublication(id).catch((err) => message(err.message, true)),
      30000,
    )
  } else if (result.status === 'submitted') {
    editing = result.slug
    version = result.version
    manual = true
    const link = document.createElement('a')
    link.href = 'https://github.com/HarryStevens/homepage/commit/' + result.commit
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = 'View last submission ↗'
    status.append('Last submitted copy is on GitHub. ', link)
    if (!published.some((p) => p.id === editing)) {
      published.unshift({ id: editing, title: editing })
      await refresh()
    }
  } else if (result.status === 'conflict') {
    status.textContent =
      'URL taken or post changed. Reopen the repository copy or use a new URL for a new post.'
  } else if (result.status === 'invalid') {
    status.textContent =
      'GitHub rejected this submission. Check the title, URL, date and body before resubmitting.'
  }
}
function load(post = {}, draftId) {
  revision++
  id = draftId || crypto.randomUUID()
  editing = post.editing
  version = post.version
  manual = !!post.slug
  title.value = post.title || ''
  slug.value = post.slug || ''
  const now = new Date()
  date.value = post.date || new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  editor.clipboard.dangerouslyPasteHTML(post.html || '', 'silent')
  editor.history.clear()
  dirty = false
  message(
    draftId
      ? 'Draft opened'
      : editing
        ? hosted
          ? 'Editing a published post'
          : 'Editing a local post'
        : 'New draft',
  )
  menu.value = draftId ? 'drafts/' + draftId : editing ? 'posts/' + editing : ''
  title.focus()
  if (hosted) checkPublication(id).catch((err) => message(err.message, true))
}
async function refresh() {
  const items = await api('list')
  if (hosted) items.posts = published
  menu.replaceChildren(new Option('Open a document…', ''))
  for (const key of ['drafts', 'posts']) {
    const group = document.createElement('optgroup')
    group.label = key === 'posts' ? 'In repository' : 'Drafts'
    for (const item of items[key]) group.append(new Option(item.title, key + '/' + item.id))
    menu.append(group)
  }
  menu.value = items.drafts.some((d) => d.id === id) ? 'drafts/' + id : editing ? 'posts/' + editing : ''
  return items
}
function action(node, event, fn) {
  $(node).addEventListener(event, async () => {
    $(node).disabled = true
    try {
      await save()
      await fn()
    } catch (err) {
      message(err.message, true)
    } finally {
      $(node).disabled = false
    }
  })
}
title.oninput = () => {
  if (!manual)
    slug.value = title.value
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\u0300-\u036f’']/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 96)
      .replace(/^-|-$/g, '')
  changed()
}
slug.oninput = () => {
  manual = !!slug.value
  changed()
}
date.oninput = changed
editor.on('text-change', changed)
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
}
action('#new', 'click', () => load())
menu.onchange = async () => {
  const [source, key] = menu.value.split('/')
  if (!key) return
  try {
    await save()
    load(await api('open', { source, id: key }), source === 'drafts' ? key : null)
  } catch (err) {
    message(err.message, true)
  }
}
action('#preview', 'click', async () => {
  const { page } = hosted
    ? { page: Post.renderPost(Post.validatePost(content())) }
    : await api('preview', content())
  $('iframe').srcdoc = page
  $('dialog').showModal()
})
if ($('#back-to-desktop')) {
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
  action('#back-to-desktop', 'click', () => location.assign('/?desktop'))
}
if (hosted) {
  action('#logout', 'click', async () => {
    await api('logout')
    location.replace('https://www.harryjstevens.com/')
  })
  action('#review', 'click', async () => {
    const post = Post.validatePost(content())
    if (
      !confirm(
        'Publish “' +
          post.title +
          '”? GitHub will collect this copy and make it public. Site deployment follows successful checks.',
      )
    )
      return
    const draft = id
    await api('publish', { ...content(), ...post, confirm: true })
    if (id === draft) await checkPublication(draft)
  })
} else if ($('#export')) {
  action('#export', 'click', async () => {
    const post = content()
    const { path } = await api('export', post)
    editing = post.slug
    await api('save', content())
    await refresh()
    message('Saved ' + path + ' locally. Commit and merge to publish.')
  })
  action('#review', 'click', async () => {
    const post = content()
    if (
      !confirm(
        'Send “' +
          post.title +
          '” to HarryStevens/homepage as a new pull request? The branch will be visible on GitHub. Merge it to publish.',
      )
    )
      return
    message('Creating pull request…')
    const { url } = await api('review', { ...post, confirm: true })
    message('Ready to review. ')
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = 'View pull request ↗'
    $('output').append(link)
  })
}
load()
refresh()
  .then(async ({ enabled }) => {
    if (!hosted) return
    if (!enabled) {
      $('#review').disabled = true
      message('Private drafts only. Publishing is disabled.')
      return
    }
    published = (await api('published')).posts
    await refresh()
  })
  .catch((err) => message(err.message, true))
