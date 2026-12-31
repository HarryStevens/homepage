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

export function furnish(scene, materials) {
  const batches = new Map()
  function add(geometry, finish) {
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
  box(0, 0, W, H, 0, -2, 'matte')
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
  box(1540, 0, 132, H, 225)
  for (const y of [73, 211, 395, 574, 756]) box(1537, y, 135, 13, 250, 211)
  for (const [x, y, w, h] of [
    [445, 112, 110, 150],
    [441, 281, 118, 90],
    [587, 126, 435, 241],
    [1055, 138, 167, 236],
  ]) {
    box(x, y, w, h, 15, 0, 'matte')
    for (const offset of [0, 9]) {
      const z = offset ? 25 : 35
      for (const dx of [offset, w - offset - 9]) box(x + dx, y, 9, h, z, 15, 'metal')
      for (const dy of [offset, h - offset - 9]) box(x, y + dy, w, 9, z, 15, 'metal')
    }
  }
  // The model is drawn in candle mode, with the switch in its down position.
  box(1180, 407, 35, 62, 11, 0, 'switch')
  box(1194, 426, 10, 22, 23, 11, 'switch')
  box(359, 493, 906, 22, 64)
  for (let i = 0; i < 7; i++) {
    const h = [87, 99, 96, 97, 94, 81, 79][i]
    box(493 + i * 18, 494 - h, 17, h, 52 + (i % 3) * 4, 0)
  }
  ball(679, 423, 47, 47, 44, 20, 'wood')
  box(611, 459, 142, 34, 66)
  // The cabinet side recedes from the projecting front and cast handles.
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
  ball(1364, 190, 114, 67, 66, 67, 'wood')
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
  turned(
    1465,
    135,
    [
      [298, 29],
      [271, 35],
      [240, 35],
    ],
    0.12,
  )
  for (const [x, y, r, z] of [
    [1450, 210, 37, 141],
    [1510, 222, 52, 161],
    [1545, 264, 39, 166],
    [1522, 311, 19, 202],
    [1537, 350, 13, 207],
    [1509, 397, 12, 202],
    [1540, 443, 11, 205],
  ]) {
    ball(x, y, z, r, r * 0.9, r * 0.8, 'matte')
  }
  // Desk, front moulding and drawer pulls.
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
  // Tilted display, hinge and keyboard, all at their contact depths.
  quad([637, 486, 234], [904, 486, 234], [909, 662, 278], [632, 662, 278], 'glass')
  quad([632, 662, 278], [909, 662, 278], [935, 730, 444], [605, 730, 444], 'metal')
  box(606, 730, 328, 8, 446, 420, 'metal')
  tube(
    [
      [954, 753, deskZ(753) + 8],
      [1087, 771, deskZ(771) + 8],
    ],
    6,
  )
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
  for (const [x, y] of [
    [501, 557],
    [515, 555],
    [528, 568],
    [545, 555],
    [560, 554],
  ]) {
    tube(
      [
        [x, y, 250],
        [(x + 529) / 2, 606, 251],
      ],
      2,
    )
  }
  turned(
    588,
    251,
    [
      [660, 23],
      [630, 26],
      [623, 9],
      [611, 2],
    ],
    0.25,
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
  // Each book has a sloping cover, page edges and a separate spine.
  for (const [left, corner, right, back, thickness] of [
    [[159, 675, 396], [241, 689, 453], [407, 665, 393], [334, 654, 337], 47],
    [[189, 634, 379], [265, 646, 422], [391, 629, 379], [321, 620, 324], 39],
    [[220, 603, 366], [280, 611, 405], [382, 599, 372], [317, 593, 328], 31],
  ]) {
    const bottom = ([x, y, z]) => [x, y + thickness, z]
    quad(left, back, right, corner)
    quad(left, corner, bottom(corner), bottom(left), 'matte')
    quad(corner, right, bottom(right), bottom(corner))
    quad(right, back, bottom(back), bottom(right))
  }
  for (const [finish, parts] of batches) {
    const geometry = mergeGeometries(parts)
    const positions = geometry.getAttribute('position')
    const uvs = []
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i)
      const v = finish === 'switch' ? 2 * (H - 438) - y : y
      uvs.push(positions.getX(i) / W, v / H)
    }
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    const mesh = new THREE.Mesh(geometry, materials[finish === 'switch' ? 'metal' : finish])
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}

// Follow a rounded clearance envelope around the furniture. A ray aimed at a
// single pixel would jump from the near edge straight to the wall behind it.
export function candleDepth(x, y) {
  const max = (a, b) => (a + b + Math.hypot(a - b, 40)) * 0.5
  const clearance = (left, top, right, bottom, z) => {
    const dx = Math.max(left - x, 0, x - right)
    const dy = Math.max(top - y, 0, y - bottom)
    return z - Math.hypot(dx, dy) * 1.48
  }
  let depth = max(35, clearance(1264, 285, W, H, 209))
  depth = max(depth, clearance(1295, 129, 1578, 288, 179))
  depth = max(depth, clearance(0, 0, 360, 540, 70))
  depth = max(depth, clearance(361, 416, 532, 658, 298))
  depth = max(depth, clearance(635, 487, 909, 665, 268))
  depth = max(depth, clearance(158, 615, 407, 726, 402))
  depth = max(depth, clearance(415, 662, 528, 721, 427))
  // Near the front edge the flame must clear the inclined desktop as well
  // as its vertical apron. Let it recede beside the desk into the cabinet.
  const edge = Math.max(0, x - Math.min(1365, 1192 + (y - 635) * 1.05))
  depth = max(depth, Math.min(655, deskZ(y) + 54) - edge * 3.6)
  return depth + 137
}
