import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'

import { useAtmosphere, usePalette } from '@/app/providers'
import type { SceneProfile } from '@/shared/theme/atmosphere'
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
 * One fixed, non-interactive layer behind the shell. The chosen scene owns the
 * canvas plus its style and fine tuning; CSS supplies the palette fallback and
 * reduced motion leaves the still layer alone.
 */
export const ShellAtmosphere = memo(function ShellAtmosphere() {
  const { palette } = usePalette()
  const { scene, profile } = useAtmosphere()
  const canvas = useRef<HTMLCanvasElement>(null)
  const handle = useRef<AtmosphereController | null>(null)
  const latest = useRef({ scene, profile })
  const [reduced, setReduced] = useState(preferredReduced)

  useEffect(() => {
    latest.current = { scene, profile }
  }, [scene, profile])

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
          const current = latest.current
          controller = startAtmosphere(target, {
            scene: current.scene,
            ...current.profile,
          })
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
    const controller = handle.current

    if (controller === null) {
      return
    }

    controller.setScene(scene)
    controller.refreshColors()
  }, [scene, palette])

  useEffect(() => {
    const controller = handle.current

    if (controller === null) {
      return
    }

    controller.setControls(profile as SceneProfile)
  }, [profile])

  const style = {
    '--atmosphere-opacity': String(profile.opacity / 180),
  } as CSSProperties

  return (
    <div aria-hidden="true" className="shell-atmosphere" style={style}>
      <span className="shell-atmosphere-orb shell-atmosphere-orb-a" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-b" />
      <span className="shell-atmosphere-orb shell-atmosphere-orb-c" />
      <canvas ref={canvas} className="shell-atmosphere-canvas" />
    </div>
  )
})
