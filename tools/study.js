import { gallery, plaque } from './gallery.js'
import { studyFrame } from '../office/layouts.js'
import sharp from 'sharp'
import { panes } from '../office/window.js'

// Prepare one projection for both the daylight and the WebGL materials.
// Extend the original wood grain where the animated elements replace
// painted details. Coordinates refer to the fixed camera in room.js.
export async function study() {
  const { data, info: raw } = await sharp('office/assets/study.png')
    // Restore the globe rim and drawer edges behind the old trailing vines
    // before wrapping the board and projecting the cabinet into each layout.
    .composite([{ input: 'office/assets/boxes.webp', left: 1372, top: 140 }])
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const source = Buffer.from(data)
  function project(x, y, u, v, opacity = 1, light = 1) {
    const i = (y * raw.width + x) * 3
    const j = (Math.round(v) * raw.width + Math.round(u)) * 3
    for (let c = 0; c < 3; c++)
      data[i + c] = Math.round(data[i + c] * (1 - opacity) + source[j + c] * light * opacity)
  }

  // Return the bottom rail behind the brass switch, mitre the corner,
  // and expose the uninterrupted wall below it.
  for (let y = 448; y < 500; y++) {
    for (let x = 1165; x < 1257; x++) {
      if (y >= 471 && x >= 1226) {
        project(x, y, 1218 + ((x - 1226) % 10), y, Math.min(1, (x - 1226) / 4, (1257 - x) / 5))
      } else if (y < 471 && x <= 782 + y && (x < 1178 || x >= 1218)) {
        const shadow = Math.max(0, 1 - Math.abs(x - 1198) / 32)
        project(x, y, 1090 + ((x - 1165) % 61), y, 1, 1 - shadow)
      }
    }
  }

  // Extend the leather below the keyboard over the pen and its shadow.
  for (let x = 938; x < 1094; x++) {
    const top = 742 + (x - 938) * 0.12
    for (let y = Math.ceil(top); y < 784; y++) {
      const opacity = Math.min(1, (x - 938) / 7, (1094 - x) / 4, (y - top) / 4, (784 - y) / 4)
      project(x, y, x - 180, y, opacity, 1 - (x - 938) / 300)
    }
  }

  // Clear the static plume while preserving the rim and lamp base.
  for (let y = 568; y < 668; y++) {
    const left = y < 628 ? 445 : 452
    for (let x = left; x < 493; x++) {
      const opacity = Math.min(1, (x - left) / 5, (493 - x) / 6, (y - 568) / 10)
      project(x, y, 486 + Math.abs((x % 24) - 12), y, opacity)
    }
  }
  // Continue the window sill and wainscot behind the new planter.
  for (let x = 0; x < 220; x++) {
    const u = 225 + Math.abs((x % 90) - 45)
    for (let y = 418; y < 653; y++) {
      const row = y - (u - x) * 0.074
      if (y < 534 + (280 - x) * 0.074) {
        if ((x > 83 && x < 96) || (x >= 181 && x < 193)) project(x, y, x, 396 + (y % 22))
      } else if (row < 592) {
        project(x, y, u, row, Math.min(1, (220 - x) / 9), 0.64 + (0.36 * x) / 220)
      } else if (x < 185 || y < 627 || (y < 646 && x < 190)) {
        project(x, y, 138 + (x % 31), 630 + (y % 17))
      }
    }
  }
  // The near edge of the round side table curves beneath the brass pot.
  for (let x = 0; x < 113; x++) {
    const curve = ((x - 56) / 20) ** 2
    const shade = 1 - 0.88 * Math.exp(-(((x - 92) / 30) ** 2))
    for (let y = 646; y < 679; y++) {
      if (y >= 667 - curve)
        project(x, y, 104 + x * 0.08, y - 6 + curve, Math.min(1, (113 - x) / 12), 0.65)
      else
        project(
          x,
          y,
          105 + Math.abs((x % 28) - 14),
          650 + (y - 646) * 0.47,
          Math.min(1, (113 - x) / 8),
          shade,
        )
    }
  }
  for (let y = 679; y <= 716; y++) for (let x = 18; x < 43; x++) project(x, y, 15, y)
  for (let y = 645; y < 658; y++) for (let x = 181; x < 190; x++) project(x, y, 173, y)

  const sky = await sharp('office/assets/london.webp').resize(300, 464).png().toBuffer()
  const mask =
    Buffer.from(`<svg width="300" height="464" viewBox="0 93 300 464" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="shade" x2=".18" y2="1">
      <stop stop-color="white" stop-opacity="0"/><stop offset=".23" stop-color="white"/>
    </linearGradient></defs>
    <path d="${panes}" fill="url(#shade)"/></svg>`)
  const glass = await sharp(sky)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
  // Compact rooms place Julian elsewhere. Keep the window intact behind him.
  const { layers, statue } = await gallery(data, raw, project)
  const render = (objects) =>
    sharp(data, { raw })
      .composite([
        { input: glass, left: 0, top: 93 },
        { input: 'office/assets/art-cup.webp', left: 489, top: 500 },
        ...objects,
      ])
      .removeAlpha()
      .raw()
      .toBuffer()
  const background = await render(layers)
  // Lift the original frame with its shadow. Continue the vertical panel trim
  // through the exposed strip using the bare wall just above the light switch.
  for (let y = 70; y < 402; y++) {
    const v = y - studyFrame.y
    for (let x = 1039; x < 1240; x++) {
      const fade = Math.min(1, (x - 1039) / 10, (1240 - x) / 10, (y - 70) / 12, (402 - y) / 8)
      project(x, y, x, v < 401 ? v : 400 - Math.abs(((v - 401) % 24) - 12), fade)
    }
  }
  const desktop = await render([...layers, statue, await plaque(studyFrame)])
  return { desktop, background, info: raw }
}
