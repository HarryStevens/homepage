import * as THREE from 'three'

// Coordinates correspond to the painted plate, in pixels. The orthographic lens
// keeps the illustration registered to the silhouettes and the DOM hit areas.
const W = 1672,
  H = 941
function model(scene, texture) {
  const material = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide })
  const positions = [],
    uvs = [],
    indices = []
  function face(points) {
    const start = positions.length / 3
    for (const [x, y, z] of points) {
      positions.push(x, H - y, z)
      uvs.push(x / W, 1 - y / H)
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(
      points.map(([x, y]) => new THREE.Vector2(x, -y)),
      [],
    ))
      indices.push(start + a, start + b, start + c)
  }
  function solid(outline, z, base = 0) {
    const top = outline.map(([x, y]) => [x, y, z])
    face(top)
    // Closed sides intercept grazing rays. Use a separate normal per face.
    const low = outline.map(([x, y]) => [x, y, base])
    top.forEach(([x, y], i) => {
      const j = (i + 1) % top.length,
        k = positions.length / 3
      for (const [px, py, pz] of [top[i], top[j], low[j], low[i]]) {
        positions.push(px, H - py, pz)
        uvs.push(px / W, 1 - py / H)
      }
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    })
  }
  const box = (x, y, w, h, z, base = 0) =>
    solid(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      z,
      base,
    )
  const oval = (x, y, w, h, z, base) =>
    solid(
      Array.from({ length: 32 }, (_, i) => [
        x + w * Math.cos((i * Math.PI) / 16),
        y + h * Math.sin((i * Math.PI) / 16),
      ]),
      z,
      base,
    )
  // Back wall, window reveals, bookcase and framed art.
  face([
    [0, 0, 0],
    [W, 0, 0],
    [W, H, 0],
    [0, H, 0],
  ])
  box(0, 0, 309, 552, 2)
  box(179, 154, 9, 389, 23)
  box(0, 385, 294, 9, 23)
  solid(
    [
      [250, 0],
      [430, 0],
      [428, 375],
      [357, 393],
      [347, 465],
      [302, 465],
      [324, 343],
    ],
    85,
  )
  box(1538, 0, 134, H, 200)
  for (const y of [62, 217, 393, 566, 742]) box(1535, y, 137, 16, 225, 198)
  for (const [x, y, w, h] of [
    [445, 111, 110, 150],
    [440, 280, 119, 89],
    [587, 125, 435, 242],
    [1055, 138, 167, 236],
  ]) {
    box(x, y, w, h, 22)
    box(x, y, w, 12, 32, 22)
    box(x, y + h - 12, w, 12, 32, 22)
    box(x, y, 12, h, 32, 22)
    box(x + w - 12, y, 12, h, 32, 22)
  }
  box(1180, 407, 35, 62, 11)
  box(1194, 426, 10, 22, 23, 11)
  box(370, 493, 897, 24, 58)
  box(492, 396, 116, 98, 49)
  oval(678, 425, 48, 43, 60, 8)
  box(614, 458, 140, 35, 65)
  // Drawer rails, projecting handles, brass plant pot and globe.
  solid(
    [
      [1264, 324],
      [1306, 300],
      [1522, 300],
      [1522, 918],
      [1264, 918],
    ],
    153,
  )
  for (let i = 0; i < 4; i++) {
    const y = 316 + i * 121
    box(1317, y, 193, i === 3 ? 196 : 113, 164, 152)
    box(1384, y + 17, 56, 33, 172, 164)
    box(1381, y + 68, 64, 13, 195, 164)
  }
  oval(1364, 192, 71, 75, 116, 55)
  box(1340, 252, 32, 47, 95)
  solid(
    [
      [1425, 298],
      [1400, 207],
      [1458, 166],
      [1560, 190],
      [1596, 311],
      [1550, 505],
      [1520, 430],
      [1498, 290],
    ],
    184,
    84,
  )
  // Writing surface slopes toward the lens.
  face([
    [196, 635, 202],
    [1195, 635, 202],
    [1382, 816, 480],
    [1, 816, 480],
  ])
  box(7, 815, 1376, 18, 490, 204)
  box(35, 833, 1312, 108, 472)
  for (const x of [245, 690, 1144]) box(x - 38, 878, 76, 34, 500, 472)
  solid(
    [
      [637, 487],
      [902, 487],
      [908, 665],
      [632, 665],
    ],
    294,
    278,
  )
  face([
    [632, 662, 294],
    [906, 662, 294],
    [935, 731, 383],
    [605, 731, 383],
  ])
  box(606, 730, 328, 8, 388, 337)
  // The lamp shade, pull chain, pen jar, coffee and stack of books.
  oval(401, 646, 56, 20, 253, 212)
  box(390, 486, 24, 161, 249, 224)
  solid(
    [
      [358, 487],
      [374, 434],
      [399, 414],
      [483, 416],
      [514, 426],
      [535, 485],
      [463, 495],
    ],
    306,
    181,
  )
  box(464, 489, 3, 71, 290, 286)
  box(505, 602, 46, 60, 263, 213)
  for (let x = 506; x <= 553; x += 12)
    solid(
      [
        [x, 557],
        [x + 4, 557],
        [535, 607],
        [529, 607],
      ],
      257,
      251,
    )
  oval(470, 703, 57, 23, 346, 306)
  solid(
    [
      [433, 666],
      [507, 666],
      [501, 702],
      [485, 716],
      [450, 716],
    ],
    370,
    297,
  )
  for (const [x, y, w, z] of [
    [158, 675, 245, 384],
    [188, 631, 198, 350],
    [220, 601, 158, 331],
  ])
    solid(
      [
        [x, y],
        [x + w - 48, y - 13],
        [x + w, y - 1],
        [x + w, y + 30],
        [x + 45, y + 54],
        [x, y + 39],
      ],
      z,
      251,
    )
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

function atmosphere(scene) {
  const rain = new Float32Array(90 * 6),
    dust = new Float32Array(85 * 3)
  const drops = new THREE.BufferGeometry(),
    motes = new THREE.BufferGeometry()
  drops.setAttribute('position', new THREE.BufferAttribute(rain, 3))
  motes.setAttribute('position', new THREE.BufferAttribute(dust, 3))
  const lines = new THREE.LineSegments(
    drops,
    new THREE.LineBasicMaterial({ color: 0xb0dafe, transparent: true, opacity: 0.26 }),
  )
  const points = new THREE.Points(
    motes,
    new THREE.PointsMaterial({
      color: 0xffdfa1,
      size: 1.65,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
    }),
  )
  lines.frustumCulled = points.frustumCulled = false
  scene.add(lines, points)
  return (time, night) => {
    points.visible = !night
    lines.material.opacity = night ? 0.07 : 0.25
    for (let i = 0; i < rain.length / 6; i++) {
      const y = (i * 117 + time * (220 + (i % 7) * 37)) % 284,
        x = 38 + ((i * 43) % 230) - y * 0.07
      rain.set([x, 706 - y, 6, x - 1, 695 - y, 6], i * 6)
    }
    for (let i = 0; i < dust.length / 3; i++) {
      dust.set(
        [
          250 + ((i * 139) % 946) + 14 * Math.sin(time * 0.44 + i),
          235 + ((i * 73 + time * (3 + (i % 5))) % 350),
          535,
        ],
        i * 3,
      )
    }
    drops.attributes.position.needsUpdate = motes.attributes.position.needsUpdate = true
  }
}

export async function start(canvas, state) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!context) return
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(0, W, H, 0, 1, 2000)
  camera.position.z = 1400
  const texture = await new THREE.TextureLoader().loadAsync('/assets/study.webp')
  texture.colorSpace = THREE.SRGBColorSpace
  const study = model(scene, texture)
  const ambient = new THREE.AmbientLight(0xffffff, Math.PI)
  const flame = new THREE.PointLight(0xffba64, 0, 520, 2)
  flame.castShadow = true
  flame.shadow.mapSize.set(512, 512)
  flame.shadow.camera.near = 2
  flame.shadow.normalBias = 1.3
  flame.shadow.bias = -0.0006
  // The banker's shade directs light down onto the blotter. Its shadow
  // map is static, unlike the moving candle's.
  const deskLight = new THREE.SpotLight(0xffdfa1, 330000, 620, 1.12, 0.73)
  deskLight.position.set(451, H - 491, 430)
  deskLight.target.position.set(452, H - 718, 307)
  deskLight.castShadow = true
  deskLight.shadow.autoUpdate = false
  deskLight.shadow.normalBias = 1.4
  deskLight.shadow.bias = -0.0004
  const move = atmosphere(scene)
  scene.add(ambient, flame, deskLight, deskLight.target)
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1))
  let last = -Infinity,
    lastNight,
    lastLamp,
    lastX,
    lastY,
    resized = true,
    depth = 0
  new ResizeObserver(() => {
    resized = true
  }).observe(canvas)
  renderer.setAnimationLoop((ms) => {
    if (!state.active || document.hidden) return
    const { x, y, night, lamp, reduced } = state
    const changed = x !== lastX || y !== lastY || night !== lastNight || lamp !== lastLamp
    if (!changed && !resized && (reduced || ms - last < 50)) return
    if (resized) {
      const scale = Math.min(devicePixelRatio, W / canvas.clientWidth, 2)
      renderer.setSize(canvas.clientWidth * scale, canvas.clientHeight * scale, false)
      resized = false
    }
    last = ms
    const t = reduced ? 0 : ms / 1000
    if (lamp !== lastLamp || night !== lastNight) {
      deskLight.visible = night && lamp
      deskLight.shadow.needsUpdate = deskLight.visible
    }
    if (night !== lastNight) {
      ambient.color.setHex(night ? 0x627cb7 : 0xffffff)
      ambient.intensity = night ? 0.42 : Math.PI
      flame.visible = night
      // In daylight CSS already supplies the plate. Render only rain and dust.
      study.visible = night
    }
    if (night) {
      const px = x * W,
        py = H * (1 - y)
      if (changed) {
        ray.ray.origin.set(px, py, 1200)
        depth = ray.intersectObject(study, false)[0]?.point.z || 0
      }
      flame.position.set(px + Math.sin(t * 9) * 1.7, py, depth + 118)
      flame.intensity = 73000 * (1 + 0.04 * Math.sin(t * 14) + 0.024 * Math.sin(t * 30))
    }
    move(t, night)
    renderer.render(scene, camera)
    if (lastNight === undefined) canvas.parentElement.classList.add('lit')
    lastX = x
    lastY = y
    lastNight = night
    lastLamp = lamp
  })
}
