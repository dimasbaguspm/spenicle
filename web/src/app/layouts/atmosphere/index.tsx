import { memo, useEffect, useRef, useState } from 'react'

import { usePalette } from '@/app/providers'
import { sceneIndex } from './scenes'
import type { AtmosphereController } from './engine'

function preferredReduced(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function webglAvailable(): boolean {
  return typeof window !== 'undefined' && 'WebGLRenderingContext' in window
}

/**
 * One fixed, non-interactive layer behind the shell. CSS supplies the palette pattern and aura
 * fallback; three.js draws the palette's signature scene on top when it can, and reduced motion
 * leaves the still CSS layer alone.
 */
export const ShellAtmosphere = memo(function ShellAtmosphere() {
  const { palette } = usePalette()
  const canvas = useRef<HTMLCanvasElement>(null)
  const handle = useRef<AtmosphereController | null>(null)
  const paletteRef = useRef(palette)
  const [reduced, setReduced] = useState(preferredReduced)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => {
      setReduced(media.matches)
    }
    media.addEventListener('change', onChange)

    return () => {
      media.removeEventListener('change', onChange)
    }
  }, [])

  useEffect(() => {
    if (reduced || !webglAvailable() || canvas.current === null) {
      return
    }

    let cancelled = false
    let controller: AtmosphereController | undefined
    const target = canvas.current

    void (async () => {
      try {
        const { startAtmosphere } = await import('./engine')

        if (!cancelled) {
          controller = startAtmosphere(target, sceneIndex(paletteRef.current))
          handle.current = controller
        }
      } catch {
        /* the CSS aura stays as the fallback when the scene chunk cannot load */
      }
    })()

    return () => {
      cancelled = true
      controller?.stop()

      if (handle.current === controller) {
        handle.current = null
      }
    }
  }, [reduced])

  useEffect(() => {
    paletteRef.current = palette
    const controller = handle.current

    if (controller === null) {
      return
    }

    controller.setScene(sceneIndex(palette))
    controller.refreshColors()
  }, [palette])

  return (
    <div aria-hidden="true" className="shell-atmosphere">
      <span className="shell-atmosphere-orb shell-atmosphere-orb-a" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-b" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-c" />
      <canvas ref={canvas} className="shell-atmosphere-canvas" />
    </div>
  )
})
