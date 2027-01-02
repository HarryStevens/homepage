// All three consumers (the paint bake, DOM and light model) place the same
// point on the original painting at (x, y), with a uniform scale.
function pin(u, v, x, y, scale = 1) {
  return { x: x - u * scale, y: y - v * scale, scale }
}
export const identity = pin(0, 0, 0, 0)
export function project({ x, y, scale }, [u, v, w, h]) {
  return [x + u * scale, y + v * scale, w * scale, h * scale]
}

// Height of each bookcase rail at the upright and the right edge of the
// painting. The extra rail above the original crop appears in tall rooms.
export const shelfRails = [
  [-28, -119],
  [118, 48],
  [243, 206],
  [394, 378],
  [562, 586],
  [758, 824],
]
export function railY([start, end], u) {
  return start + ((end - start) * (u - 1556)) / 116
}

const print = (x, y, scale) => [x, y, scale]
// Set the lamp, pencil holder and coffee forward of the desk's back trim.
const lamp = (x, table, scale) => pin(336, 635, x, table + 30, scale)
const laptop = (x, y, scale) => pin(604, 484, x, y, scale)
const papers = (x, y, scale) => pin(932, 640, x, y, scale)
const cabinet = (x, y, scale) => pin(1264, 300, x, y, scale)
const frame = (x, y, scale) => pin(1054, 119, x, y, scale)
// Leave room between the plaque and the wall switch in the original painting.
export const studyFrame = frame(1054, 87, 1)

// Centre the 152 × 42 brass face at the inscription in the frame's coordinates.
export function plaquePlacement(frame) {
  const [x, y] = project(frame, [1138.5, 410, 0, 0])
  return pin(76, 21, x, y, 0.8 * frame.scale)
}

const light = (x, y, scale) => pin(1180, 407, x, y, scale)
const julian = (x, y, scale) => pin(147, 528, x, y, scale)
const clock = (x, y, scale) => pin(610, 494, x, y, scale)
const windowWall = (right, sill, scale) => pin(405, 580, right, sill, scale)

// The desk gets deeper as the room gets narrower. Leave space for cropping
// above the gallery, below the nameplate and beside the bookcase.
export const layouts = [
  {
    id: 'phone',
    width: 760,
    height: 1640,
    until: 0.59,
    shelf: 668,
    table: 951,
    edge: 1472,
    window: windowWall(203, 665, 0.87),
    cabinet: cabinet(371, 504, 0.89),
    pictures: { 3: print(379, 207, 0.81), 5: print(220, 207, 0.82) },
    frame: frame(217, 302, 0.82),
    clock: clock(221, 668, 0.92),
    switch: light(278, 716, 1.28),
    lamp: lamp(78, 951, 0.96),
    laptop: laptop(315, 810, 1.1),
    julian: julian(78, 1087, 0.87),
    desk: papers(298, 1111, 1.27),
    plate: [171, 1320, 418, 116],
  },
  {
    id: 'portrait',
    width: 1000,
    height: 1328,
    until: 0.85,
    shelf: 487,
    table: 768,
    edge: 1145,
    window: windowWall(243, 531, 0.72),
    cabinet: cabinet(538, 374, 0.97),
    pictures: { 4: print(252, 134, 0.82), 5: print(252, 243, 0.82) },
    frame: frame(402, 130, 0.73),
    clock: clock(338, 487, 0.88),
    switch: light(479, 397, 1.09),
    mantel: [117, 571, 100, 45],
    lamp: lamp(242, 768, 1),
    laptop: laptop(495, 593, 1.18),
    julian: julian(118, 750, 0.83),
    desk: papers(506, 931, 1.24),
    plate: [133, 989, 333, 95],
  },
  {
    id: 'square',
    width: 1180,
    height: 1170,
    until: 1.16,
    shelf: 511,
    table: 721,
    edge: 1057,
    window: windowWall(269, 581, 0.91),
    cabinet: cabinet(707, 357, 1.1),
    pictures: {
      0: print(288, 143, 0.72),
      1: print(286, 268, 0.72),
      2: print(383, 146, 0.54),
      3: print(383, 258, 0.54),
    },
    frame: frame(534, 121, 0.9),
    clock: clock(361, 511, 0.96),
    switch: light(625, 408, 1.05),
    mantel: [505, 461, 108, 47],
    lamp: lamp(254, 721, 1.03),
    laptop: laptop(549, 551, 1.15),
    julian: julian(102, 702, 0.96),
    desk: papers(731, 872, 1.1),
    plate: [149, 913, 316, 90],
  },
  {
    id: 'landscape',
    width: 1390,
    height: 1030,
    until: 1.58,
    shelf: 510,
    table: 703,
    edge: 904,
    window: windowWall(300, 578, 0.95),
    cabinet: cabinet(915, 310, 1.05),
    pictures: {
      0: print(316, 155, 0.77),
      1: print(313, 285, 0.77),
      2: print(424, 147, 0.74),
      3: print(424, 253, 0.74),
      4: print(626, 157, 0.7),
      5: print(626, 263, 0.7),
    },
    frame: frame(760, 133, 0.79),
    clock: clock(446, 510, 0.96),
    switch: light(835, 404, 1.1),
    mantel: [632, 445, 142, 63],
    lamp: lamp(371, 703, 0.97),
    laptop: laptop(625, 556, 0.98),
    julian: julian(150, 590, 0.93),
    desk: papers(977, 716, 0.98),
    plate: [127, 780, 275, 78],
  },
  { id: 'study', width: 1672, height: 941, frame: studyFrame, until: 1.86 },
  { id: 'panorama', width: 1672, height: 941, frame: studyFrame, until: Infinity },
]

export function layoutFor(width, height) {
  return layouts.find(({ until }) => width / height < until) ?? layouts.at(-1)
}

// Use the same revision for the painted room and its WebGL textures.
export function paintingUrl(layout, name) {
  const prefix = layout.table ? layout.id + '-' : ''
  return '/assets/' + prefix + name + '.webp?v=plaque2'
}

export function picturePlacement(layout, [x, y], index) {
  if (!layout.pictures) return identity
  const target = layout.pictures[index]
  return target && pin(x, y, ...target)
}

export function doorBounds(layout) {
  if (!layout.table) return [1536, 0, 136, 941]
  const [x] = project(layout.cabinet, [1536, 0, 0, 0])
  return [x, 0, layout.width - x, layout.table]
}

// The upper-right corner of the laptop overlaps the shelves in tall rooms.
// Follow the rounded bezel down to the desktop in painting coordinates.
export function doorNotch(layout) {
  if (!layout.laptop) return null
  const [left] = doorBounds(layout)
  const [right] = project(layout.laptop, [909, 660, 0, 0])
  if (right <= left) return null
  return [
    [893, 485],
    [901, 488],
    [904, 496],
    [909, 660],
  ].map(([x, y]) => {
    const [u, v] = project(layout.laptop, [x, y, 0, 0])
    return [u - left, v]
  })
}
