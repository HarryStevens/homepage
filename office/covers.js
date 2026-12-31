// Small, original moving illustrations for the 15 file cards. The live
// experiments themselves remain at their original Blocks URLs.
export function drawCover(canvas, index) {
  const c = canvas.getContext('2d')
  const { sin, cos, PI } = Math
  const colors = ['#ff8266', '#79d5c8', '#dfb965', '#fce8b2', '#9dbde3']
  function dot(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, 2 * PI)
    c.fill()
  }
  function line(x, y, u, v, color) {
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function art(t) {
    c.fillStyle = '#142433'
    c.fillRect(0, 0, 800, 360)
    c.lineWidth = 2
    for (let i = 0; i < 120; i++) {
      const col = colors[i % 5],
        a = (i * 2 * PI) / 120,
        b = t + i * 0.126,
        x = i * 6.7
      switch (index) {
        case 0: {
          const r = 120 + 30 * cos(5 * a + t)
          const u = 400 + r * sin(a),
            v = 180 + r * cos(a)
          line(u, v, 400 + 280 * cos(a * 6 + t), 180 + 136 * sin(a * 3 + t), col + '75')
          dot(u, v, 3, col)
          break
        }
        case 1:
        case 8: {
          const y = 180 + 115 * sin(b) * (index === 1 ? cos(x * 0.012 + t) : 1)
          line(x, index === 1 ? 0 : 180, x, y, col + '66')
          dot(x, y, 5, col)
          break
        }
        case 2:
        case 4: {
          const u = (i * 127 + t * (index === 2 ? 80 : 9)) % 800,
            v =
              index === 2
                ? 180 + 88 * sin(u * 0.012 + t) + 60 * cos(i * i)
                : (i * 83 + t * ((i % 60) + 18)) % 360
          if (index === 4) dot(u, v, 1 + (i % 4), '#ceeafe')
          else {
            line(u - 10, v - 5, u, v, col)
            line(u - 10, v + 5, u, v, col)
          }
          break
        }
        case 3:
        case 6:
          dot(
            (x + t * 43) % 800,
            index === 3 ? 325 - Math.abs(sin(i + t)) * 290 : 177 + 100 * sin(3 * a) + 48 * cos(b),
            index === 3 ? 4 + (i % 17) : 9,
            col + 'c0',
          )
          break
        case 5:
        case 7: {
          const theta = b * 2,
            phi = PI * (i / 120 - 0.5)
          dot(400 + 142 * cos(phi) * sin(theta), 180 + 142 * sin(phi), 6 + 5 * cos(theta), col)
          break
        }
        case 9:
        case 10:
        case 11:
          c.save()
          c.translate(38 + (i % 15) * 52, 34 + Math.floor(i / 15) * 42)
          c.rotate(index === 11 ? 0 : sin(t + a * 4) * (index === 9 ? 0.7 : 1.6))
          c.fillStyle = index === 11 ? 'hsl(' + (i * 2 + t * 60) + ',70%,60%)' : col
          c.fillRect(-15, -15, 30, 30)
          c.restore()
          break
        case 12:
          line(
            x,
            300 - i * 0.95 + 30 * sin(a * 4 + t),
            x,
            240 - i * 1.5 + 33 * cos(a * 5 + t),
            colors[2],
          )
          break
        case 13:
          if (i % 2 === 0)
            line(
              400 + 137 * sin(a),
              180 + 137 * cos(a),
              400 + 149 * sin(a),
              180 + 149 * cos(a),
              i % 10 ? '#889' : '#fff',
            )
          break
        case 14:
          if (i < 3)
            dot(
              400,
              75 + i * 105,
              42,
              i === Math.floor(t) % 3 ? ['#fc5846', '#f9d26c', '#2c9'][i] : '#314358',
            )
      }
    }
    if (index === 13) {
      c.lineWidth = 6
      line(400, 180, 337, 124, colors[3])
      line(400, 180, 494, 104, colors[3])
      c.lineWidth = 2
      line(400, 180, 400 + 130 * sin(t), 180 - 130 * cos(t), colors[0])
    }
  }
  let id,
    last = -100
  function tick(ms) {
    if (ms - last >= 48) {
      art(ms / 1000)
      last = ms
    }
    id = requestAnimationFrame(tick)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) art(2)
  else tick(0)
  return () => cancelAnimationFrame(id)
}
