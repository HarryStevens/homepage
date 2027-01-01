import { panes } from './window.js'

// Reuse soft sprites instead of blurring a full window on every frame.
function sprite(stops) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 48
  const ctx = canvas.getContext('2d')
  const fill = ctx.createRadialGradient(24, 24, 0, 24, 24, 24)
  for (const [stop, color] of stops) fill.addColorStop(stop, color)
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 48, 48)
  return canvas
}

function snowfall(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.translate(0, -93)
  ctx.clip(new Path2D(panes))
  const flake = sprite([
    [0, 'white'],
    [0.31, '#effaff'],
    [0.52, '#d9eeff55'],
    [1, '#c3e0ff00'],
  ])
  // The larger, closer flakes fall more quickly, as in the Snow block.
  const flakes = Array.from({ length: 178 }, () => ({
    x: Math.random() * 330,
    y: Math.random() * 430,
    radius: 1.2 + Math.random() ** 2 * 4.2,
    drift: Math.random() * 7,
    phase: Math.random() * Math.PI * 2,
  }))
  return (time) => {
    ctx.clearRect(0, 93, 300, 464)
    for (const { x, y, radius: r, drift, phase } of flakes) {
      const v = 133 + ((y + time * (11 + r * 8)) % 430)
      const u = ((x + time * drift) % 330) - 15 + 7 * Math.sin(time * 0.84 + phase)
      const fade = Math.min(1, (v - 133) / 83, (563 - v) / 16)
      ctx.globalAlpha = fade * (0.34 + 0.094 * r + 0.1 * Math.cos(phase + time * 1.5))
      ctx.drawImage(flake, u - r, v - r, r * 2, r * 2)
    }
  }
}

function steam(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  const mist = sprite([
    [0, '#fff6ec'],
    [0.48, '#fff3dd80'],
    [1, '#fff3dd00'],
  ])
  // Follow parcels of warm air from three points on the surface. Each curl
  // travels up with its parcel, widening and dissipating as it cools.
  return (time) => {
    ctx.clearRect(0, 0, 100, 130)
    for (let strand = 0; strand < 3; strand++) {
      for (let h = 0; h < 116; h += 1.5) {
        const age = h / 116
        const born = time - h / (33 + strand * 4)
        const phase = born * 2.8 + strand * 1.3
        const width = 3 + age * 13
        const x =
          44 +
          strand * 6 +
          age * 11 * Math.sin(1.4 * born) +
          (1 + age * 8) * Math.sin(phase) +
          (1 + age * 5) * Math.sin(phase * 1.72 + age * 4)
        const y = 128 - h
        ctx.globalAlpha =
          0.105 * Math.min(1, h / 12) * (1 - age) ** 1.85 * (0.85 + 0.3 * Math.cos(phase * 0.94))
        ctx.drawImage(mist, x - width, y - width * 1.4, width * 2, width * 2.8)
      }
    }
  }
}

export function animate(snow, vapor, state, reduced) {
  const drawSnow = snowfall(snow)
  const drawSteam = steam(vapor)
  let pending,
    last = 0
  function frame(ms) {
    if (!state.reduced) pending = requestAnimationFrame(frame)
    if (last && (!state.active || document.hidden || ms - last < 32)) return
    last = ms
    drawSnow(ms / 1000)
    drawSteam(ms / 1000)
  }
  reduced.addEventListener('change', () => {
    cancelAnimationFrame(pending)
    state.reduced = reduced.matches
    if (!state.reduced) pending = requestAnimationFrame(frame)
  })
  frame(0)
}
