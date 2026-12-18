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

export function startAtmosphere(canvas: HTMLCanvasElement, scene: number): () => void {
  let renderer: WebGLRenderer

  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    })
  } catch {
    return () => {}
  }

  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))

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
  const speed = 8.5 / ambientSeconds()

  const resize = () => {
    const width = Math.max(canvas.clientWidth, 1)
    const height = Math.max(canvas.clientHeight, 1)

    renderer.setSize(width, height, false)
    uniforms.uResolution.value.set(width, height)
  }

  resize()
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize)
  observer?.observe(canvas)

  let frame = 0
  let last = performance.now()
  let elapsed = 0

  const paint = (now: number) => {
    if (document.hidden) {
      last = now
      frame = requestAnimationFrame(paint)
      return
    }

    elapsed += ((now - last) / 1000) * speed
    last = now
    uniforms.uTime.value = elapsed % 3600
    renderer.render(scene3d, camera)
    frame = requestAnimationFrame(paint)
  }

  frame = requestAnimationFrame(paint)

  return () => {
    cancelAnimationFrame(frame)
    observer?.disconnect()
    geometry.dispose()
    material.dispose()
    renderer.dispose()
  }
}
