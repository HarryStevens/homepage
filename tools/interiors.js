// Rehang the study's own paintings and furnish the narrower rooms at build
// time. Only the exposures for the active layout are needed in the browser.
import sharp from 'sharp'
import { plaque } from './gallery.js'
import { bust, pictures } from '../office/gallery.js'
import {
  doorBounds,
  doorNotch,
  picturePlacement,
  project,
  railY,
  shelfRails,
} from '../office/layouts.js'

const mirror = (x, length) => Math.abs(((x + length) % (2 * length)) - length)
const frame =
  'M1055 139H1110Q1126 125 1130 132Q1139 107 1148 132Q1154 126 1168 139H1222V375H1151L1139 381L1127 375H1055Z'
const laptop =
  'M632 660L637 496Q637 486 647 486L893 485Q903 485 904 496L909 660L935 727Q936 737 924 737H616Q604 737 605 727Z'
const papers =
  'M933 665L940 664L937 659L1077 643L1079 641L1087 642L1094 640L1097 643L1102 642L1115 664L1122 664L1129 658L1232 680L1207 788L1092 766L1096 754L1072 756L1036 748L997 752L992 742L974 737Z'
const clock = 'M610 494V463Q639 457 639 419A40 38 0 0 1 720 419Q722 456 751 462V485H645Q638 485 637 494Z'
const lamp = `M338 457L347 454Q355 438 368 439Q373 418 404 401Q403 391 415 390Q435 393 421 407L408 406Q384 418 375 437Q385 415 417 415L477 417Q516 418 527 461L534 486Q527 495 413 496V508Q426 516 411 535V602Q416 610 423 616L426 627Q456 631 452 647V657Q407 676 353 657V644Q352 632 381 628Q379 623 385 611L393 601V535Q377 524 390 511Q350 507 343 471L337 468Z
  M350 469Q355 497 392 506V495L365 489V470Z
  M464 494H467V554A5 5 0 1 1 464 554Z
  M435 669Q472 650 507 668L507 675C533 662 525 692 507 696Q552 704 508 723Q467 741 419 716Q400 703 440 694Z
  M506 679L501 695Q530 676 506 679Z
  M506 601Q502 597 510 596L497 556L496 536L506 553L522 600H523L524 563L525 536Q519 527 525 519Q531 513 532 507Q538 527 532 536V596L545 555Q547 550 551 551L561 554Q565 555 563 560L550 596Q556 598 551 602V659Q551 666 529 665Q504 665 505 659Z`

// Stagger overlapping strips from the leather below the keyboard. Vary the
// offset per strip so the same marks don't line up in columns or diagonals.
const leatherX = (x, strip) => 611 + ((x + strip * (199 + strip * 23)) % 270)
const leatherOverlap = 14

// Carry whole rows of bindings up from lower shelves. Measure vertically
// from each rail to keep the spines upright as the shelf angle changes.
// Stop in the shadow above the books, before reaching the next rail.
const [extension, topRail, secondRail, thirdRail, fourthRail] = shelfRails
function upperShelves(u, v, ledge) {
  const upper = railY(extension, u)
  const exposure = 0.78 * Math.exp((v - ledge) / 285)
  if (v < upper) {
    u = 1561 + (u - 1556) * 0.95
    const base = railY(thirdRail, u) - 2
    const shadow = railY(secondRail, u) + 24
    return [u, Math.max(shadow, base - (upper - v)), exposure]
  }
  // Reuse the original lip and its dark underside between the two rows.
  if (v < upper + 23) return [u, ledge + (v - upper), exposure]
  u = 1557 + (u - 1556) * 0.94
  const base = railY(fourthRail, u) - 4
  const shadow = railY(thirdRail, u) + 23
  return [u, Math.max(shadow, base - (ledge - v) / 0.78), exposure]
}

function shell(layout, pixels, lit) {
  const { width, height, table, shelf, edge, window, cabinet, lamp } = layout
  const data = Buffer.alloc(width * height * 3)
  const [lx, ly] = project(lamp, [428, 536, 0, 0])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let u,
        v,
        nextSource,
        blend = 0,
        exposure = 1
      if (y >= edge) {
        // Carved lip and drawer fronts, centred on the middle drawer.
        u = 691 + (x - width / 2) * Math.min(1, 1270 / width)
        v = Math.min(940, 793 + y - edge)
        exposure = Math.exp(-Math.max(0, y - edge - 85) / 48)
      } else if (y >= table) {
        const front = edge - y
        if (y < table + 13) {
          u = 915 + mirror(x, 130)
          v = 634 + Math.min(y - table, 6)
        } else if (front < 16) {
          u = 588 + mirror(x, 326)
          v = 793 - front
        } else {
          const row = (front - 16) % leatherOverlap
          const strip = Math.floor((front - 16) / leatherOverlap)
          u = leatherX(x, strip)
          v = 762 - row
          nextSource = 3 * ((v + leatherOverlap) * 1672 + leatherX(x, strip + 1))
          blend = row / leatherOverlap
        }
        exposure = 0.83 + 0.16 * Math.sin((Math.PI * x) / width)
      } else if (x >= cabinet.x + 1256 * cabinet.scale) {
        u = (x - cabinet.x) / cabinet.scale
        v = (y - cabinet.y) / cabinet.scale
        if (u > 1575) u = 1575 + ((u - 1575) * 96) / ((width - cabinet.x) / cabinet.scale - 1575)
        if (u >= 1556) {
          const ledge = railY(topRail, u)
          if (v < ledge) {
            ;[u, v, exposure] = upperShelves(u, v, ledge)
            // Blend adjacent scan lines along the diagonal gilding.
            blend = v - Math.floor(v)
            v = Math.floor(v)
            nextSource = 3 * ((v + 1) * 1672 + Math.round(u))
          }
        } else if (u >= 1480 && v < 74) {
          // Continue the vertical walnut grain without repeating the cornice.
          exposure = Math.exp((v - 74) / 460)
          v = 74 + mirror(74 - v, 120)
        } else if (v < 0) v = mirror(-v, 90)
        // Continue the left side of the filing cabinet behind the new desk.
        if (v > 693 && u < 1390) {
          if (u < 1316) v = 581 + mirror(v, 78)
          else if (u < 1321) v = 648
          else u = 1334 + mirror(u, 35)
        }
      } else if (x < window.x + 405 * window.scale && y < shelf + 24) {
        u = (x - window.x) / window.scale
        v = (y - window.y) / window.scale
        if (v < 0) v = mirror(-v, 60)
        // Reflect the fabric vertically to keep the folds aligned below the tieback.
        if (v > 387 && u > 344) {
          v = 387 - mirror(v - 387, 26)
        } else if (v >= 451 && u > 336) {
          // Cover the lamp fitting beside the tassel with shadow from beneath it.
          u = 336 - mirror(u - 336, 4)
          v = 466 + mirror(v - 451, 34)
        }
      } else if (y < shelf) {
        u = 600 + ((x + 96) % 640)
        v = 6 + mirror(y, 84)
        exposure = 1.19 + (y / shelf) * 0.48
      } else {
        u = 915 + mirror(x, 323)
        v = y < shelf + 55 ? 494 + y - shelf : 551 + mirror(y, 79)
      }
      const source = 3 * (Math.round(v) * 1672 + Math.round(u))
      const dest = 3 * (y * width + x)
      // Warm pool under the shade, with a longer reflection on the leather.
      const dx = (x - lx) / (lamp.scale * (y < table ? 161 : 116))
      const dy = y < table ? (y - ly) / 153 : (y - table) / (edge - table)
      const glow = lit && y < edge ? Math.exp(-dx * dx - dy * dy) : 0
      for (let c = 0; c < 3; c++) {
        const warmth = glow * [1, 0.58, 0.16][c]
        let colour = pixels[source + c]
        if (blend) colour += blend * (pixels[nextSource + c] - colour)
        data[dest + c] = Math.min(255, colour * (exposure + 2 * warmth) + 39 * warmth)
      }
    }
  }
  return data
}

const svg = (w, h, body, x = 0, y = 0) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`,
  )

export async function interior(layout, pixels, lit) {
  const { width, height } = layout
  const shadows = []
  const layers = []
  function place(transform, rect, path, floor = false, input) {
    const [x, y, w, h] = rect
    const [left, top, sw, sh] = project(transform, rect).map(Math.round)
    if (transform === layout.clock && path) {
      shadows.push(
        `<path d="${path}" transform="translate(${transform.x + 4} ${transform.y + 5}) scale(${transform.scale})"/>`,
      )
    } else if (transform === layout.lamp) {
      // The lamp, pencil holder and saucer each touch the desk separately.
      shadows.push(`<g transform="translate(${transform.x} ${transform.y}) scale(${transform.scale})">
        <ellipse cx="402" cy="656" rx="52" ry="12"/>
        <ellipse cx="529" cy="660" rx="26" ry="8"/>
        <ellipse cx="471" cy="724" rx="60" ry="12"/>
      </g>`)
    } else if (floor) {
      shadows.push(`<ellipse cx="${left + sw * 0.51}" cy="${top + sh - 8}" rx="${sw / 2}" ry="12"/>`)
    } else {
      shadows.push(`<rect x="${left}" y="${top + 6}" width="${sw + 3}" height="${sh}"/>`)
    }
    const layer = async () => {
      let paint =
        input ||
        sharp(pixels, { raw: { width: 1672, height: 941, channels: 3 } }).extract({
          left: x,
          top: y,
          width: w,
          height: h,
        })
      if (path) {
        const mask = svg(w, h, `<path d="${path}" fill-rule="evenodd"/>`, x, y)
        const piece = await paint
          .composite([{ input: mask, blend: 'dest-in' }])
          .png()
          .toBuffer()
        paint = sharp(piece)
      }
      return { input: await paint.resize(sw, sh, { fit: 'fill' }).png().toBuffer(), left, top }
    }
    layers.push(layer())
  }
  pictures.forEach(({ rect }, i) => {
    const transform = picturePlacement(layout, rect, i)
    if (transform) place(transform, rect)
  })
  place(layout.frame, [1054, 119, 169, 262], frame)
  layers.push(plaque(layout.frame))
  place(layout.switch, [1179, 406, 38, 64])
  if (layout.id !== 'phone') {
    // Reconstruct the spines hidden by the original green shade.
    place(layout.clock, [532, 397, 80, 97])
  }
  const plinth = sharp(pixels, { raw: { width: 1672, height: 941, channels: 3 } })
    .extract({ left: 612, top: 477, width: 21, height: 17 })
    .png()
  place(layout.clock, [611, 477, 139, 17], null, false, sharp(await plinth.toBuffer()))
  place(layout.clock, [610, 381, 142, 113], clock)
  place(layout.lamp, [335, 388, 231, 347], lamp, true)
  place(layout.laptop, [604, 484, 332, 254], laptop, true)
  place(layout.desk, [932, 640, 301, 148], papers, true)
  place(
    layout.julian,
    [bust.left, bust.top, bust.width, bust.height],
    null,
    true,
    sharp('office/assets/julian.webp'),
  )
  const shade = svg(
    width,
    height,
    `<defs><filter id="soft"><feGaussianBlur stdDeviation="7"/></filter></defs>
    <g fill="#070301" opacity=".92" filter="url(#soft)">${shadows.join('')}</g>`,
  )
  const raw = { width, height, channels: 3 }
  const walls = shell(layout, pixels, lit)
  // The rotating panel needs the books behind the laptop, before compositing.
  if (lit && doorNotch(layout)) {
    const [left, top, width, height] = doorBounds(layout).map(Math.round)
    await sharp(walls, { raw })
      .extract({ left, top, width, height })
      .webp({ quality: 91 })
      .toFile('dist/assets/' + layout.id + '-shelves.webp')
  }
  return sharp(walls, { raw })
    .composite([{ input: shade }, ...(await Promise.all(layers))])
    .removeAlpha()
    .raw()
    .toBuffer()
}

// Continue the cases into the shadows on the left of the panorama.
// Sample upright spines between the rails, alternating tall and short rows.
export async function stacks(pixels) {
  const width = 768,
    height = 941
  const data = Buffer.alloc(width * height * 3)
  const books = [
    [1606, 89, 62, 110],
    [1594, 248, 75, 132],
    [1615, 428, 56, 143],
    [1579, 610, 90, 140],
  ]
  for (let x = 0; x < width; x++) {
    const bay = Math.floor(x / 268)
    const col = x % 268
    const scale = 0.88 + 0.12 * Math.exp(-x / 245)
    for (let y = 0; y < height; y++) {
      const level = (y - 393) / scale + 393
      const row = Math.floor((level + 175) / 184)
      const pos = (level + 175) % 184
      const [sx, sy, w, h] = books[(bay * 7 + row + Math.floor(col / 76)) % books.length]
      let u = sx + (col % w),
        v = sy + ((pos - 28) * h) / 148
      let light = 0.69 * Math.exp(-x / 342)
      if (col < 21) {
        u = 1540 + col
        v = y < 130 ? y : 560 + mirror(y, 150)
      } else if (pos < 19) {
        u = 1618 + (col % 48)
        v = 388 + (u - 1640) * -0.09 + pos
      } else {
        light *= Math.min(1, (pos - 19) / 48, (col - 20) / 30) * (0.81 + 0.19 * Math.cos(col / 30 + row))
      }
      const src = 3 * (Math.round(v) * 1672 + Math.round(u))
      for (let c = 0; c < 3; c++) data[(y * width + x) * 3 + c] = pixels[src + c] * light
    }
  }
  await sharp(data, { raw: { width, height, channels: 3 } })
    .webp({ quality: 90 })
    .toFile('dist/assets/stacks.webp')
}
