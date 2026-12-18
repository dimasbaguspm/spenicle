import {
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three'

import { fragmentShader, vertexShader } from './shaders'

const fallbackColors = {
  primary: '#c04a50',
  accent: '#e0c078',
  text: '#ece6d8',
}

export type AtmosphereController = {
  setScene: (scene: number) => void
  refreshColors: () => void
  stop: () => void
}

const noopController: AtmosphereController = {
  setScene: () => {},
  refreshColors: () => {},
  stop: () => {},
}

function readColor(name: keyof typeof fallbackColors): Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--app-${name}`).trim()

  try {
    return value === '' ? new Color(fallbackColors[name]) : new Color(value)
  } catch {
    return new Color(fallbackColors[name])
  }
}

function ambientSeconds(): number {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue('--app-motion-ambient')
    .trim()
  const parsed = Number.parseFloat(value)

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 12
}

function preventContextLoss(event: Event): void {
  event.preventDefault()
}

export function startAtmosphere(canvas: HTMLCanvasElement, scene: number): AtmosphereController {
  let renderer: WebGLRenderer

  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    })
  } catch {
    return noopController
  }

  renderer.setClearColor(0x000000, 0)
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const shortEdge = Math.min(window.innerWidth || 0, window.innerHeight || 0)
  const pixelRatioCap = shortEdge > 0 && shortEdge < 480 ? 1.1 : coarse ? 1.25 : 1.5
  const maxPixels = coarse ? 320_000 : 1_400_000
  const frameStep = coarse ? 1000 / 30 : 0

  const uniforms = {
    uTime: { value: 0 },
    uScene: { value: scene },
    uResolution: { value: new Vector2(1, 1) },
    uPrimary: { value: readColor('primary') },
    uAccent: { value: readColor('accent') },
    uText: { value: readColor('text') },
  }
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  const geometry = new PlaneGeometry(2, 2)
  const mesh = new Mesh(geometry, material)
  const scene3d = new Scene()
  scene3d.add(mesh)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  let speed = 8.5 / ambientSeconds()

  const resize = () => {
    const width = Math.max(canvas.clientWidth, 1)
    const height = Math.max(canvas.clientHeight, 1)
    const dpr = Math.min(window.devicePixelRatio || 1, pixelRatioCap)
    const budget = Math.sqrt(maxPixels / (width * height))

    renderer.setPixelRatio(Math.max(0.5, Math.min(dpr, budget)))
    renderer.setSize(width, height, false)
    uniforms.uResolution.value.set(width, height)
  }

  const onRestored = () => {
    resize()
  }

  resize()
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  observer?.observe(canvas)
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextlost', preventContextLoss)
  canvas.addEventListener('webglcontextrestored', onRestored)

  let frame = 0
  let last = performance.now()
  let lastDraw = last
  let elapsed = 0
  let stopped = false

  const paint = (now: number) => {
    if (stopped) {
      return
    }

    if (document.hidden) {
      last = now
      lastDraw = now
      frame = requestAnimationFrame(paint)
      return
    }

    const delta = Math.min((now - last) / 1000, 0.1)
    last = now

    if (frameStep > 0 && now - lastDraw < frameStep) {
      frame = requestAnimationFrame(paint)
      return
    }

    lastDraw = now
    elapsed += delta * speed
    uniforms.uTime.value = elapsed % 3600
    renderer.render(scene3d, camera)
    frame = requestAnimationFrame(paint)
  }

  frame = requestAnimationFrame(paint)

  return {
    setScene: (next) => {
      uniforms.uScene.value = next
    },
    refreshColors: () => {
      speed = 8.5 / ambientSeconds()
      uniforms.uPrimary.value.copy(readColor('primary'))
      uniforms.uAccent.value.copy(readColor('accent'))
      uniforms.uText.value.copy(readColor('text'))
    },
    stop: () => {
      stopped = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('webglcontextlost', preventContextLoss)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
