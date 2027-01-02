import { doorBounds, doorNotch, identity, layoutFor, picturePlacement, project } from './layouts.js'

function clockOutline(layout) {
  const top = 'M610 463Q639 457 639 419A40 38 0 0 1 720 419Q722 456 751 462'
  // The original painting has the laptop in front. The compact rooms restore
  // the full base, with just the lamp finial crossing its left edge in landscape.
  if (!layout.table) return top + 'V485H645Q638 485 637 492H610Z'
  if (layout.id === 'landscape') return top + 'V492H620Q621 489 625 486Q624 479 610 478Z'
  return top + 'V492H610Z'
}

export function arrange(room, state, onResize) {
  const stage = room.parentElement
  const get = (name) => room.querySelector('.' + name)
  const objects = Array.from(room.querySelectorAll('.object'), (el) => {
    const svg = el.querySelector('svg')
    const label = el.querySelector('span')
    if (label) el.setAttribute('aria-label', label.textContent)
    const { x, y, width, height } = svg.viewBox.baseVal
    const name = [...el.classList].at(-1)
    const path = svg.querySelector('path')?.getAttribute('d')
    return { name, el, svg, rect: [x, y, width, height], path }
  })
  const centers = {}
  state.centers = centers
  function set(el, bounds, light) {
    if (!el) return
    el.hidden = !bounds
    if (!bounds) return
    const [x, y, w, h] = bounds
    const { width, height } = state.layout
    Object.assign(el.style, {
      left: (x / width) * 100 + '%',
      top: (y / height) * 100 + '%',
      width: (w / width) * 100 + '%',
      height: (h / height) * 100 + '%',
    })
    if (light) centers[light] = [x + w / 2, y + h / 2]
  }
  function paint(layout) {
    const { width, height, table } = layout
    const prefix = table ? layout.id + '-' : ''
    room.dataset.layout = layout.id
    room.classList.toggle('compact', !!table)
    state.painting = '/assets/' + prefix + 'study.webp'
    room.style.setProperty('--study', 'url(' + state.painting + ')')
    room.style.setProperty('--unlit', 'url(/assets/' + prefix + 'unlit.webp)')
    const {
      lamp = identity,
      window = identity,
      desk = identity,
      clock = identity,
      cabinet = identity,
      frame = identity,
    } = layout
    const plant = table
      ? {
          x: (layout.id === 'portrait' ? 153 : width * 0.12) - 90 * 0.72,
          y: layout.shelf + 17 - 657 * 0.72,
          scale: 0.72,
        }
      : identity
    const groups = {
      plant,
      'art-cup': lamp,
      globe: cabinet,
      boxes: cabinet,
      timepiece: clock,
      'mantel-books': clock,
    }
    let picture = 0
    for (const { el, name, svg, rect, path } of objects) {
      let shape = rect,
        outline = path
      const transform =
        name === 'picture'
          ? picturePlacement(layout, rect, picture++)
          : groups[name] || layout[name] || identity
      if (name === 'cabinet' && table) {
        // Stop the glow and hit area at the desktop and the laptop in front.
        const [right, top] = project(layout.laptop, [905, 485, 0, 0])
        const u = (right - cabinet.x) / cabinet.scale
        const v = (top - cabinet.y) / cabinet.scale
        const bottom = u >= 1523 ? v : (table - cabinet.y) / cabinet.scale
        shape = [1264, 300, 259, bottom - 300]
        const notch = u > 1264 && u < 1523 ? 'H' + (u + 4) + 'L' + u + ' ' + v : ''
        outline = 'M1264 320L1304 300H1523V' + bottom + notch + 'H1264Z'
      }
      if (name === 'mantel-books' && table) {
        shape = [532, 397, 78, 97]
        outline = 'M532 397H582V402H600V415H610V494H532Z'
      }
      if (name === 'cabinet' || name === 'mantel-books') {
        svg.setAttribute('viewBox', shape.join(' '))
        svg.querySelector('path').setAttribute('d', outline)
      }
      if (name === 'cabinet') el.style.setProperty('--drawer-label', (50 / shape[3]) * 100 + '%')
      const visible = transform && !(name === 'mantel-books' && layout.id === 'phone')
      set(el, visible && project(transform, shape), name === 'plant' ? name : null)
    }
    get('timepiece path').setAttribute('d', clockOutline(layout))
    set(get('clock'), project(clock, [643, 386.75, 72.25, 72.25]), 'clock')
    for (const name of ['snow', 'big-ben']) set(get(name), project(window, [0, 93, 300, 464]))
    set(get('steam'), project(lamp, [420, 540, 100, 130]), 'steam')
    set(get('portrait'), project(frame, [1079, 164, 118, 187]))
    set(get('lever'), project(layout.switch || identity, [1180, 407, 36, 62]))
    set(get('mini'), project(desk, [971.4, 647.4, 157.2, 98.8]))
    room.style.setProperty('--print-size', ((11 * desk.scale) / width) * 100 + 'cqw')
    set(get('mantel'), table ? layout.mantel : [919, 433.4, 136, 60], 'mantel')
    set(get('nameplate'), layout.plate || [129, 720, 270, 77], 'plate')

    const [x, y] = project(lamp, [435, 580, 0, 0])
    room.style.setProperty('--shade', (x / width) * 100 + '% ' + (y / height) * 100 + '%')
  }

  function resize() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    const layout = layoutFor(w, h)
    if (state.layout !== layout) {
      state.layout = layout
      paint(layout)
    }
    // Cover with an undistorted painting. In the panoramic view the side
    // walls continue beyond the projection instead of cutting off the desk.
    const scale = layout.id === 'panorama' ? h / 900 : Math.max(w / layout.width, h / layout.height)
    const width = layout.width * scale
    const height = layout.height * scale
    room.style.width = width + 'px'
    room.style.height = height + 'px'
    const left = (w - width) * (layout.id === 'study' ? 0.61 : 0.5)
    room.style.left = left + 'px'
    const [x, y, full, doorHeight] = doorBounds(layout)
    const visible = Math.max(0, Math.min(full, (w - left) / scale - x))
    const door = get('bookcase')
    set(door, [x, y, visible, doorHeight])
    if (door) {
      const notch = doorNotch(layout)
      door.style.clipPath = ''
      door.style.removeProperty('--leaf')
      if (notch && visible) {
        const points = [[0, notch[0][1]], ...notch].map(
          ([u, v]) => (100 * u) / visible + '% ' + Math.min(100, (100 * v) / doorHeight) + '%',
        )
        door.style.clipPath = 'polygon(0 0, 100% 0, 100% 100%, ' + points.reverse().join(', ') + ')'
        door.style.setProperty(
          '--leaf',
          'url(/assets/' + layout.id + '-shelves.webp) left top / ' + (100 * full) / visible + '% 100%',
        )
      }
    }
    room.style.setProperty(
      '--door-size',
      (layout.width / visible) * 100 + '% ' + (layout.height / doorHeight) * 100 + '%',
    )
    room.style.setProperty('--hinge', (x / (layout.width - visible)) * 100 + '%')
    room.style.top = (h - height) / 2 + 'px'
    onResize()
  }
  resize()
  new ResizeObserver(resize).observe(stage)
}
