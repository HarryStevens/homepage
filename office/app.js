import { arrange } from './arrange.js'
import { animate } from './atmosphere.js'
import { startClock } from './clock.js'
import { setupPaint } from './paint.js'
import { showArticles, showBlog, showLibraries } from './views.js'
const $ = (selector) => document.querySelector(selector)
const office = $('#office'),
  room = $('#room'),
  view = $('#view'),
  inside = $('#inside')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const library = fetch('/library.json')
  .then((r) => r.json())
  .catch(() => null)
startClock($('.clock'), $('.big-ben'))
const paint = $('#paint')
setupPaint($('.art-cup'), paint)
const lightSwitch = $('.switch')
const lamp = $('.lamp')
const state = { night: false, lamp: true, x: 0.5, y: 0.5, active: true, reduced: reduced.matches }
const stage = $('#stage')
const arrival = $('#arrival')
const progress = arrival?.querySelector('progress')
let loading

function decode(src) {
  const image = new Image()
  image.src = src
  return image.decode()
}

async function reveal(layout) {
  const request = { layout }
  loading = request
  progress.hidden = false
  // Flush the new layout so fonts.ready includes the nameplate and icons.
  room.getBoundingClientRect()
  const painting = decode(state.painting)
  const assets = [
    painting,
    document.fonts.ready,
    decode('/assets/switch.webp'),
    ...Array.from(room.querySelectorAll('img'), (image) => image.decode()),
  ]
  if (layout.id === 'panorama')
    assets.push(decode('/assets/stacks.webp'), decode('/assets/bookcase-end.webp'))
  progress.max = assets.length
  progress.value = 0
  const [background] = await Promise.allSettled(
    assets.map((asset) =>
      asset.finally(() => {
        if (request === loading) progress.value++
      }),
    ),
  )
  if (request !== loading) return
  if (background.status === 'rejected') {
    progress.hidden = true
    return
  }
  // The doorway iframe and the new document show the same painting. Only
  // the interactive office fades in the live details over that painting.
  const art = $('#return-art')
  if (art) stage.style.transition = 'none'
  stage.inert = false
  if (art && window !== window.top) {
    if (!art.sheet) arrival.remove()
    window.parent.postMessage('office-ready', '*')
    return
  }
  if (location.hash === '#office')
    history.replaceState(history.state, '', location.pathname + location.search)
  if (art?.sheet && !reduced.matches) {
    arrival.inert = true
    await arrival.animate({ opacity: [1, 0] }, { duration: 250, easing: 'ease-out' }).finished
  }
  arrival.remove()
  art?.remove()
}

arrange(room, state, () => {
  if (stage.inert && state.layout !== loading?.layout) reveal(state.layout)
  if (state.night) point(innerWidth / 2, innerHeight / 2)
})
const still = window !== window.top && new URLSearchParams(location.search).has('still')
if (!still) animate($('.snow'), $('.steam'), state, reduced)
function point(x, y) {
  const r = room.getBoundingClientRect()
  state.x = (x - r.left) / r.width
  state.y = (y - r.top) / r.height
  room.style.setProperty('--x', 100 * state.x + '%')
  room.style.setProperty('--y', 100 * state.y + '%')
  // Match the orb falloff on the live details above the projection.
  for (const [name, [u, v]] of Object.entries(state.centers)) {
    const distance = Math.hypot(state.x * state.layout.width - u, state.y * state.layout.height - v)
    room.style.setProperty('--' + name + '-light', 0.16 + 0.85 * Math.exp(-distance / 167))
  }
  $('#orb').style.transform = 'translate(' + x + 'px,' + y + 'px)'
}
let pendingTap
office.addEventListener('pointerdown', (e) => {
  if (!state.night || !e.isPrimary) return
  if (e.pointerType === 'touch' && e.target.closest('a, button')) {
    pendingTap = { id: e.pointerId, x: e.clientX, y: e.clientY }
    return
  }
  point(e.clientX, e.clientY)
})
office.addEventListener('pointermove', (e) => {
  if (!state.night || !e.isPrimary) return
  if (pendingTap?.id === e.pointerId) {
    // Allow a little finger movement on taps. Once dragging, route the
    // release to the office so it can't activate the original link.
    if (Math.hypot(e.clientX - pendingTap.x, e.clientY - pendingTap.y) < 8) return
    office.setPointerCapture(e.pointerId)
    pendingTap = null
  }
  point(e.clientX, e.clientY)
})
function clearTap(e) {
  if (pendingTap?.id === e.pointerId) pendingTap = null
}
office.addEventListener('pointerup', clearTap)
office.addEventListener('pointercancel', clearTap)
// The wall switch starts orb mode with the desk lamp dark. The pull
// chain can still light the desk without turning on the rest of the room.
let daytimeLamp = true
function updateLamp(on) {
  state.lamp = on
  office.classList.toggle('lamp-off', !state.lamp)
  lamp.setAttribute('aria-pressed', state.lamp)
}
lamp.onclick = () => {
  if (!state.night) daytimeLamp = !state.lamp
  updateLamp(!state.lamp)
}
function lights(e) {
  state.night = !state.night
  updateLamp(!state.night && daytimeLamp)
  point(e.detail ? e.clientX : innerWidth / 2, e.detail ? e.clientY : innerHeight / 2)
  office.classList.toggle('night', state.night)
  lightSwitch.setAttribute('aria-pressed', !state.night)
}
lightSwitch.onclick = lights
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !paint.open) {
    if (!inside.hidden) goHome()
    else if (state.night) lights(e)
  }
})

const routes = {
  articles: [showArticles, '.desk'],
  blog: [showBlog, '.laptop'],
  libraries: [showLibraries, '.cabinet'],
}
let cleanup, transition, previous
function goHome() {
  if (history.state?.fromOffice) history.back()
  else {
    history.replaceState(null, '', '/')
    navigate()
  }
}
$('.back').onclick = (e) => {
  e.preventDefault()
  goHome()
}
office.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]')
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
  e.preventDefault()
  previous = a
  history.pushState({ fromOffice: true }, '', a.hash)
  navigate()
})
async function navigate() {
  if (paint.open) paint.close()
  // Preserve existing bookmarks to the cabinet.
  if (location.hash === '#blocks') history.replaceState(history.state, '', '#libraries')
  const key = location.hash.slice(1)
  const route = Object.hasOwn(routes, key) && routes[key]
  clearTimeout(transition)
  cleanup?.()
  cleanup = null
  office.inert = !!route
  office.classList.toggle('away', !!route)
  if (!route) {
    document.title = 'Harry Stevens'
    inside.classList.remove('visible')
    inside.inert = true
    state.active = true
    transition = setTimeout(
      () => {
        inside.hidden = true
        view.replaceChildren()
      },
      reduced.matches ? 0 : 400,
    )
    previous?.focus({ preventScroll: true })
    return
  }
  const [render, selector] = route
  const target = $(selector)
  room.style.transformOrigin =
    target.offsetLeft +
    target.offsetWidth / 2 +
    'px ' +
    (target.offsetTop + target.offsetHeight / 2) +
    'px'
  document.title = target.querySelector('span').textContent + ' — Harry Stevens'
  inside.hidden = false
  inside.inert = false
  view.className = key
  view.replaceChildren()
  transition = setTimeout(
    () => {
      inside.classList.add('visible')
      state.active = false
    },
    reduced.matches ? 0 : 385,
  )
  const content = await library
  if (location.hash !== '#' + key) return
  if (!content) {
    const retry = document.createElement('a')
    retry.href = '/classic/'
    retry.textContent = 'Unable to load the collection. Visit the classic site →'
    retry.className = 'load-error'
    view.append(retry)
    return
  }
  cleanup = render(view, content)
  view.scrollTop = 0
  view.focus({ preventScroll: true })
}
window.addEventListener('popstate', navigate)
navigate()
if (!still)
  import('./scene.js')
    .then(({ start }) => start($('#scene'), state))
    .catch((err) => console.warn('Using the low-power office.', err))

const bookcase = $('.bookcase')
if (bookcase) {
  if (window !== window.top) bookcase.target = '_top'
  let passage
  bookcase.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return
    event.preventDefault()
    if (passage) return
    bookcase.classList.add('opening')
    // The writing room disallows embedding, including in the layout inspector.
    passage = setTimeout(() => window.open(bookcase.href, bookcase.target || '_self'), 1150)
  })
  window.addEventListener('pageshow', () => {
    clearTimeout(passage)
    passage = null
    bookcase.classList.remove('opening')
  })
}
