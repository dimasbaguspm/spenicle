import { useEffect, useRef, useState } from 'react'

import { usePalette } from '@/app/providers'
import { sceneIndex } from './scenes'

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
export function ShellAtmosphere() {
  const { palette } = usePalette()
  const canvas = useRef<HTMLCanvasElement>(null)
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
    let stop: (() => void) | undefined
    const target = canvas.current

    void (async () => {
      try {
        const { startAtmosphere } = await import('./engine')

        if (!cancelled) {
          stop = startAtmosphere(target, sceneIndex(palette))
        }
      } catch {
        /* the CSS aura stays as the fallback when the scene chunk cannot load */
      }
    })()

    return () => {
      cancelled = true
      stop?.()
    }
  }, [palette, reduced])

  return (
    <div aria-hidden="true" className="shell-atmosphere">
      <span className="shell-atmosphere-orb shell-atmosphere-orb-a" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-b" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-c" />
      <canvas ref={canvas} className="shell-atmosphere-canvas" />
    </div>
  )
}
