import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import * as THREE from 'three'
import { layoutFor } from '../office/layouts.js'
import { H, furnish, orbDepth } from '../office/room.js'

test('the upper book spines stay upright and clear of the rail above them', async () => {
  // Follow the dark seam beside the gilt volume from top to bottom. Measure
  // from the right edge so the same points work on the swinging door.
  for (const [id, inset, top, bottom] of [
    ['phone', 37, 199, 280],
    ['portrait', 52, 44, 127],
    ['square', 42, 0, 70],
    ['landscape', 48, 0, 40],
  ]) {
    const layers = ['study', 'unlit']
    if (id === 'phone' || id === 'portrait') layers.push('shelves')
    for (const layer of layers) {
      const name = id + '-' + layer
      const { data, info } = await sharp('dist/assets/' + name + '.webp')
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true })
      function brightness(x, y) {
        let total = 0
        for (let row = y; row < y + 8; row++) {
          const i = (row + 1) * info.width - inset + x
          total += data[i - 1] + data[i] + data[i + 1]
        }
        return total / 24
      }
      if (top >= 30) assert.ok(brightness(7, top - 30) < 10, name + ' shadow above the book')
      for (const y of [top, Math.round((top + bottom) / 2), bottom]) {
        assert.ok(brightness(7, y) > brightness(0, y) + 12, name + ' spine at y=' + y)
      }
    }
  }
})

test('phone shelf relief follows the painted ledge without crossing book spines', () => {
  const layout = layoutFor(380, 820)
  const scene = new THREE.Scene()
  const wood = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  furnish(scene, { wood }, new THREE.BoxGeometry(), layout)
  const mesh = scene.children.find((child) => child.material === wood)
  function depth(x, y) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, H - y, 1000), new THREE.Vector3(0, 0, -1))
    return ray.intersectObject(mesh)[0].point.z
  }

  // The same horizontal line passes through a spine on the left and
  // the rising shelf on the right in phone-shelves.webp.
  assert.equal(depth(670, 143), 225)
  assert.ok(depth(750, 143) > 225)
  assert.ok(depth(670, 191) > 225)
  assert.equal(depth(750, 191), 225)
  assert.equal(depth(670, 430), 225)
  assert.ok(depth(670, 448) > 225)
  assert.ok(depth(750, 430) > 225)
  assert.equal(depth(750, 448), 225)
  assert.equal(depth(670, 758), 225)
  assert.ok(orbDepth(759, 20, layout) > depth(759, 20))
})
