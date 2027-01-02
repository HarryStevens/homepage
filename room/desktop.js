const start = document.querySelector('#start')
const programs = document.querySelector('#programs')
const links = [...programs.querySelectorAll('a, button')]

// Keep native Tab, Escape and outside-click handling from the popover.
start.addEventListener('keydown', (event) => {
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  programs.showPopover()
  links.at(event.key === 'ArrowUp' ? -1 : 0).focus()
})
programs.addEventListener('keydown', (event) => {
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  const step = event.key === 'ArrowUp' ? -1 : 1
  links.at((links.indexOf(event.target) + step) % links.length).focus()
})
programs.addEventListener('click', () => programs.hidePopover())

const time = document.querySelector('time')
const hour = document.querySelector('#hour')
const minute = document.querySelector('#minute')
let timer
function setClock() {
  const now = new Date()
  time.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  time.dateTime = now.toISOString()
  time.title = now.toLocaleDateString([], { dateStyle: 'full' })
  hour.setAttribute('transform', `rotate(${(now.getHours() % 12) * 30 + now.getMinutes() / 2})`)
  minute.setAttribute('transform', `rotate(${now.getMinutes() * 6})`)
  clearTimeout(timer)
  timer = setTimeout(setClock, 60000 - (now.getTime() % 60000))
}
setClock()
document.addEventListener('visibilitychange', setClock)
