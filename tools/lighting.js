import { layouts } from '../office/layouts.js'
import { interior, stacks } from './interiors.js'
import sharp from 'sharp'
import { study } from './study.js'
import { drawers, W, H } from '../office/room.js'

// The illustration is the room with both lights on. Separate the fixed lamp's
// radiance from the room so moving lights never illuminate its reflection.
// Coordinates use the same projection as the model in office/room.js.
const saturate = (t) => Math.min(1, Math.max(0, t))
function soft(a, b, value) {
  const t = saturate((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t

const linear = Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2))

function exposures(data, { width, height }) {
  if (width !== W || height !== H)
    throw new Error('Study dimensions no longer match the room projection')
  const room = Buffer.from(data)
  const lamp = Buffer.alloc(data.length)
  for (let y = 310; y < 900; y++)
    for (let x = 100; x < 790; x++) {
      const i = (y * width + x) * 3
      const pool = (cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
      const wall = pool(448, 493, 108, 99)
      const glow = pool(441, 555, 169, 176)
      const desk = pool(437, 675, 186, 132)
      const glass = pool(452, 471, 79, 59)
      const bulb = soft(1.12, 0.91, ((x - 451) / 82) ** 2 + ((y - 487 + (x - 451) * 0.025) / 8) ** 2)
      const shade = soft(402, 426, y) * soft(497, 480, y) * soft(349, 375, x) * soft(535, 512, x)
      // The gold specular streak clips to white. Sample the same leather and
      // wooden moulding along the grain where their diffuse colour is intact.
      const shoulder = Math.min(382, 319 + Math.max(0, y - 669) * 2.85)
      const besideBust = soft(shoulder, shoulder + 32, x)
      const belowBust = soft(743, 753, y + Math.max(0, x - 242) * 0.18)
      const saucer = 1 - soft(0.93, 1.12, ((x - 471) / 60) ** 2 + ((y - 715) / 26) ** 2)
      const cup = soft(427, 436, x) * soft(526, 516, x) * soft(710, 699, y)
      const mat = soft(663, 674, y) * Math.max(besideBust, belowBust) * (1 - Math.max(saucer, cup))
      const streak = pool(414, 758, 101, 183) * soft(843, 826, y)
      const grainY = y >= 747 ? y : 747 + (y % 30)
      const sample = (width * grainY + x + 320) * 3
      const fade = soft(310, 409, y) * soft(900, 828, y) * soft(100, 202, x) * soft(790, 648, x)
      for (let channel = 0; channel < 3; channel++) {
        const warm = [1, 0.77, 0.42][channel]
        const exposure = 1 + (0.85 * glow + 1.6 * wall + 0.93 * desk) * warm
        let value = data[i + channel] / exposure
        value *= 1 - shade * glass * [0.91, 0.62, 0.2][channel]
        value = mix(value, data[i + channel] * [0.135, 0.14, 0.16][channel], bulb)
        const diffuse = data[sample + channel] * (y < 795 ? [0.75, 0.83, 0.95][channel] : 0.96)
        value = mix(value, Math.min(value, diffuse), mat * soft(0.025, 0.53, streak))
        room[i + channel] = Math.round(mix(data[i + channel], value, fade))
        const energy = linear[data[i + channel]] - linear[room[i + channel]]
        lamp[i + channel] = Math.round(255 * Math.pow(Math.max(0, energy), 1 / 2.2))
      }
    }
  // Remove the overhead light's painted shadows below each drawer pull.
  // The orb supplies its own shadow from the modelled brass handle.
  for (const [, , handle] of drawers) {
    for (let dy = 6; dy < 33; dy++) {
      for (let x = 1380; x < 1459; x++) {
        const coverage = soft(6, 11, dy) * soft(33, 22, dy) * soft(1380, 1393, x) * soft(1459, 1444, x)
        const row = (handle + dy) * width
        const i = (row + x) * 3
        const t = (x - 1380) / 79
        const side = Math.round(t * 36)
        for (let c = 0; c < 3; c++) {
          const metal = mix(data[(row + 1330 + side) * 3 + c], data[(row + 1455 + side) * 3 + c], t)
          room[i + c] = Math.round(mix(data[i + c], metal, coverage))
        }
      }
    }
  }
  return { room, lamp }
}

export async function bakeLighting() {
  const { desktop, background, info } = await study()
  const { width, height } = info
  const { room, lamp } = exposures(desktop, info)
  async function save(width, height, prefix, day, dark, glow) {
    await Promise.all(
      [
        ['study', day],
        ['unlit', dark],
        ['lamp', glow],
      ].map(([name, pixels]) =>
        sharp(pixels, { raw: { width, height, channels: 3 } })
          .webp({ quality: 91 })
          .toFile('dist/assets/' + prefix + name + '.webp'),
      ),
    )
  }
  await save(width, height, '', desktop, room, lamp)
  await stacks(desktop)
  await sharp(desktop, { raw: { width, height, channels: 3 } })
    .extract({ left: 1180, top: 407, width: 36, height: 62 })
    .webp({ lossless: true })
    .toFile('dist/assets/switch.webp')
  const { room: unlit } = exposures(background, info)
  for (const layout of layouts.filter((l) => l.table)) {
    const day = await interior(layout, background, true)
    const dark = await interior(layout, unlit, false)
    const glow = Buffer.alloc(day.length)
    for (let i = 0; i < day.length; i++) {
      glow[i] = Math.round(255 * Math.pow(Math.max(0, linear[day[i]] - linear[dark[i]]), 1 / 2.2))
    }
    await save(layout.width, layout.height, layout.id + '-', day, dark, glow)
  }
}
