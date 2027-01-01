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
  exit.addEventListener('click', async () => {
    exit.disabled = true
    try {
      const response = await fetch('/?action=logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!response.ok && response.status !== 401) throw Error()
      location.replace(exit.dataset.office)
    } catch {
      error.textContent = 'Could not lock the room. Try again.'
      exit.disabled = false
    }
  })
}
