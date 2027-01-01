import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { layoutFor } from '../office/layouts.js'
import { H, furnish, orbDepth } from '../office/room.js'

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
  assert.equal(depth(670, 430), 225)
  assert.ok(depth(670, 448) > 225)
  assert.ok(depth(750, 430) > 225)
  assert.equal(depth(750, 448), 225)
  assert.equal(depth(670, 758), 225)
  assert.ok(orbDepth(759, 20, layout) > depth(759, 20))
})
