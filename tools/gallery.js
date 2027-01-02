import sharp from 'sharp'
import { pictures, bust, globe } from '../office/gallery.js'
import { plaquePlacement, project } from '../office/layouts.js'

// Include the contact shadow around the 152 × 42 brass face.
export async function plaque(frame) {
  const [left, top, width, height] = project(plaquePlacement(frame), [-5, -4, 162, 54]).map(Math.round)
  const input = await sharp('office/assets/plaque.svg')
    .resize(width, height, { fit: 'fill' })
    .png()
    .toBuffer()
  return { input, left, top }
}

// The study uses a fixed orthographic camera. Bake the board's spherical
// projection into the same material used by the globe in the relit room.
async function wrapBoard(data, width) {
  const { data: board, info } = await sharp('office/assets/board.webp')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { x, y, r } = globe
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const i = ((y + dy) * width + x + dx) * 3
      const d = Math.hypot(dx, dy)
      if (d >= r) continue
      const u = (dx * 0.955 + dy * 0.296) / r
      const v = (dy * 0.955 - dx * 0.296) / r
      const z = Math.sqrt(Math.max(0, 1 - u * u - v * v))
      const longitude = Math.atan2(u, z)
      const latitude = Math.asin(v)
      const col = Math.floor(info.width * (0.56 + longitude / (2 * Math.PI)))
      const row = Math.floor(info.height * (0.5 + latitude / Math.PI))
      const j = (row * info.width + col) * 3
      const blend = Math.min(1, r - d)
      const light = 0.36 + 0.76 * Math.max(0, z * 0.8 - (dx / r) * 0.5 - (dy / r) * 0.42)
      const shine = Math.exp(-(((dx + 29) / 17) ** 2 + ((dy + 23) / 26) ** 2))
      for (let channel = 0; channel < 3; channel++) {
        const color =
          board[j + channel] * light * [1.07, 0.87, 0.66][channel] + shine * [52, 42, 25][channel]
        data[i + channel] = Math.min(255, Math.round(blend * color + (1 - blend) * data[i + channel]))
      }
    }
}

async function frame({ id, rect, border }) {
  const [left, top, width, height] = rect
  const w = width - border * 2,
    h = height - border * 2
  const print = sharp('office/assets/blocks/' + id + '.png')
  // Mount only the illustration, leaving the Boids controls out of the print.
  if (id.startsWith('6cd06')) print.extract({ left: 0, top: 0, width: 960, height: 415 })
  const art = await print
    .removeAlpha()
    .resize(w, h, { fit: id.startsWith('14346') ? 'cover' : 'fill' })
    .linear([0.89, 0.69, 0.46], [15, 9, 5])
    .png()
    .toBuffer()
  const moulding = await sharp('office/assets/study.png')
    .extract(
      width > 200
        ? { left: 587, top: 126, width: 436, height: 241 }
        : { left: 441, top: 280, width: 118, height: 91 },
    )
    .resize(width, height, { fit: 'fill' })
    .png()
    .toBuffer()
  const bevel = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect x="${border - 3}" y="${border - 3}" width="${w + 6}" height="${h + 6}" fill="#2b1307" stroke="#ac773b" />
    <rect x="${border - 1}" y="${border - 1}" width="${w + 2}" height="${h + 2}" fill="#c08943"/>
    </svg>`)
  const input = await sharp(moulding)
    .composite([{ input: bevel }, { input: art, top: border, left: border }])
    .png()
    .toBuffer()
  return { input, left, top }
}

export async function gallery(data, raw, project) {
  // Continue the green panels and their trim through the gaps between frames.
  for (let y = 113; y < 389; y++)
    for (let x = 575; x < 1038; x++) {
      const v = 18 + Math.abs(((y - 110) % 174) - 87)
      project(
        x,
        y,
        x,
        v,
        Math.min(1, (y - 113) / 9, (389 - y) / 9, (x - 575) / 10, (1038 - x) / 10),
        1 + (0.33 * (y - 113)) / 276,
      )
    }
  await wrapBoard(data, raw.width)
  // Expose the desktop and wall around Julian's shoulders. The left edge
  // of the lamp's base sits immediately behind the bust.
  for (let y = 588; y < 716; y++) {
    const left = y < 627 ? 216 : y < 650 ? 180 : 155
    const right = y < 613 ? 383 : y < 655 ? 402 : y < 696 ? 423 : 414
    for (let x = left; x < right; x++) {
      const fade = Math.min(
        1,
        (y - 588) / 6,
        (x - left) / 4,
        y < 655 ? 1 : (right - x) / (y < 696 ? 12 : 5),
      )
      const lamp = y >= 613 && (x >= 379 || (y > 627 && x >= Math.max(352, 380 - (y - 627) * 2.9)))
      if (lamp && y < 667 && y < 659 + (x - 352) * 0.32) {
        // Mirror the visible half of the foot. Follow its curved lower lip
        // inwards where the cup obscures the far end.
        const arc = y > 655 ? Math.max(0, 375 - x) * Math.min(1, (y - 655) / 4) : 0
        project(x, y, y > 654 ? Math.max(415, 804 - x - arc) : 804 - x, y + arc * 0.27, fade)
      } else if (y < 634) {
        if (x < 303) project(x, y, 143 + (x % 28), 630 + (y % 17), fade)
        else project(x, y, x, 588 - Math.abs(((y - 588) % 36) - 18), fade)
      } else if (x < 225 - (y - 635) * 1.32) {
        project(x, y, 144 + (x % 12), 646 + (y % 22), fade)
      } else if (x < 247) {
        // Continue the diagonal wooden rail behind the left shoulder.
        const row = 715 + (y % 18)
        project(x, y, x - (row - y) * 1.32, row, fade, 0.8)
      } else {
        // Extend the warm reflection across the leather, fading naturally
        // towards the curtain and into the shadow of the bust.
        const u = 418 + Math.abs((x % 24) - 12)
        const v = y > 694 ? 747 + y - 695 : 669 + Math.abs(y - 669)
        const light = Math.min(1, 0.25 + Math.max(0, x - 314) * 0.0075)
        project(x, y, u, v, fade, light)
        if (y < 657) {
          const wood = Math.min(1, (657 - y) / 9)
          project(x, y, 486 + Math.abs((x % 24) - 12), y, fade * wood, light + 0.22)
        }
        // Soften the edge of the reflection as the leather curves around the saucer.
        if (y > 688 && y <= 694) project(x, y, u, 747 + y - 689, (fade * (y - 688)) / 7, 0.95)
      }
    }
  }
  const frames = await Promise.all(pictures.map(frame))
  const shadows =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${raw.width}" height="${raw.height}">
    <defs>
      <filter id="soft"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <g fill="#040606" opacity=".85" filter="url(#soft)">
      ${pictures.map(({ rect: [x, y, w, h] }) => `<rect x="${x - 1}" y="${y + 6}" width="${w + 2}" height="${h}"/>`).join('')}
      <ellipse cx="261" cy="710" rx="120" ry="7"/>
    </g>
  </svg>`)
  const head = await sharp('office/assets/julian.webp').resize(bust.width, bust.height).png().toBuffer()
  return { layers: [{ input: shadows }, ...frames], statue: { input: head, left: bust.left, top: bust.top } }
}
