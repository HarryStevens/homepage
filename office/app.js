import { animate } from './atmosphere.js'
import { startClock } from './clock.js'
import { showArticles, showBlog, showLibraries } from './views.js'
const $ = (selector) => document.querySelector(selector)
const office = $('#office'),
  room = $('#room'),
  view = $('#view'),
  inside = $('#inside'),
  pan = $('#pan')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const library = fetch('/library.json')
  .then((r) => r.json())
  .catch(() => null)
startClock($('.clock'), $('.big-ben'))
// Keep the outline, pointer target, tooltip and zoom anchored to the same
// coordinates as the original painting, including when the room is panned.
for (const shape of document.querySelectorAll('.object svg')) {
  const object = shape.parentElement
  const label = object.querySelector('span')
  if (label) object.setAttribute('aria-label', label.textContent)
  const { x, y, width, height } = shape.viewBox.baseVal
  Object.assign(object.style, {
    left: (x / 1672) * 100 + '%',
    top: (y / 941) * 100 + '%',
    width: (width / 1672) * 100 + '%',
    height: (height / 941) * 100 + '%',
  })
}
library.then((content) => {
  const first = content?.articles[0]
  if (!first?.img) return
  const photo = new Image(),
    line = document.createElement('small')
  photo.src = '/assets/clip.webp'
  line.textContent = first.publication + '  ·  ' + first.date
  $('.mini').append(line, photo, first.headline)
})
const lightSwitch = $('.switch')
const lamp = $('.lamp')
const state = { night: false, lamp: true, x: 0.5, y: 0.5, active: true, reduced: reduced.matches }
animate($('.snow'), $('.steam'), state, reduced)
function point(x, y) {
  const r = room.getBoundingClientRect()
  state.x = (x - r.left) / r.width
  state.y = (y - r.top) / r.height
  room.style.setProperty('--x', 100 * state.x + '%')
  room.style.setProperty('--y', 100 * state.y + '%')
  // Match the orb falloff on the live details above the projection.
  const glow = (u, v) => 0.16 + 0.85 * Math.exp(-Math.hypot(state.x - u, (state.y - v) * 0.56) * 10)
  room.style.setProperty('--clock-light', glow(0.406, 0.449))
  room.style.setProperty('--mantel-light', glow(0.59, 0.493))
  room.style.setProperty('--plate-light', glow(0.15, 0.81))
  room.style.setProperty('--plant-light', glow(0.06, 0.55))
  room.style.setProperty('--steam-light', glow(0.28, 0.66))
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
pan.addEventListener('scroll', () => {
  if (state.night) point(innerWidth / 2, innerHeight / 2)
})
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
  for (const button of [lightSwitch, $('.mobile .light')])
    button.setAttribute('aria-pressed', !state.night)
}
document.querySelectorAll('.switch,.light').forEach((b) => (b.onclick = lights))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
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
import('./scene.js')
  .then(({ start }) => start($('#scene'), state))
  .catch((err) => console.warn('Using the low-power office.', err))

const bookcase = $('.bookcase')
if (bookcase) {
  let passage
  bookcase.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return
    event.preventDefault()
    if (passage) return
    bookcase.classList.add('opening')
    passage = setTimeout(() => location.assign(bookcase.href), 1150)
  })
  window.addEventListener('pageshow', () => {
    clearTimeout(passage)
    passage = null
    bookcase.classList.remove('opening')
  })
}
