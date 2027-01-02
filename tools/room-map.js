// Offline artwork build. See room/README.md for the two input datasets.
// Only the three finished WebPs are installed with the room.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const [data, output, source = 'room'] = process.argv.slice(2)
if (!data || !output) throw Error('Usage: node tools/room-map.js DATA OUTPUT [PAINTINGS]')
mkdirSync(output, { recursive: true })

// Validate before applying this particular grid's geotransform. A different
// origin, cell size or byte order would silently move the population lights.
function read(name, digest) {
  const file = readFileSync(join(data, name))
  if (createHash('sha256').update(file).digest('hex') !== digest)
    throw Error('Unexpected map input ' + name + '. Check room/README.md.')
  return file
}
const land = JSON.parse(
  read('ne_110m_land.geojson', '9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9'),
)
const grid = read('population.bin', '591644c3555506aa45ff9bc6ae24809d51de84deb45270baa20694f933c5e7a9')

// Natural Earth I. Use the same projection for the coast, graticule and lights.
// The display spans the populated continents, from Cape Horn to Greenland.
const width = 3000,
  height = 1120
const rad = Math.PI / 180
function project(lon, lat) {
  const p = lat * rad,
    p2 = p * p,
    p4 = p2 * p2
  const x =
    lon * rad * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)))
  const y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
  return [width / 2 + 510 * x, 649 - 435 * y]
}
function path(points) {
  return (
    'M' +
    points
      .map(([lon, lat]) =>
        project(lon, lat)
          .map((n) => n.toFixed(2))
          .join(','),
      )
      .join('L')
  )
}

let coast = '',
  lines = ''
for (const f of land.features) {
  if (f.bbox[3] < -60) continue
  for (const ring of f.geometry.coordinates) coast += path(ring) + 'Z'
}
for (let lon = -180; lon <= 180; lon += 15)
  lines += path(Array.from({ length: 151 }, (_, i) => [lon, i - 60]))
for (let lat = -60; lat <= 90; lat += 15)
  lines += path([
    [-180, lat],
    [180, lat],
  ])

const base = await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <radialGradient id="sea" cy="95%" r="90%">
      <stop stop-color="#064262"/><stop offset=".55" stop-color="#022239"/><stop offset="1" stop-color="#00101e"/>
    </radialGradient>
    <linearGradient id="earth" x2="0" y2="1">
      <stop stop-color="#024362"/><stop offset=".35" stop-color="#052d47"/><stop offset="1" stop-color="#03465c"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#sea)"/>
  <path d="${coast}" fill="url(#earth)" fill-rule="evenodd" stroke="#66f1ff" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="${lines}" fill="none" stroke="#5ddaff" stroke-width="2.2" opacity=".25"/>
</svg>`),
)
  .removeAlpha()
  .raw()
  .toBuffer()

// Project the center of each 5 arc-minute WorldPop cell. Preserve local peaks
// during reduction so small urban concentrations survive at phone size.
const peaks = new Float32Array(width * height)
for (let row = 0; row < 1872; row++) {
  const lat = 83.9995832 - (row + 0.5) / 12
  for (let col = 0; col < 4320; col++) {
    const value = grid.readFloatLE(4 * (row * 4320 + col))
    if (value <= 0) continue // includes the negative NoData sentinel
    const [x, y] = project(-180.0012493 + (col + 0.5) / 12, lat)
    if (y >= height || y < 0) continue
    const i = Math.floor(y) * width + Math.floor(x)
    peaks[i] = Math.max(peaks[i], value)
  }
}
// Diffuse the same population signal at three radii. Compress the broad
// halo and sharpen the core relative to it to keep bright regions legible.
const light = Uint8Array.from(peaks, (p) => 255 * Math.min(1, (p / 2200) ** 0.95))
async function bloom(sigma) {
  return sharp(light, { raw: { width, height, channels: 1 } })
    .blur(sigma)
    .greyscale()
    .raw()
    .toBuffer()
}
const core = await bloom(1.5),
  halo = await bloom(6),
  haze = await bloom(19)
const edge = await sharp(base, { raw: { width, height, channels: 3 } })
  .extractChannel(1)
  .blur(6)
  .raw()
  .toBuffer()
const whiteGold = [1.9, 1.3, 0.64],
  amber = [1, 0.57, 0.19],
  cyan = [0, 0.35, 0.46]
for (let i = 0; i < light.length; i++) {
  const soft = 152 * (1 - Math.exp(-(halo[i] * 2.65 + haze[i] * 1.05) / 152))
  const bright = light[i] * 0.52 + Math.max(0, core[i] - halo[i] * 0.79) * 3.25
  for (let c = 0; c < 3; c++) {
    const j = i * 3 + c
    base[j] = Math.min(
      255,
      base[j] + bright * whiteGold[c] + soft * amber[c] + Math.max(0, edge[i] - 56) * cyan[c],
    )
  }
}

const map = sharp(base, { raw: { width, height, channels: 3 } })
await map.clone().png().toFile(join(output, 'map.png'))
// Clip at the inner rim of the display. The wide laptop overlaps the bottom.
for (const [name, left, top, w, h, r] of [
  ['wide', 461, 229, 750, 280, 15],
  ['square', 304, 398, 646, 236, 11],
  ['phone', 246, 582, 448, 175, 10],
]) {
  const laptop = name === 'wide' ? 'M201 280L202 261Q202 248 215 248H535Q547 248 547 261L548 280Z' : ''
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <mask id="screen"><rect width="100%" height="100%" rx="${r}" fill="white"/><path d="${laptop}"/></mask>
    <rect width="100%" height="100%" fill="white" mask="url(#screen)"/>
  </svg>`)
  const margin = name === 'wide' ? 29 : 0
  const panel = await map
    .clone()
    .resize(w - margin * 2, h - margin, { fit: 'fill' })
    .extend({ left: margin, right: margin, top: 0, bottom: margin, extendWith: 'copy' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
  const png = join(source, name + '.png')
  await sharp(existsSync(png) ? png : join(source, name + '.webp'))
    .composite([{ input: panel, left, top }])
    .webp({ quality: 91, effort: 6 })
    .toFile(join(output, name + '.webp'))
}
