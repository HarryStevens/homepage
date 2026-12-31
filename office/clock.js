// Read the viewer's clock on every tick, including after sleep or a timezone change.
export function startClock(clock) {
  const dial = clock.querySelector('.dial')
  const hands = ['hour', 'minute', 'second'].map((name) => clock.querySelector('.' + name))
  const numerals = ['XII', 'III', 'VI', 'IX']
  const svg = (type) => document.createElementNS('http://www.w3.org/2000/svg', type)
  for (let i = 0; i < 60; i++) {
    const tick = svg('path')
    tick.setAttribute('d', i % 5 ? 'M0 -28v1' : 'M0 -29v2.5')
    tick.setAttribute('transform', 'rotate(' + i * 6 + ')')
    dial.append(tick)
    if (i % 15) continue
    const number = svg('text')
    const angle = (i * Math.PI) / 30
    number.setAttribute('x', 21.2 * Math.sin(angle))
    number.setAttribute('y', 2.65 - 21.2 * Math.cos(angle))
    number.textContent = numerals[i / 15]
    dial.append(number)
  }
  let timer
  function update() {
    clearTimeout(timer)
    const now = new Date()
    const seconds = now.getSeconds()
    const minutes = now.getMinutes() + seconds / 60
    const hours = (now.getHours() % 12) + minutes / 60
    const angles = [hours * 30, minutes * 6, seconds * 6]
    hands.forEach((hand, i) => hand.setAttribute('transform', 'rotate(' + angles[i] + ')'))
    clock.setAttribute('aria-label', 'Local time ' + now.toLocaleTimeString())
    timer = setTimeout(update, 1000 - now.getMilliseconds())
  }
  document.addEventListener('visibilitychange', update)
  update()
}
