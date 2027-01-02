import { identity, project } from './layouts.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { softenOrbShadows } from './shadows.js'
import { W, H, furnish, orbDepth } from './room.js'

function atmosphere(scene) {
  const dust = new Float32Array(85 * 3)
  const motes = new THREE.BufferGeometry()
  motes.setAttribute('position', new THREE.BufferAttribute(dust, 3))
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
  points.frustumCulled = false
  scene.add(points)
  return (time, night, layout) => {
    points.visible = !night
    for (let i = 0; i < dust.length / 3; i++) {
      dust.set(
        [
          layout.width * (0.15 + ((i * 139) % 946) / W) + 14 * Math.sin(time * 0.44 + i),
          H - layout.height * (0.28 + ((i * 73 + time * (3 + (i % 5))) % 350) / H),
          535,
        ],
        i * 3,
      )
    }
    motes.attributes.position.needsUpdate = true
  }
}

function lighting(room, layout, map, emissiveMap, julian) {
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
  surfaces.pane = surfaces.glass.clone()
  surfaces.pane.transparent = true
  surfaces.pane.opacity = 0.72
  surfaces.paper = new THREE.MeshPhongMaterial({ color: 0xead9be, specular: 0x000000 })
  for (const surface of Object.values(surfaces)) surface.onBeforeCompile = softenOrbShadows
  furnish(room, surfaces, julian.scene.children[0].geometry.clone(), layout)
  const ambient = new THREE.HemisphereLight(0x9ab6ed, 0x9c8377, 0.48)
  const orb = new THREE.PointLight(0x9ce5ff, 156000, 700, 2)
  orb.castShadow = true
  orb.shadow.mapSize.set(512, 512)
  orb.shadow.camera.near = 2
  orb.shadow.normalBias = 1.45
  orb.shadow.bias = -0.0014
  orb.shadow.radius = 9
  orb.shadow.autoUpdate = false
  const bounce = new THREE.PointLight(0x9180ff, 16000, 475, 2)
  // The lamp's baked light includes the saturated reflection and light inside
  // the shade. Its down-light supplies local shadows on the 3D objects.
  const lamp = new THREE.SpotLight(0xffdb98, 88000, 595, 1.12, 0.78)
  const [x, y] = project(layout.lamp || identity, [452, 498, 0, 0])
  lamp.position.set(x, H - y, 274)
  lamp.target.position.set(x - 3, H - y - 204, 383)
  lamp.castShadow = true
  lamp.shadow.autoUpdate = false
  lamp.shadow.needsUpdate = true
  lamp.shadow.radius = 3
  lamp.shadow.normalBias = 1.4
  lamp.shadow.bias = -0.0004
  room.add(ambient, orb, bounce, lamp, lamp.target)
  return (x, y, t, lampOn, moved) => {
    lamp.intensity = lampOn ? 88000 : 0
    for (const mat of Object.values(surfaces)) mat.emissiveIntensity = lampOn ? 0.81 : 0
    const px = x * layout.width,
      py = y * layout.height
    orb.position.set(px, H - py, orbDepth(px, py, layout))
    orb.shadow.needsUpdate = moved
    orb.intensity = 156000 * (1 + 0.035 * Math.sin(t * 2.3))
    bounce.position.copy(orb.position)
    bounce.position.z += 82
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
  const julian = await new GLTFLoader().loadAsync('/assets/julian.glb')
  let current,
    illuminate,
    revision = 0
  async function changeProjection(layout) {
    const request = ++revision
    // Show the CSS light while the next pair of textures loads. A resize
    // back across the breakpoint may supersede this request.
    canvas.parentElement.classList.remove('lit')
    renderer.clear()
    illuminate = null
    room.traverse((object) => {
      object.geometry?.dispose()
      object.material?.dispose()
      object.material?.map?.dispose()
      object.material?.emissiveMap?.dispose()
      object.shadow?.dispose()
    })
    room.clear()
    camera.right = layout.width
    camera.bottom = H - layout.height
    camera.updateProjectionMatrix()
    const prefix = layout.table ? layout.id + '-' : ''
    const maps = await Promise.all(
      ['unlit', 'lamp'].map(async (name) => {
        const texture = await loader.loadAsync('/assets/' + prefix + name + '.webp')
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
      }),
    )
    if (request !== revision) {
      maps.forEach((map) => map.dispose())
      return
    }
    illuminate = lighting(room, layout, ...maps, julian)
    resized = true
  }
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
    if (current !== state.layout) {
      current = state.layout
      changeProjection(current).catch((err) => console.warn('Using the low-power office.', err))
    }
    const moved = resized || x !== lastX || y !== lastY || night !== lastNight
    if (!moved && lamp === lastLamp && !resized && (reduced || ms - last < 50)) return
    if (resized) {
      const scale = Math.min(devicePixelRatio, current.width / canvas.clientWidth, 2)
      renderer.setSize(canvas.clientWidth * scale, canvas.clientHeight * scale, false)
      resized = false
    }
    last = ms
    const t = reduced ? 0 : ms / 1000
    // In the lit room the two precomputed exposures are sufficient. Leave
    // only transparent dust on the canvas until orb mode starts.
    room.visible = night && !!illuminate
    if (room.visible) illuminate(x, y, t, lamp, moved)
    move(t, night, current)
    renderer.render(scene, camera)
    if (illuminate) canvas.parentElement.classList.add('lit')
    lastX = x
    lastY = y
    lastNight = night
    lastLamp = lamp
  })
}
