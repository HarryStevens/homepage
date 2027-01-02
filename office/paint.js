const colors = {
  Black: '#000000',
  White: '#ffffff',
  Gray: '#808080',
  Silver: '#c0c0c0',
  Brown: '#92441c',
  Cream: '#ffe7b5',
  Red: '#ff3939',
  Pink: '#ff99cc',
  Orange: '#ff8800',
  Yellow: '#ffed13',
  Green: '#009452',
  Lime: '#70ff36',
  Blue: '#2351ff',
  Cyan: '#00eaff',
  Purple: '#892bcc',
  Magenta: '#ff39dc',
}
const sizes = { pencil: 2.5, brush: 14, eraser: 32 }

export function setupPaint(cup, dialog) {
  const canvas = dialog.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const cuts = dialog.querySelector('mask g')
  const tools = dialog.querySelectorAll('[data-tool]')
  const palette = dialog.querySelector('.swatches')
  const color = dialog.querySelector('input')
  let tool, pen, stroke

  function select(name) {
    tool = name
    if (name !== 'eraser') pen = name
    for (const button of tools) button.setAttribute('aria-pressed', button.dataset.tool === name)
    // A two-tone rim keeps the footprint visible on both paint and dark wood.
    const ring = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">
      <circle cx="20" cy="20" r="${sizes[name] / 2}" fill="none" stroke="black" stroke-width="3"/>
      <circle cx="20" cy="20" r="${sizes[name] / 2}" fill="none" stroke="white"/></svg>`
    canvas.style.cursor =
      name === 'pencil'
        ? 'crosshair'
        : `url("data:image/svg+xml,${encodeURIComponent(ring)}") 20 20, crosshair`
  }
  for (const button of tools) button.onclick = () => select(button.dataset.tool)

  function choose(value) {
    color.value = value
    for (const button of palette.children) button.setAttribute('aria-pressed', button.value === value)
    if (tool === 'eraser') select(pen)
  }
  color.oninput = () => choose(color.value)
  for (const [title, value] of Object.entries(colors)) {
    const button = document.createElement('button')
    button.title = title
    button.setAttribute('aria-label', title)
    button.value = value
    button.style.backgroundColor = value
    button.onclick = () => choose(value)
    palette.append(button)
  }

  cup.onclick = () => {
    dialog.showModal()
    select('pencil')
    choose(color.defaultValue)
    const { width, height } = canvas.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio, 2, 4096 / Math.max(width, height))
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.lineCap = ctx.lineJoin = 'round'
  }
  dialog.querySelector('.paint-back').onclick = () => dialog.close()
  dialog.onclose = () => {
    stroke = null
    cuts.replaceChildren()
    canvas.width = canvas.height = 0
  }

  function draw(event) {
    if (event.pointerId !== stroke?.id) return
    const x = event.clientX - stroke.rect.left
    const y = event.clientY - stroke.rect.top
    if (x === stroke.x && y === stroke.y) return
    ctx.beginPath()
    if (stroke.x == null) {
      // A tap needs a dot even in browsers that skip zero-length lines.
      ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.moveTo(stroke.x, stroke.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    if (stroke.cut) {
      const point = cuts.ownerSVGElement.createSVGPoint()
      point.x = x
      point.y = y
      if (stroke.x == null) stroke.cut.points.appendItem(point)
      stroke.cut.points.appendItem(point)
    }
    stroke.x = x
    stroke.y = y
  }
  canvas.onpointerdown = (event) => {
    if (event.button !== 0 || stroke) return
    canvas.setPointerCapture(event.pointerId)
    const rect = canvas.getBoundingClientRect()
    stroke = { id: event.pointerId, rect }
    const erase = tool === 'eraser'
    ctx.setTransform(canvas.width / rect.width, 0, 0, canvas.height / rect.height, 0, 0)
    ctx.lineWidth = sizes[tool]
    ctx.fillStyle = ctx.strokeStyle = color.value
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
    if (erase) {
      // Cut the same stroke out of the live office beneath the ink. New
      // paint can cover the exposed paper without bringing the room back.
      stroke.cut = document.createElementNS(cuts.namespaceURI, 'polyline')
      stroke.cut.setAttribute('transform', `scale(${1 / rect.width} ${1 / rect.height})`)
      stroke.cut.setAttribute('stroke-width', sizes.eraser)
      cuts.append(stroke.cut)
    }
    draw(event)
  }
  canvas.onpointermove = draw
  canvas.onpointerup = draw
  canvas.onlostpointercapture = (event) => {
    if (event.pointerId === stroke?.id) stroke = null
  }
}
