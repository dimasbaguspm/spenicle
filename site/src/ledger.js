/**
 * The background is the thesis, in three dimensions: two stacks of plates that always hold the same
 * number, joined by one bar that never leans. That is what a double-entry ledger is, and the scene
 * states nothing that is not true of the product.
 *
 * Three.js for the real thing: a perspective camera the pointer actually moves, a light that gives
 * the plates a top and a rim, and fog so the scene ends instead of being cut off by the viewport.
 *
 * Nothing here is load bearing. Without WebGL the page gets no canvas at all, and with
 * `prefers-reduced-motion` it gets one still frame instead of a loop.
 */
import * as THREE from 'three'

/** The palette, read from the stylesheet so light and dark need no second copy. */
const palette = () => {
  const style = getComputedStyle(document.documentElement)
  const read = (name, fallback) => new THREE.Color(style.getPropertyValue(name).trim() || fallback)

  return {
    plate: read('--border-strong', '#57524a'),
    rim: read('--border', '#3f3b34'),
    brass: read('--accent', '#e0c078'),
    surface: read('--surface', '#1e1b18'),
  }
}

/**
 * The scene, built once. Every plate is a short cylinder, so a stack has a lit face and a shadowed
 * side and reads as depth without a texture.
 */
export function createLedger() {
  const canvas = document.getElementById('ledger')
  if (!(canvas instanceof HTMLCanvasElement)) {
    return null
  }

  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  } catch {
    return null
  }

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  let ink = palette()

  const plateGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 40)
  const leftMaterial = new THREE.MeshStandardMaterial({ color: ink.plate, roughness: 0.72 })
  const rightMaterial = new THREE.MeshStandardMaterial({ color: ink.plate, roughness: 0.72 })

  const leftStack = new THREE.Group()
  const rightStack = new THREE.Group()
  leftStack.position.x = -0.95
  rightStack.position.x = 0.95
  scene.add(leftStack, rightStack)

  /** The bar: one thin box between the two stack tops, plus a bead at each end. */
  const beam = new THREE.Group()
  const barGeometry = new THREE.BoxGeometry(1, 0.035, 0.035)
  const barMaterial = new THREE.MeshStandardMaterial({
    color: ink.brass,
    roughness: 0.35,
    metalness: 0.5,
  })
  const bar = new THREE.Mesh(barGeometry, barMaterial)
  beam.add(bar)
  const beadGeometry = new THREE.SphereGeometry(0.055, 18, 18)
  const beadLeft = new THREE.Mesh(beadGeometry, barMaterial)
  const beadRight = new THREE.Mesh(beadGeometry, barMaterial)
  beam.add(beadLeft, beadRight)
  scene.add(beam)

  // light: a warm key from above and a cool fill, so a plate has a top and a side
  const key = new THREE.DirectionalLight(0xffffff, 1.5)
  key.position.set(2.4, 4, 2.2)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xb9c6d8, 0.55)
  fill.position.set(-3, 1.2, -2)
  scene.add(fill)
  scene.add(new THREE.AmbientLight(0xffffff, 0.35))

  /**
   * The dust: fine specks drifting through the light, so the space on either side of the two stacks
   * is not empty. Points, not spheres, at a pixel or two each, faint enough to never read as dots.
   */
  const dustCount = 1100
  const dustGeometry = new THREE.BufferGeometry()
  const dustPositions = new Float32Array(dustCount * 3)
  const dustDrift = new Float32Array(dustCount)
  const dustSpread = 9

  for (let index = 0; index < dustCount; index += 1) {
    dustPositions[index * 3] = (Math.random() - 0.5) * dustSpread
    dustPositions[index * 3 + 1] = Math.random() * 7 - 1.2
    dustPositions[index * 3 + 2] = (Math.random() - 0.5) * dustSpread
    dustDrift[index] = 0.15 + Math.random() * 0.5
  }

  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))

  const dustMaterial = new THREE.PointsMaterial({
    color: ink.brass,
    size: 0.022,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const dust = new THREE.Points(dustGeometry, dustMaterial)
  scene.add(dust)

  let count = 0

  /** Both stacks are built from the same count, so they cannot disagree. */
  const build = (next) => {
    for (const stack of [leftStack, rightStack]) {
      while (stack.children.length > next) {
        stack.remove(stack.children[stack.children.length - 1])
      }

      while (stack.children.length < next) {
        const index = stack.children.length
        const mesh = new THREE.Mesh(plateGeometry, stack === leftStack ? leftMaterial : rightMaterial)
        mesh.position.y = index * 0.17
        stack.add(mesh)
      }
    }

    count = next

    const top = (next - 1) * 0.17 + 0.1
    const reach = 0.95 * 2
    bar.scale.x = reach
    bar.position.y = top
    beadLeft.position.set(-0.95, top, 0)
    beadRight.position.set(0.95, top, 0)

    // fog matches the page, so the floor and the far plates dissolve into it
    scene.fog = new THREE.Fog(ink.surface, 6, 12)
  }

  const resize = () => {
    const width = window.innerWidth
    const height = window.innerHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }

  /** Where the reader is on the page, and where the pointer is over it. Both eased, both cheap. */
  const state = { scroll: 0, yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, spin: 0 }

  /** Drift the dust sideways and lift it, wrapping at the edges so it never runs out. */
  const moveDust = (seconds) => {
    const position = dustGeometry.getAttribute('position')

    for (let index = 0; index < dustCount; index += 1) {
      const offset = index * 3
      position.array[offset] += dustDrift[index] * seconds * 0.5
      position.array[offset + 1] += dustDrift[index] * seconds * 0.12

      if (position.array[offset] > dustSpread / 2) {
        position.array[offset] = -dustSpread / 2
      }

      if (position.array[offset + 1] > 6) {
        position.array[offset + 1] = -1.2
      }
    }

    position.needsUpdate = true
  }

  const render = () => {
    renderer.render(scene, camera)
  }

  let last = 0

  const frame = (now = 0) => {
    const seconds = last === 0 ? 0.016 : Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now

    state.yaw += (state.wantYaw - state.yaw) * 0.07
    state.pitch += (state.wantPitch - state.pitch) * 0.07
    state.spin += 0.0012

    const orbit = 0.9 + state.radius + state.yaw
    const lift = 2.5 + state.scroll * 1.9 + state.pitch

    camera.position.set(Math.sin(orbit) * 4.1, lift, Math.cos(orbit) * 4.1)
    camera.lookAt(0, Math.min(1.4, count * 0.085), 0)
    moveDust(seconds)
    dustMaterial.opacity = 0.34 + state.scroll * 0.22
    render()
  }

  state.radius = 0

  let running = false
  let handle = 0

  const loop = (now) => {
    frame(now)
    handle = requestAnimationFrame(loop)
  }

  const start = () => {
    if (running || reduced.matches) {
      return
    }

    running = true
    handle = requestAnimationFrame(loop)
  }

  const stop = () => {
    running = false
    cancelAnimationFrame(handle)
  }

  build(4)
  resize()

  return {
    /** Scroll fills the ledger: four plates at the top of the page, thirteen at the bottom. */
    setScroll(progress) {
      state.scroll = progress
      const next = 4 + Math.round(progress * 9)
      if (next !== count) {
        build(next)
      }
    },
    setPointer(x, y) {
      state.wantYaw = (x - 0.5) * 0.9
      state.wantPitch = (y - 0.5) * 0.6
    },
    repaint() {
      ink = palette()
      dustMaterial.color = ink.brass
      leftMaterial.color = ink.plate
      rightMaterial.color = ink.plate
      barMaterial.color = ink.brass
      scene.fog = new THREE.Fog(ink.surface, 6, 12)
      render()
    },
    resize,
    start,
    stop,
    still() {
      camera.position.set(Math.sin(0.9) * 4.1, 2.5, Math.cos(0.9) * 4.1)
      camera.lookAt(0, 0.5, 0)
      render()
    },
    get reduced() {
      return reduced
    },
    render,
  }
}
