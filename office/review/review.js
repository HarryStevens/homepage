import { layoutFor } from '../layouts.js'

const presets = [
  ['Phone', 390, 844],
  ['Portrait', 768, 1024],
  ['Square', 900, 900],
  ['Landscape', 1024, 768],
  ['Desktop', 1440, 900],
  ['Ultrawide', 2560, 1080],
]
const $ = (selector) => document.querySelector(selector)
const gallery = $('#gallery')
const inspect = $('#inspect')
const form = $('form')
const preview = $('#preview')
function fit(box) {
  const frame = box.firstElementChild
  if (!frame || !box.clientWidth) return
  const scale = Math.min(box.clientWidth / frame.width, box.clientHeight / frame.height)
  frame.style.transform = 'translate(-50%, -50%) scale(' + scale + ')'
  if (box === preview) $('output').value = Math.round(scale * 100) + '%'
}
const sizes = new ResizeObserver((entries) => {
  for (const entry of entries) fit(entry.target)
})
function mount(box, title, width, height, still) {
  // Resize in place so a lighting setting survives rotation. The surrounding
  // box can stay exactly the same size, so also fit the frame immediately.
  const current = box.firstElementChild
  const frame = current?.contentDocument?.querySelector('#room')
    ? current
    : document.createElement('iframe')
  frame.title = title
  frame.width = width
  frame.height = height
  if (frame !== current) {
    frame.src = still ? '/?still' : '/'
    if (still) frame.inert = true
    box.replaceChildren(frame)
    sizes.observe(box)
  }
  fit(box)
}

function select(width, height) {
  location.hash = width + 'x' + height
}
for (const [name, w, h] of presets) {
  const card = document.createElement('button')
  card.className = 'card'
  card.innerHTML = `<span class="art"></span><span class="caption"><b>${name}</b> ${w} × ${h}</span>`
  card.onclick = () => select(w, h)
  gallery.append(card)
  const item = document.createElement('button')
  item.textContent = name
  item.onclick = card.onclick
  item.dataset.layout = layoutFor(w, h).id
  $('nav').append(item)
}
function render() {
  const [, w, h] = location.hash.match(/^#(\d{3,4})x(\d{3,4})$/) || []
  const active = [w, h].every((value) => value >= 280 && value <= 5120)
  gallery.hidden = $('#overview').hidden = active
  inspect.hidden = $('#all').hidden = !active
  if (!active) {
    preview.replaceChildren()
    presets.forEach(([name, width, height], i) => {
      const box = gallery.children[i].firstElementChild
      if (!box.firstElementChild) mount(box, name, width, height, true)
    })
    return
  }
  form.elements.width.value = w
  form.elements.height.value = h
  for (const button of $('nav').children) {
    button.setAttribute('aria-pressed', button.dataset.layout === layoutFor(w, h).id)
  }
  mount(preview, 'Interactive office', w, h, false)
}
form.onsubmit = (event) => {
  event.preventDefault()
  select(form.elements.width.valueAsNumber, form.elements.height.valueAsNumber)
}
$('#rotate').onclick = () => {
  if (form.reportValidity())
    select(form.elements.height.valueAsNumber, form.elements.width.valueAsNumber)
}
$('#all').onclick = () => {
  location.hash = ''
}
window.addEventListener('hashchange', render)
render()
