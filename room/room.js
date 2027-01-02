window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload()
})

const password = document.querySelector('#password')
const error = document.querySelector('#error')
if (password) {
  const keys = document.querySelector('.keys')
  const reveal = document.querySelector('#reveal')
  keys.hidden = reveal.hidden = false
  const pointer = matchMedia('(pointer: fine)')
  if (pointer.matches) password.focus()
  password.form.addEventListener('submit', () => (password.type = 'password'))

  reveal.addEventListener('click', () => {
    const show = password.type === 'password'
    password.type = show ? 'text' : 'password'
    reveal.setAttribute('aria-pressed', String(show))
  })
  password.addEventListener('input', () => (error.textContent = ''))

  // Keep the native field (including its selection and password manager) as the
  // only source of truth. Tapping numbers shouldn't summon a phone keyboard.
  keys.addEventListener('click', (event) => {
    const key = event.target.closest('button')
    if (!key) return
    const start = password.selectionStart
    const end = password.selectionEnd
    if (key.id === 'clear') password.value = ''
    else if (key.id === 'erase') {
      const last = Array.from(password.value.slice(0, start)).at(-1)
      password.setRangeText('', start === end ? start - (last?.length || 0) : start, end, 'end')
    } else password.setRangeText(key.textContent, start, end, 'end')
    password.dispatchEvent(new Event('input', { bubbles: true }))
    password.scrollLeft = password.scrollWidth
    if (event.detail && pointer.matches) password.focus()
  })
} else {
  const exit = document.querySelector('#exit')
  const room = document.querySelector('main')
  const scene = room.querySelector('.scene')

  // Decode the same background CSS selected for this viewport. Rotation can
  // change the painting while the first request is still in flight.
  async function revealScene() {
    const background = getComputedStyle(scene).backgroundImage
    const image = new Image()
    try {
      const [, url] = background.match(/^url\("(.+)"\)$/)
      image.src = url
      await image.decode()
    } catch {
      // Keep the laptop accessible even on a failed image request.
    }
    if (getComputedStyle(scene).backgroundImage !== background) return revealScene()
    document.body.classList.remove('loading')
  }
  if (scene) revealScene()

  exit.addEventListener('click', async () => {
    exit.disabled = true
    error.textContent = ''
    room.inert = true
    try {
      const response = await fetch('/?action=logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!response.ok && response.status !== 401) throw Error()
    } catch {
      room.inert = false
      error.textContent = 'Could not lock the room. Try again.'
      exit.disabled = false
      return
    }

    const office = exit.dataset.office
    if (!scene || matchMedia('(prefers-reduced-motion: reduce)').matches) return location.replace(office)
    // Logout is complete. A slow office or an interrupted animation must
    // never strand the visitor on a locked page.
    try {
      await retreat(office)
    } finally {
      location.replace(office + '#office')
    }
  })

  async function retreat(office) {
    // The office lives on another origin. Render its responsive, still view
    // behind the doorway until the top-level page can take over.
    const frame = document.createElement('iframe')
    frame.inert = true
    frame.title = 'Office'
    frame.src = office + '?still#office'
    const ready = new Promise((resolve) => {
      const timer = setTimeout(() => finish(false), 2500)
      function finish(loaded) {
        clearTimeout(timer)
        window.removeEventListener('message', onMessage)
        resolve(loaded)
      }
      function onMessage(event) {
        if (
          event.source === frame.contentWindow &&
          event.origin === new URL(office).origin &&
          event.data === 'office-ready'
        )
          finish(true)
      }
      window.addEventListener('message', onMessage)
    })
    document.body.prepend(frame)
    document.body.classList.remove('entering')
    document.body.classList.add('leaving')
    const [loaded] = await Promise.all([ready, new Promise((resolve) => setTimeout(resolve, 760))])
    if (loaded) {
      await room.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 650,
        easing: 'ease-in-out',
        fill: 'forwards',
      }).finished
    }
  }
}
