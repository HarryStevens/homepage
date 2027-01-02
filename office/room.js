import { doorBounds, identity, picturePlacement, plaquePlacement, project, railY, shelfRails } from './layouts.js'
import { pictures, bust, globe } from './gallery.js'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Model in units of the fixed camera's projection. X and Y register with the
// artwork. Z grows from the back wall towards the viewer.
export const W = 1672,
  H = 941
const point = ([x, y, z]) => new THREE.Vector3(x, H - y, z)
const deskZ = (y) => 209 + (y - 635) * 2.35
// Top edge, bottom edge and brass handle centre, shared with the light bake.
export const drawers = [
  [317, 429, 391],
  [437, 551, 513],
  [560, 675, 636],
  [683, 874, 762],
]

// Keep the same front and back depths when the desktop grows deeper.
function surfaceDepth(layout, y) {
  return 209 + ((y - layout.table) * 425) / (layout.edge - layout.table)
}

const shelfDepth = 237
function addShelves(layout, slab) {
  const [doorX, , , doorHeight] = doorBounds(layout)
  const { width } = layout
  // Follow the painted lips from the upright to the right edge. The bake
  // stretches only the part beyond x=1575 (see shell in tools/interiors.js).
  const { y: offset, scale } = layout.cabinet || identity
  const left = doorX + 20 * scale
  const seam = doorX + 39 * scale
  for (const rail of shelfRails) {
    const [start, end] = rail
    if (offset + (Math.max(start, end) + 13) * scale <= 0) continue
    const top = [
      [left, offset + start * scale],
      [seam, offset + railY(rail, 1575) * scale],
      [width, offset + end * scale],
    ]
    const lip = [...top, ...top.map(([x, y]) => [x, y + 13 * scale]).reverse()]
    // The desk cuts through the lowest shelf in some layouts.
    const visible = []
    for (const [i, [x, y]] of lip.entries()) {
      const [px, py] = lip.at(i - 1)
      if ((py < doorHeight) !== (y < doorHeight)) {
        visible.push([px + ((x - px) * (doorHeight - py)) / (y - py), doorHeight])
      }
      if (y < doorHeight) visible.push([x, y])
    }
    if (visible.length) slab(visible, shelfDepth, 225)
  }
}

export function furnish(scene, materials, julian, layout) {
  const { width, height, table, edge } = layout
  let placement = identity
  const batches = new Map()
  function add(geometry, finish) {
    // X/Y follow the painted object. Anchor contact points (e.g. the
    // bottom of the keyboard) to the inclined surface of the new desk.
    if (placement !== identity) {
      const { x, y, scale } = placement
      geometry.scale(scale, scale, 1)
      geometry.translate(x, H * (1 - scale) - y, 0)
      const position = geometry.getAttribute('position')
      for (let i = 0; i < position.count; i++) {
        const z = position.getZ(i)
        const depth = surfaceDepth(layout, H - position.getY(i))
        if (placement === layout.desk) {
          const oldY = (H - position.getY(i) - y) / scale
          position.setZ(i, depth + z - deskZ(oldY))
        } else if (placement === layout.julian) {
          position.setZ(i, surfaceDepth(layout, 711 * scale + y) + 35 + (z - 419) * scale)
        } else if (placement === layout.laptop && z >= 278) {
          position.setZ(i, Math.max(278, depth + 6))
        }
      }
    }
    geometry.deleteAttribute('uv')
    if (!batches.has(finish)) batches.set(finish, [])
    batches.get(finish).push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  // Separate vertices on the hard edges of woodwork and picture frames.
  function panels(faces, finish) {
    const geometry = new THREE.BufferGeometry().setFromPoints(faces.flat().map(point))
    geometry.computeVertexNormals()
    add(geometry, finish)
  }
  function quad(a, b, c, d, finish = 'wood') {
    panels(
      [
        [a, c, b],
        [a, d, c],
      ],
      finish,
    )
  }
  function slab(xy, front, back = 0, finish = 'wood') {
    const cap = xy.map(([x, y]) => [x, y, front])
    const faces = THREE.ShapeUtils.triangulateShape(
      xy.map(([x, y]) => new THREE.Vector2(x, -y)),
      [],
    ).map((indices) => indices.map((i) => cap[i]))
    for (let i = 0; i < cap.length; i++) {
      const a = cap[i],
        b = cap[(i + 1) % cap.length]
      const c = [b[0], b[1], back],
        d = [a[0], a[1], back]
      faces.push([a, b, c], [a, c, d])
    }
    panels(faces, finish)
  }
  function box(x, y, w, h, front, back, finish) {
    slab(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      front,
      back,
      finish,
    )
  }
  function ball(x, y, z, rx, ry = rx, rz = rx, finish = 'metal') {
    add(new THREE.SphereGeometry(1, 32, 20).scale(rx, ry, rz).translate(x, H - y, z), finish)
  }
  function tube(path, radius, finish = 'metal') {
    const curve = new THREE.CatmullRomCurve3(path.map(point))
    add(new THREE.TubeGeometry(curve, Math.max(2, path.length * 3), radius, 8), finish)
  }
  // Profiles run from bottom to top. Elliptical rims follow the plane of
  // the desktop. Adjacent rings share normals for continuous highlights.
  function turned(x, z, profile, tilt, finish = 'metal', depthScale = 1) {
    const positions = [],
      indices = []
    const n = 36
    for (const [y, r] of profile) {
      const base = positions.length / 3
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n,
          dz = r * Math.sin(a)
        positions.push(x + r * Math.cos(a), H - y - tilt * dz, z + depthScale * dz)
        if (base) {
          const k = base + j,
            l = base + ((j + 1) % n)
          indices.push(k - n, k, l, l, l - n, k - n)
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    add(geometry, finish)
  }

  // Wall, recessed window and shelves.
  box(0, 0, width, height, 0, -2, 'matte')
  placement = layout.window || identity
  box(0, 0, 303, 551, 4, 0, 'glass')
  for (const x of [19, 178, 281]) box(x, 125, 9, 421, 26, 4)
  for (const y of [214, 385, 538]) box(0, y, 295, 9, 26, 4)
  slab(
    [
      [252, 0],
      [435, 0],
      [406, 257],
      [345, 392],
      [350, 456],
      [303, 462],
      [324, 350],
    ],
    75,
    0,
    'matte',
  )
  placement = identity
  const [doorX, , doorWidth, doorHeight] = doorBounds(layout)
  box(doorX, 0, doorWidth, doorHeight, 225)
  addShelves(layout, slab)
  const frames = [...pictures.map(({ rect }) => rect), [1055, 138, 167, 236]]
  for (const [i, rect] of frames.entries()) {
    placement = i === pictures.length ? layout.frame || identity : picturePlacement(layout, rect, i)
    if (!placement) continue
    const [x, y, w, h] = rect
    box(x, y, w, h, 15, 0, 'matte')
    for (const offset of [0, 9]) {
      const z = offset ? 25 : 35
      for (const dx of [offset, w - offset - 9]) box(x + dx, y, 9, h, z, 15, 'metal')
      for (const dy of [offset, h - offset - 9]) box(x, y + dy, w, 9, z, 15, 'metal')
    }
  }
  // The brass plate projects just past the wall beneath the last frame.
  placement = plaquePlacement(layout.frame)
  slab(
    [
      [19, 0],
      [133, 0],
      [152, 21],
      [133, 42],
      [19, 42],
      [0, 21],
    ],
    6,
    0,
    'metal',
  )
  // The model is drawn in orb mode, with the switch in its down position.
  placement = layout.switch || identity
  box(1180, 407, 35, 62, 11, 0, 'metal')
  box(1194, 426, 10, 22, 23, 11, 'metal')
  placement = identity
  if (table) box(0, layout.shelf, width, 22, 64)
  else box(359, 493, 906, 22, 64)
  placement = layout.clock || identity
  for (let i = table ? 2 : 0; i < 7 && layout.id !== 'phone'; i++) {
    const h = [87, 99, 96, 97, 94, 81, 79][i]
    box(493 + i * 18, 494 - h, 17, h, 52 + (i % 3) * 4, 0)
  }
  ball(679, 423, 47, 47, 44, 20, 'wood')
  box(611, 459, 142, 34, 66)
  // The cabinet side recedes from the projecting front and cast handles.
  placement = layout.cabinet || identity
  quad([1264, 320, 58], [1305, 300, 180], [1305, 917, 180], [1264, 917, 58], 'metal')
  box(1305, 300, 218, 617, 180, 58, 'metal')
  for (const [y, bottom, h] of drawers) {
    box(1317, y, 193, bottom - y, 188, 179, 'metal')
    box(1384, y + 17, 56, 33, 197, 187, 'metal')
    tube(
      [
        [1384, h, 187],
        [1388, h, 208],
        [1411, h, 213],
        [1437, h, 208],
        [1441, h, 187],
      ],
      5,
    )
    for (const x of [1386, 1439]) ball(x, h, 194, 7)
  }
  ball(globe.x, globe.y, 114, globe.r, globe.r, globe.r, 'wood')
  turned(
    1357,
    116,
    [
      [296, 38],
      [287, 29],
      [284, 10],
      [251, 7],
    ],
    0.1,
  )
  // Boxes: a translucent violet pane with a polished edge and brass foot.
  box(1445, 296, 82, 4, 165, 110, 'metal')
  box(1448, 288, 76, 8, 154, 121, 'metal')
  box(1442, 203, 85, 85, 146, 130, 'pane')
  quad([1527, 203, 146], [1531, 207, 130], [1531, 287, 130], [1527, 288, 146], 'glass')
  // The five smaller squares step out towards the viewer. Each lip can
  // catch the moving light and cast a shadow onto the layer behind it.
  for (const [i, size] of [53, 37, 25, 17, 11].entries()) {
    const z = 146 + i * 3
    box(1484.5 - size / 2, 245.5 - size / 2, size, size, z + 3, z, 'glass')
  }
  // Desk, front moulding and drawer pulls.
  placement = identity
  if (table) {
    quad([0, table, 209], [width, table, 209], [width, edge, 634], [0, edge, 634])
    box(0, edge, width, height - edge, 635, 209)
  } else {
    quad([216, 635, deskZ(635)], [1192, 635, deskZ(635)], [1384, 816, deskZ(816)], [0, 816, deskZ(816)])
    box(6, 816, 1374, 19, 640, 209)
    box(35, 835, 1312, 108, 621, 209)
    for (const x of [276, 689, 1088]) {
      tube(
        [
          [x - 32, 879, 622],
          [x - 26, 904, 646],
          [x, 910, 655],
          [x + 26, 904, 646],
          [x + 32, 879, 622],
        ],
        5,
      )
    }
  }
  placement = layout.laptop || identity
  // Tilted display, hinge and keyboard, all at their contact depths.
  quad([637, 486, 234], [904, 486, 234], [909, 662, 278], [632, 662, 278], 'glass')
  quad([632, 662, 278], [909, 662, 278], [935, 730, 444], [605, 730, 444], 'metal')
  box(606, 730, 328, 8, 446, 420, 'metal')
  placement = layout.desk || identity
  const sheet = (corners, lift, finish = 'matte') =>
    quad(...corners.map(([x, y]) => [x, y, deskZ(y) + lift]), finish)
  sheet(
    [
      [932, 665],
      [1093, 641],
      [1154, 735],
      [976, 738],
    ],
    5,
  )
  sheet(
    [
      [1129, 658],
      [1231, 680],
      [1206, 787],
      [1093, 765],
    ],
    8,
  )
  sheet(
    [
      [944, 659],
      [1102, 642],
      [1155, 734],
      [997, 751],
    ],
    12,
    'paper',
  )
  placement = layout.lamp || identity
  // Banker's light. The stem, shade and curved support cast separate shadows.
  turned(
    402,
    249,
    [
      [648, 0],
      [647, 49],
      [640, 48],
      [632, 27],
      [612, 12],
      [607, 8],
      [532, 8],
      [528, 13],
      [513, 7],
      [484, 6],
    ],
    0.34,
  )
  tube(
    [
      [401, 509, 250],
      [369, 500, 251],
      [346, 463, 255],
      [365, 421, 252],
      [418, 398, 251],
    ],
    3,
  )
  tube(
    [
      [465, 492, 298],
      [465, 556, 298],
    ],
    1.25,
  )
  ball(465, 559, 298, 5)
  turned(
    448,
    251,
    [
      [488, 0],
      [484, 84],
      [458, 77],
      [439, 67],
      [425, 53],
      [417, 26],
      [416, 0],
    ],
    0.09,
    'glass',
    0.7,
  )
  turned(
    529,
    250,
    [
      [658, 22],
      [602, 23],
      [601, 0],
    ],
    0.26,
  )
  // Colored pencil, brush and block eraser above the brass rim.
  tube(
    [
      [498, 542, 250],
      [518, 602, 250],
    ],
    4.5,
    'wood',
  )
  tube(
    [
      [529, 535, 250],
      [526, 602, 250],
    ],
    4,
  )
  ball(529, 523, 250, 6, 14, 6, 'matte')
  slab(
    [
      [531, 601],
      [547, 551],
      [564, 556],
      [549, 601],
    ],
    260,
    244,
    'matte',
  )
  // Porcelain rim, saucer and handle. The steam doesn't cast a shadow.
  turned(
    471,
    391,
    [
      [725, 24],
      [718, 38],
      [708, 57],
      [706, 55],
      [713, 22],
      [713, 0],
    ],
    0.22,
    'glass',
  )
  turned(
    471,
    391,
    [
      [714, 0],
      [713, 22],
      [701, 29],
      [686, 34],
      [667, 37],
      [667, 34],
      [672, 31],
      [673, 0],
    ],
    0.23,
    'glass',
  )
  tube(
    [
      [504, 680, 389],
      [519, 673, 390],
      [520, 687, 393],
      [498, 700, 394],
    ],
    3,
    'glass',
  )
  placement = layout.julian || identity
  // Blender's 5.85-unit orthographic camera frames the original scan
  // and the simplified mesh used here to cast and receive shadows.
  const scale = bust.width / 5.85
  julian.scale(scale, scale, scale)
  julian.translate(bust.left + bust.width / 2, H - bust.top - bust.height / 2, 419)
  julian.computeVertexNormals()
  add(julian, 'metal')
  for (const [finish, parts] of batches) {
    const geometry = mergeGeometries(parts)
    const positions = geometry.getAttribute('position')
    const uvs = []
    for (let i = 0; i < positions.count; i++) {
      uvs.push(positions.getX(i) / width, 1 - (H - positions.getY(i)) / height)
    }
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    const mesh = new THREE.Mesh(geometry, materials[finish])
    // Transmit light through the single sheet, blocking it where the glass
    // layers overlap and at the solid foot.
    mesh.castShadow = finish !== 'pane'
    mesh.receiveShadow = true
    scene.add(mesh)
  }
}

// Follow a rounded clearance envelope around the furniture. A ray aimed at a
// single pixel would jump from the near edge straight to the wall behind it.
export function orbDepth(x, y, layout) {
  const max = (a, b) => (a + b + Math.hypot(a - b, 40)) * 0.5
  const clearance = (left, top, right, bottom, z) => {
    const dx = Math.max(left - x, 0, x - right)
    const dy = Math.max(top - y, 0, y - bottom)
    return z - Math.hypot(dx, dy) * 1.48
  }
  const [left, , width, height] = doorBounds(layout)
  const bookcase = clearance(left, 0, left + width, height, shelfDepth)
  if (layout.table) {
    let z = max(75, Math.min(660, surfaceDepth(layout, y) + 54))
    function clear(transform, rect, height) {
      const [u, v, w, h] = project(transform, rect)
      z = max(z, clearance(u, v, u + w, v + h, height))
    }
    clear(layout.cabinet, [1264, 125, 408, 786], 235)
    clear(layout.lamp, [339, 414, 194, 240], 302)
    clear(layout.lamp, [415, 662, 113, 59], 427)
    clear(layout.laptop, [632, 484, 278, 177], 268)
    clear(
      layout.julian,
      [160, 530, 212, 182],
      surfaceDepth(layout, layout.julian.y + 711 * layout.julian.scale) + 120,
    )
    return max(z, bookcase) + 137
  }
  let depth = max(35, clearance(1264, 285, W, H, 209))
  depth = max(depth, clearance(1295, 129, 1578, 288, 179))
  depth = max(depth, clearance(0, 0, 360, 540, 70))
  depth = max(depth, clearance(361, 416, 532, 658, 298))
  depth = max(depth, clearance(635, 487, 909, 665, 268))
  depth = max(depth, clearance(211, 529, 305, 668, 482))
  depth = max(depth, clearance(148, 666, 381, 713, 473))
  depth = max(depth, clearance(415, 662, 528, 721, 427))
  // Near the front edge the orb must clear the inclined desktop as well
  // as its vertical apron. Let it recede beside the desk into the cabinet.
  const edge = Math.max(0, x - Math.min(1365, 1192 + (y - 635) * 1.05))
  depth = max(depth, Math.min(655, deskZ(y) + 54) - edge * 3.6)
  return max(depth, bookcase) + 137
}
