// Like the self-rotating analog clock block, the scale moves under one
// stationary pointer. Each number counter-rotates to stay upright.
export function startClock(clock, tower) {
  const hour = tower.querySelector('.hour')
  const minute = tower.querySelector('.minute')
  const dial = clock.querySelector('.dial')
  const half = clock.querySelector('.half')
  const numbers = []
  const svg = (type) => document.createElementNS('http://www.w3.org/2000/svg', type)
  for (let i = 0; i < 144; i++) {
    const tick = svg('path')
    tick.setAttribute('d', i % 12 ? 'M0 -29v1.6' : 'M0 -29v3.7')
    tick.setAttribute('transform', 'rotate(' + i * 2.5 + ')')
    dial.append(tick)
    if (i % 12) continue
    tick.setAttribute('stroke-width', 1.1)
    const number = svg('text')
    number.textContent = i / 12 || 12
    number.setAttribute('y', 2.65)
    dial.append(number)
    numbers.push(number)
  }
  let timer
  function update() {
    clearTimeout(timer)
    const now = new Date()
    const angle = (now.getHours() % 12) * 30 + now.getMinutes() / 2 + now.getSeconds() / 120
    hour.setAttribute('transform', `rotate(${angle})`)
    minute.setAttribute('transform', `rotate(${now.getMinutes() * 6 + now.getSeconds() / 10})`)
    dial.setAttribute('transform', `rotate(${-angle})`)
    numbers.forEach((number, i) => {
      const a = i * 30
      number.setAttribute('transform', `rotate(${a}) translate(0 -20.5) rotate(${angle - a})`)
    })
    half.textContent = now.getHours() < 12 ? 'AM' : 'PM'
    clock.setAttribute('aria-label', 'Local time ' + now.toLocaleTimeString())
    timer = setTimeout(update, 1000 - now.getMilliseconds())
  }
  document.addEventListener('visibilitychange', update)
  update()
}
