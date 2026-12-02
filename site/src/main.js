import { animate, stagger, utils } from 'animejs'

import { mount as mountLanguages } from './i18n.js'
import { createLedger } from './ledger.js'

// the stylesheet hides the copy only under this class, so a page without JavaScript still reads
document.documentElement.classList.add('js')

/**
 * Two jobs on one page: the scene goes behind everything, and the copy arrives as you reach it.
 * Both are decoration, so both are optional. If the scene cannot start, the page is a page.
 */

const scrollProgress = () => {
  const travel = document.documentElement.scrollHeight - window.innerHeight
  return travel <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / travel))
}

/**
 * The reveal: a section's own contents rise a little and settle as it enters. `anime.js` writes the
 * transform, and the stylesheet keeps every element readable if this never runs.
 */
const reveal = (reduced) => {
  const targets = document.querySelectorAll('[data-reveal]')
  if (targets.length === 0) {
    return
  }

  if (reduced.matches) {
    for (const node of targets) {
      node.style.opacity = '1'
      node.style.transform = 'none'
    }
    return
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue
        }

        const rows = entry.target.querySelectorAll('[data-rise]')
        utils.set(rows, { opacity: 0, translateY: 14 })

        animate(rows, {
          opacity: 1,
          translateY: 0,
          duration: 620,
          delay: stagger(70),
          ease: 'out(3)',
        })

        observer.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
  )

  for (const node of targets) {
    observer.observe(node)
  }
}

/** The bar at the top fills as the page is read: the one honest progress a one-pager has. */
const progress = (reduced) => {
  const bar = document.querySelector('[data-progress]')
  if (bar === null) {
    return
  }

  let last = -1
  const paint = () => {
    const value = Math.round(scrollProgress() * 100)
    if (value !== last) {
      last = value
      bar.style.transform = `scaleX(${String(value / 100)})`
    }
  }

  paint()
  if (!reduced.matches) {
    window.addEventListener('scroll', paint, { passive: true })
  }
}

const ledger = createLedger()

if (ledger !== null) {
  const reduced = ledger.reduced

  ledger.setScroll(scrollProgress())

  window.addEventListener(
    'scroll',
    () => {
      ledger.setScroll(scrollProgress())
    },
    { passive: true },
  )

  window.addEventListener(
    'pointermove',
    (event) => {
      ledger.setPointer(event.clientX / window.innerWidth, event.clientY / window.innerHeight)
    },
    { passive: true },
  )

  window.addEventListener('resize', () => {
    ledger.resize()
  })

  // a hidden tab costs nothing: no loop, no paint
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      ledger.stop()
    } else {
      ledger.start()
    }
  })

  // the tokens are the source of every colour, so a scheme flip repaints the scene too
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    ledger.repaint()
  })

  if (reduced.matches) {
    ledger.still()
  } else {
    ledger.start()
  }

  reduced.addEventListener('change', () => {
    ledger.stop()
    if (reduced.matches) {
      ledger.still()
    } else {
      ledger.start()
    }
  })
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
mountLanguages()
reveal(reduced)
progress(reduced)
