import * as THREE from 'three'
import { softenCandleShadows } from './shadows.js'
import { W, H, furnish, candleDepth } from './room.js'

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

function lighting(room, map, emissiveMap) {
  const surfaces = {}
  // Painted diffuse detail stays registered with the original camera. Vary
  // the strength and spread of moving reflections by surface finish.
  for (const [finish, reflectance, shininess] of [
    ['matte', 0.001, 8],
    ['wood', 0.0055, 26],
    ['metal', 0.014, 63],
    ['glass', 0.018, 88],
  ]) {
    surfaces[finish] = new THREE.MeshPhongMaterial({
      map,
      emissiveMap,
      emissive: 0xffffff,
      specular: new THREE.Color().setScalar(reflectance),
      shininess,
      side: THREE.DoubleSide,
    })
  }
  surfaces.paper = new THREE.MeshPhongMaterial({ color: 0xead9be, specular: 0x000000 })
  for (const surface of Object.values(surfaces)) surface.onBeforeCompile = softenCandleShadows
  furnish(room, surfaces)
  const ambient = new THREE.HemisphereLight(0x9ab6ed, 0x9c8377, 0.48)
  const flame = new THREE.PointLight(0xffbe77, 124000, 700, 2)
  flame.castShadow = true
  flame.shadow.mapSize.set(512, 512)
  flame.shadow.camera.near = 2
  flame.shadow.normalBias = 1.45
  flame.shadow.bias = -0.0014
  flame.shadow.radius = 9
  flame.shadow.autoUpdate = false
  const bounce = new THREE.PointLight(0xff9852, 12500, 475, 2)
  // The lamp's baked light includes the saturated reflection and light inside
  // the shade. Its down-light supplies local shadows on the 3D objects.
  const lamp = new THREE.SpotLight(0xffdb98, 88000, 595, 1.12, 0.78)
  lamp.position.set(452, H - 498, 274)
  lamp.target.position.set(449, H - 702, 383)
  lamp.castShadow = true
  lamp.shadow.autoUpdate = false
  lamp.shadow.needsUpdate = true
  lamp.shadow.radius = 3
  lamp.shadow.normalBias = 1.4
  lamp.shadow.bias = -0.0004
  room.add(ambient, flame, bounce, lamp, lamp.target)
  return (x, y, t, lampOn, moved) => {
    lamp.intensity = lampOn ? 88000 : 0
    for (const mat of Object.values(surfaces)) mat.emissiveIntensity = lampOn ? 0.81 : 0
    const px = x * W,
      py = y * H
    flame.position.set(px, H - py, candleDepth(px, py))
    flame.shadow.needsUpdate = moved
    const flicker =
      1 + 0.038 * Math.sin(14 * t) + 0.02 * Math.sin(31 * t + Math.sin(t * 4)) + 0.014 * Math.sin(8 * t)
    flame.intensity = 124000 * flicker
    bounce.position.copy(flame.position)
    bounce.position.z += 82
    bounce.intensity = 12500 * flicker
  }
}

export async function start(canvas, state) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!context) return
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NoToneMapping
  const scene = new THREE.Scene(),
    room = new THREE.Group()
  const camera = new THREE.OrthographicCamera(0, W, H, 0, 1, 2000)
  camera.position.z = 1400
  scene.add(room)
  const move = atmosphere(scene)
  const loader = new THREE.TextureLoader()
  const maps = await Promise.all(
    ['unlit', 'lamp'].map(async (name) => {
      const texture = await loader.loadAsync('/assets/' + name + '.webp')
      texture.colorSpace = THREE.SRGBColorSpace
      return texture
    }),
  )
  const illuminate = lighting(room, ...maps)
  let last = -Infinity,
    lastNight,
    lastLamp,
    lastX,
    lastY,
    resized = true
  new ResizeObserver(() => {
    resized = true
  }).observe(canvas)
  renderer.setAnimationLoop((ms) => {
    if (!state.active || document.hidden) return
    const { x, y, night, lamp, reduced } = state
    const moved = x !== lastX || y !== lastY || night !== lastNight
    if (!moved && lamp === lastLamp && !resized && (reduced || ms - last < 50)) return
    if (resized) {
      const scale = Math.min(devicePixelRatio, W / canvas.clientWidth, 2)
      renderer.setSize(canvas.clientWidth * scale, canvas.clientHeight * scale, false)
      resized = false
    }
    last = ms
    const t = reduced ? 0 : ms / 1000
    // In the lit room the two precomputed exposures are sufficient. Leave
    // only transparent dust and rain on the canvas until candle mode starts.
    room.visible = night
    if (night) illuminate(x, y, t, lamp, moved)
    move(t, night)
    renderer.render(scene, camera)
    if (lastNight === undefined) canvas.parentElement.classList.add('lit')
    lastX = x
    lastY = y
    lastNight = night
    lastLamp = lamp
  })
}
