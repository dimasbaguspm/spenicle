/**
 * The background is the thesis, drawn abstractly: two stacks of plates that always hold the same
 * number, joined by one bar. That is what a double-entry ledger is, and the drawing never states
 * anything that is not true of the product.
 *
 * Canvas 2D with a hand-rolled orthographic camera, not WebGL and not a 3D library: the scene is
 * about thirty plates, and a shader for that would cost more than the page it sits behind. Two
 * angles, one multiply to project, one sort for depth.
 *
 * Nothing here is load bearing. No canvas, no JavaScript, a metered connection or a reduced-motion
 * preference all end at a still frame or at nothing at all, and the page reads the same.
 *
 * Units: the scene is measured in world units and `view.scale` is pixels per unit. Nothing in the
 * geometry is allowed to know about pixels, or a phone and a desk would draw different scenes.
 */
;(() => {
  const canvas = document.getElementById('ledger')
  if (!(canvas instanceof HTMLCanvasElement)) {
    return
  }

  const ctx = canvas.getContext('2d', { alpha: true })
  if (ctx === null) {
    return
  }

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  const scheme = window.matchMedia('(prefers-color-scheme: light)')
  // a metered connection is not the place for a decoration: one frame, then stop
  const frugal = navigator.connection?.saveData === true

  /** The three colours, read off the page's own tokens so light and dark need no second copy. */
  let ink = { far: '63 59 52', near: '87 82 74', mark: '224 192 120' }

  const hexToRgb = (hex) => {
    const value = hex.trim().replace('#', '')
    const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value
    const n = Number.parseInt(full, 16)

    return Number.isNaN(n) || full.length !== 6
      ? '128 128 128'
      : `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
  }

  const readInk = () => {
    const style = getComputedStyle(document.documentElement)
    const far = hexToRgb(style.getPropertyValue('--border'))
    ink = {
      far,
      near: hexToRgb(style.getPropertyValue('--border-strong') || '#57524a'),
      mark: hexToRgb(style.getPropertyValue('--accent') || '#e0c078'),
    }
  }

  const view = {
    width: 0,
    height: 0,
    scale: 100,
    scroll: 0,
    wantYaw: 0,
    wantPitch: 0,
    haveYaw: 0,
    havePitch: 0,
    yaw: -0.42,
    pitch: -0.6,
  }

  /** Pixels per world unit: one rule for a phone and a desk, so the scene reads the same. */
  const scaleFor = (width, height) =>
    Math.max(64, Math.min(180, Math.min(width * 0.24, height * 0.3)))

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    view.width = canvas.clientWidth
    view.height = canvas.clientHeight
    view.scale = scaleFor(view.width, view.height)
    canvas.width = Math.round(view.width * ratio)
    canvas.height = Math.round(view.height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  /** World to screen. X right, Y up, Z toward the viewer: yaw, then pitch, then flatten. */
  const project = (x, y, z) => {
    const cosYaw = Math.cos(view.yaw)
    const sinYaw = Math.sin(view.yaw)
    const x1 = x * cosYaw + z * sinYaw
    const z1 = -x * sinYaw + z * cosYaw

    const cosPitch = Math.cos(view.pitch)
    const sinPitch = Math.sin(view.pitch)
    const y2 = y * cosPitch - z1 * sinPitch
    const z2 = y * sinPitch + z1 * cosPitch

    return {
      sx: view.width / 2 + x1 * view.scale,
      sy: view.height / 2 - y2 * view.scale,
      depth: z2,
    }
  }

  /** One plate: a rim then a lit face, so a stack reads as depth and not as flat circles. */
  const plate = (sx, sy, radius, thickness, alpha) => {
    const minor = Math.max(1, radius * Math.abs(Math.sin(view.pitch)))
    const lift = Math.max(1, thickness * Math.cos(view.pitch))

    ctx.beginPath()
    ctx.ellipse(sx, sy, radius, minor, 0, 0, Math.PI)
    ctx.lineTo(sx - radius, sy - lift)
    ctx.ellipse(sx, sy - lift, radius, minor, 0, Math.PI, 0, true)
    ctx.closePath()
    ctx.fillStyle = `rgb(${ink.far} / ${alpha * 0.55})`
    ctx.fill()

    ctx.beginPath()
    ctx.ellipse(sx, sy - lift, radius, minor, 0, 0, Math.PI * 2)
    ctx.fillStyle = `rgb(${ink.near} / ${alpha})`
    ctx.fill()
  }

  /** One stack, floor up. Returns its projected top so the bar can find it. */
  const stack = (originX, count, radius, gap, alpha) => {
    const drawn = []

    for (let index = 0; index < count; index += 1) {
      drawn.push({ ...project(originX, index * gap, 0), height: index })
    }

    drawn.sort((left, right) => right.depth - left.depth)
    for (const item of drawn) {
      plate(item.sx, item.sy, radius * view.scale, gap * view.scale * 0.55, alpha)
    }

    return project(originX, count * gap, 0)
  }

  /** The bar that joins the two stacks, and the two marks that say where it lands. */
  const beam = (left, right, alpha) => {
    ctx.beginPath()
    ctx.moveTo(left.sx, left.sy)
    ctx.lineTo(right.sx, right.sy)
    ctx.strokeStyle = `rgb(${ink.mark} / ${alpha})`
    ctx.lineWidth = 1.25
    ctx.stroke()

    for (const end of [left, right]) {
      ctx.beginPath()
      ctx.arc(end.sx, end.sy, 2.2, 0, Math.PI * 2)
      ctx.fillStyle = `rgb(${ink.mark} / ${Math.min(1, alpha + 0.2)})`
      ctx.fill()
    }
  }

  /** A faint floor, only as far as it helps the eye place the stacks in space. */
  const floor = (alpha) => {
    ctx.strokeStyle = `rgb(${ink.far} / ${alpha})`
    ctx.lineWidth = 1

    for (let line = -2; line <= 2; line += 1) {
      const from = project(-1.6, 0, line * 0.5)
      const to = project(1.6, 0, line * 0.5)
      ctx.beginPath()
      ctx.moveTo(from.sx, from.sy)
      ctx.lineTo(to.sx, to.sy)
      ctx.stroke()
    }
  }

  /** What the scroll means: a few plates at the top, a year of them at the bottom, never unequal. */
  const draw = () => {
    ctx.clearRect(0, 0, view.width, view.height)

    const count = 4 + Math.round(view.scroll * 9)
    const radius = 0.3
    const gap = 0.2
    const spread = 0.9
    const alpha = 0.42

    floor(0.4)

    const left = stack(-spread, count, radius, gap, alpha)
    const right = stack(spread, count, radius, gap, alpha)
    beam(left, right, 0.5)
  }

  let frame = 0
  let running = false

  const tick = () => {
    view.haveYaw += (view.wantYaw - view.haveYaw) * 0.06
    view.havePitch += (view.wantPitch - view.havePitch) * 0.06
    view.yaw = -0.42 + view.haveYaw + view.scroll * 0.3
    view.pitch = -0.6 + view.havePitch
    draw()
    frame = requestAnimationFrame(tick)
  }

  const start = () => {
    if (running || calm.matches || frugal) {
      return
    }

    running = true
    frame = requestAnimationFrame(tick)
  }

  const stop = () => {
    running = false
    cancelAnimationFrame(frame)
  }

  const onScroll = () => {
    const travel = document.documentElement.scrollHeight - window.innerHeight
    view.scroll = travel <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / travel))
  }

  const onPointer = (event) => {
    view.wantYaw = (event.clientX / window.innerWidth - 0.5) * 0.3
    view.wantPitch = (event.clientY / window.innerHeight - 0.5) * -0.18
  }

  const still = () => {
    view.yaw = -0.42 + view.scroll * 0.3
    view.pitch = -0.6
    draw()
  }

  readInk()
  resize()
  onScroll()

  if (calm.matches || frugal) {
    still()
  } else {
    start()
  }

  window.addEventListener('resize', () => {
    resize()
    if (!running) {
      still()
    }
  })

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointermove', onPointer, { passive: true })

  calm.addEventListener('change', () => {
    stop()
    if (calm.matches) {
      still()
    } else {
      start()
    }
  })

  scheme.addEventListener('change', () => {
    readInk()
    if (!running) {
      still()
    }
  })

  // a hidden tab draws nothing: a loop easing toward a pointer nobody moves is waste
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop()
    } else {
      start()
    }
  })
})()
