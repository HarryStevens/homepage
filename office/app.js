import { showArticles, showBlog, showBlocks } from './views.js'
const $ = (selector) => document.querySelector(selector)
const office = $('#office'),
  room = $('#room'),
  view = $('#view'),
  inside = $('#inside'),
  pan = $('#pan')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mobile = matchMedia('(max-aspect-ratio:6/5)')
const library = fetch('/library.json')
  .then((r) => r.json())
  .catch(() => null)
// Suppress clipped labels at the edges of a narrow, pannable viewport.
const labelObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) entry.target.classList.toggle('clipped', entry.intersectionRatio < 0.92)
  },
  { root: pan, threshold: 0.92 },
)
document.querySelectorAll('.object span').forEach((span) => labelObserver.observe(span))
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
const state = { night: false, x: 0.5, y: 0.5, active: true, reduced: reduced.matches }
function layout() {
  if (mobile.matches) {
    pan.scrollLeft = room.offsetWidth * 0.461 - pan.clientWidth / 2
    $('.hint span').textContent = 'Swipe to explore the office'
  } else {
    pan.scrollLeft = 0
    $('.hint span').textContent = 'Click the objects to explore'
  }
}
layout()
window.addEventListener('resize', layout)
function point(x, y) {
  const r = room.getBoundingClientRect()
  state.x = (x - r.left) / r.width
  state.y = (y - r.top) / r.height
  room.style.setProperty('--x', 100 * state.x + '%')
  room.style.setProperty('--y', 100 * state.y + '%')
  room.style.setProperty(
    '--paper',
    0.14 + 0.77 * Math.exp(-Math.hypot(state.x - 0.63, (state.y - 0.74) * 0.56) * 10),
  )
  $('#candle').style.transform = 'translate(' + x + 'px,' + y + 'px)'
}
office.addEventListener('pointermove', (e) => {
  if (state.night) point(e.clientX, e.clientY)
})
office.addEventListener('pointerdown', (e) => {
  if (state.night) point(e.clientX, e.clientY)
})
pan.addEventListener('scroll', () => {
  if (state.night) point(innerWidth / 2, innerHeight / 2)
})
function lights(e) {
  state.night = !state.night
  point(e.detail ? e.clientX : innerWidth / 2, e.detail ? e.clientY : innerHeight / 2)
  office.classList.toggle('night', state.night)
  const text = state.night ? 'Turn lights on' : 'Turn lights off'
  lightSwitch.setAttribute('aria-pressed', state.night)
  for (const button of [lightSwitch, $('.mobile .light')]) button.setAttribute('aria-label', text)
  $('#index .light').textContent = text
  menu(false)
}
document.querySelectorAll('.switch,.light').forEach((b) => (b.onclick = lights))
function menu(open) {
  $('#index').hidden = !open
  $('#menu').setAttribute('aria-expanded', open)
}
$('#menu').onclick = () => menu($('#index').hidden)
document.addEventListener('click', (e) => {
  if (!e.target.closest('#menu')) menu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!$('#index').hidden) {
      menu(false)
      $('#menu').focus()
    } else if (!inside.hidden) goHome()
    else if (state.night) lights(e)
  }
})

// Generate quiet filtered rain locally. No audio or tracking requests.
let audio
$('.sound').onclick = async function () {
  if (!audio) {
    audio = new AudioContext()
    const noise = audio.createBuffer(1, 6 * audio.sampleRate, audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.24
    const rain = audio.createBufferSource(),
      filter = audio.createBiquadFilter()
    filter.frequency.value = 1200
    rain.loop = true
    rain.buffer = noise
    rain.connect(filter).connect(audio.destination)
    rain.start()
    await audio.resume()
  } else if (audio.state === 'running') await audio.suspend()
  else await audio.resume()
  this.setAttribute('aria-pressed', audio.state === 'running')
}

const routes = {
  articles: [showArticles, '.desk'],
  blog: [showBlog, '.laptop'],
  blocks: [showBlocks, '.cabinet'],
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
  previous = a.closest('#index') ? $('#menu') : a
  history.pushState({ fromOffice: true }, '', a.hash)
  navigate()
})
async function navigate() {
  const key = location.hash.slice(1)
  const route = Object.hasOwn(routes, key) && routes[key]
  clearTimeout(transition)
  cleanup?.()
  cleanup = null
  office.inert = !!route
  office.classList.toggle('away', !!route)
  if (!route) {
    document.title = 'Harry Stevens — The Office'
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
  const target = $(selector + ' span')
  room.style.transformOrigin =
    target.parentElement.offsetLeft +
    target.offsetLeft +
    'px ' +
    (target.parentElement.offsetTop + target.offsetTop) +
    'px'
  document.title = target.textContent + ' — Harry Stevens'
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
