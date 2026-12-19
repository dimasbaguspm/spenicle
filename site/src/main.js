import './styles/fonts.css'
import './styles/palettes.css'
import '../../web/src/styles/fonts.css'
import './styles/site.css'

import { startAtmosphere } from '@/app/layouts/atmosphere/engine'
import { en as appEn } from '@/shared/i18n/locales/en'
import { id as appId } from '@/shared/i18n/locales/id'
import {
  defaultProfile,
  sceneCategories,
  sceneStyleIds,
  scenes,
  sceneDefinition,
} from '@/shared/theme/atmosphere'
import { fonts } from '@/shared/theme/fonts'
import { palettes } from '@/shared/theme/palettes'

import { applyLanguage, detect, translate } from './i18n.js'
import { LANG_KEY, mountLanguageMenu } from './language-menu.js'
import { DEFAULT_LOOK, parseLook, serializeLook } from './look.js'
import { slides } from './previews.js'

document.documentElement.classList.add('js')

const STORAGE_KEY = 'spenicle.site.look'
const categoryLabels = {
  en: {
    cosmos: 'Sky',
    weather: 'Weather',
    water: 'Water',
    nature: 'Nature',
    earth: 'Earth & fire',
    light: 'Light',
  },
  id: {
    cosmos: 'Langit',
    weather: 'Cuaca',
    water: 'Air',
    nature: 'Alam',
    earth: 'Bumi & api',
    light: 'Cahaya',
  },
}

const readKey = (catalog, path) =>
  path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), catalog)

const appCatalog = () => (language === 'id' ? appId : appEn)
const paletteName = (id) =>
  readKey(appCatalog(), palettes.find((palette) => palette.id === id)?.labelKey ?? '') ?? id
const paletteCaption = (id) =>
  readKey(appCatalog(), palettes.find((palette) => palette.id === id)?.captionKey ?? '') ?? ''
const fontName = (id) =>
  readKey(appCatalog(), fonts.find((font) => font.id === id)?.labelKey ?? '') ?? id
const fontCaption = (id) =>
  readKey(appCatalog(), fonts.find((font) => font.id === id)?.captionKey ?? '') ?? ''
const sceneName = (id) => appCatalog()?.theme?.scenes?.[id]?.name ?? id
const sceneStory = (id) => appCatalog()?.theme?.scenes?.[id]?.story ?? ''
const styleName = (id) => appCatalog()?.theme?.sceneStyles?.[id] ?? id
const styleCaption = (id) => appCatalog()?.theme?.sceneStyles?.[`${id}Caption`] ?? ''

const fontPair = {
  spenicle: { en: 'Inter and JetBrains Mono', id: 'Inter dan JetBrains Mono' },
  jakarta: { en: 'Plus Jakarta Sans and JetBrains Mono', id: 'Plus Jakarta Sans dan JetBrains Mono' },
  'jakarta-editorial': {
    en: 'Plus Jakarta Sans and Fraunces',
    id: 'Plus Jakarta Sans dan Fraunces',
  },
  ledger: { en: 'IBM Plex Sans and IBM Plex Mono', id: 'IBM Plex Sans dan IBM Plex Mono' },
  journal: { en: 'Fraunces and Source Sans 3', id: 'Fraunces dan Source Sans 3' },
  studio: { en: 'Manrope and DM Mono', id: 'Manrope dan DM Mono' },
  clear: { en: 'Atkinson Hyperlegible Next', id: 'Atkinson Hyperlegible Next' },
  system: { en: 'System fonts', id: 'Font sistem' },
}

const fontPairName = (id) => fontPair[id]?.[language] ?? fontName(id)

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const queryEls = (selector) => [...document.querySelectorAll(selector)]

const state = parseLook(window.location.search, window.localStorage.getItem(STORAGE_KEY))
let language = detect(
  window.location.search,
  window.localStorage.getItem(LANG_KEY),
  navigator.languages ?? [navigator.language ?? 'en'],
)
let activeCategory = 'all'
let copied = false
let controller = null
let refreshPreview = () => {}
let refreshScrollLayout = () => {}

const canvas = document.getElementById('atmosphere')
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const root = document.documentElement
const baseUrl = import.meta.env.BASE_URL

const syncUrl = () => {
  const query = new URLSearchParams(serializeLook(state))
  query.set('lang', language)
  window.history.replaceState(null, '', `?${query.toString()}`)
}

const persist = () => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* storage can be blocked; the page still works */
  }
  syncUrl()
}

const profile = () => ({
  style: state.style,
  density: state.density,
  velocity: state.velocity,
  opacity: state.opacity,
})

const sceneToApply = () => ({ scene: state.scene, ...profile() })

const pushScene = () => {
  document
    .querySelector('.scene-wrap')
    ?.style.setProperty('--atmosphere-opacity', String(state.opacity / 180))
  if (controller === null) {
    return
  }
  controller.setScene(state.scene)
  controller.setControls(profile())
  controller.refreshColors()
}

const updateThemeColor = () => {
  const surface = getComputedStyle(root).getPropertyValue('--app-surface').trim()
  if (surface !== '') {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface)
  }
}

const paintLabels = () => {
  const palette = paletteName(state.palette)
  const font = fontName(state.font)
  const scene = sceneName(state.scene)
  const style = styleName(state.style)

  queryEls('[data-look-palette]').forEach((node) => {
    node.textContent = palette
  })
  queryEls('[data-look-caption]').forEach((node) => {
    node.textContent = paletteCaption(state.palette)
  })
  queryEls('[data-look-font]').forEach((node) => {
    node.textContent = font
  })
  queryEls('[data-look-scene]').forEach((node) => {
    node.textContent = scene
  })
  queryEls('[data-look-style]').forEach((node) => {
    node.textContent = style
  })
  queryEls('[data-look-hero-palette]').forEach((node) => {
    node.textContent = palette
  })
  queryEls('[data-look-hero-font]').forEach((node) => {
    node.textContent = fontPairName(state.font)
  })
  queryEls('[data-look-hero-scene]').forEach((node) => {
    node.textContent = scene
  })
}

const paintPressed = () => {
  queryEls('[data-palette-grid] [data-palette]').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.palette === state.palette))
  })
  queryEls('[data-font-grid] [data-font]').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.font === state.font))
  })
  queryEls('[data-scene-grid] [data-scene]').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.scene === state.scene))
  })
  queryEls('[data-style-picker] [data-style]').forEach((node) => {
    node.setAttribute('aria-pressed', String(node.dataset.style === state.style))
  })

  const controls = { density: state.density, velocity: state.velocity, opacity: state.opacity }
  for (const [name, value] of Object.entries(controls)) {
    const input = document.querySelector(`[data-control="${name}"]`)
    const output = document.querySelector(`[data-output="${name}"]`)
    if (input instanceof HTMLInputElement) {
      input.value = String(value)
    }
    if (output instanceof HTMLOutputElement) {
      output.textContent = String(value)
    }
  }
}

const applyPalette = () => {
  root.dataset.palette = state.palette
  document
    .getElementById('favicon')
    ?.setAttribute('href', `${baseUrl}palettes/${state.palette}/favicon.svg`)
  updateThemeColor()
  controller?.refreshColors()
}

const applyFont = () => {
  root.dataset.font = state.font
}

const applyAll = () => {
  applyPalette()
  applyFont()
  paintLabels()
  paintPressed()
  pushScene()
  updateThemeColor()
  persist()
  refreshScrollLayout()
}

const renderPalettes = () => {
  const grid = document.querySelector('[data-palette-grid]')
  if (grid === null) {
    return
  }
  grid.innerHTML = palettes
    .map((palette) => {
      const id = palette.id
      return `
        <button class="palette-card" type="button" data-palette="${escapeHtml(id)}" aria-pressed="false">
          <span class="palette-card-dots" aria-hidden="true">
            <i style="background: var(--app-primary)"></i>
            <i style="background: var(--app-accent)"></i>
            <i style="background: var(--app-surface-raised)"></i>
            <i style="background: var(--app-chart-2)"></i>
          </span>
          <strong>${escapeHtml(paletteName(id))}</strong>
          <small>${escapeHtml(paletteCaption(id))}</small>
        </button>
      `
    })
    .join('')
}

const renderFonts = () => {
  const grid = document.querySelector('[data-font-grid]')
  if (grid === null) {
    return
  }
  grid.innerHTML = fonts
    .map((font) => {
      const id = font.id
      return `
        <button class="font-card" type="button" data-font="${escapeHtml(id)}" aria-pressed="false">
          <span class="font-card-sample">
            <span>Coffee</span>
            <span>35,000</span>
          </span>
          <strong>${escapeHtml(fontName(id))}</strong>
          <small>${escapeHtml(fontCaption(id))}</small>
        </button>
      `
    })
    .join('')
}

const renderSceneControls = () => {
  const styles = document.querySelector('[data-style-picker]')
  if (styles !== null) {
    styles.innerHTML = sceneStyleIds
      .map(
        (id) => `
          <button class="segment" type="button" data-style="${escapeHtml(id)}" aria-pressed="false">
            <strong>${escapeHtml(styleName(id))}</strong>
            <small>${escapeHtml(styleCaption(id))}</small>
          </button>
        `,
      )
      .join('')
  }
  paintPressed()
}

const renderCategories = () => {
  const tabs = document.querySelector('[data-category-tabs]')
  if (tabs === null) {
    return
  }
  const labels = categoryLabels[language] ?? categoryLabels.en
  const entries = [['all', language === 'id' ? 'Semua' : 'All'], ...sceneCategories.map((category) => [category, labels[category]])]
  tabs.innerHTML = entries
    .map(
      ([id, label]) => `
        <button class="category-tab" type="button" data-category="${escapeHtml(id)}" aria-pressed="${String(id === activeCategory)}">
          ${escapeHtml(label)}
        </button>
      `,
    )
    .join('')
}

const renderScenes = () => {
  const grid = document.querySelector('[data-scene-grid]')
  if (grid === null) {
    return
  }
  const visible =
    activeCategory === 'all' ? scenes : scenes.filter((scene) => scene.category === activeCategory)
  grid.innerHTML = visible
    .map((scene) => {
      const id = scene.id
      return `
        <button class="scene-card" type="button" data-scene="${escapeHtml(id)}" data-category="${escapeHtml(scene.category)}" aria-pressed="${String(id === state.scene)}">
          <span class="scene-art" aria-hidden="true"></span>
          <span class="scene-card-copy">
            <strong>${escapeHtml(sceneName(id))}</strong>
            <small>${escapeHtml(sceneStory(id))}</small>
          </span>
        </button>
      `
    })
    .join('')
}

const choosePalette = (id) => {
  if (!palettes.some((palette) => palette.id === id)) {
    return
  }
  state.palette = id
  const suggested = palettes.find((palette) => palette.id === id)?.scene
  if (!state.scenePicked && suggested && sceneDefinition(suggested)) {
    state.scene = suggested
    const next = defaultProfile(suggested)
    state.style = next.style
    state.density = next.density
    state.velocity = next.velocity
    state.opacity = next.opacity
  }
  applyAll()
}

const chooseFont = (id) => {
  if (!fonts.some((font) => font.id === id)) {
    return
  }
  state.font = id
  applyFont()
  paintLabels()
  paintPressed()
  persist()
  refreshScrollLayout()
}

const chooseScene = (id) => {
  if (!scenes.some((scene) => scene.id === id)) {
    return
  }
  state.scene = id
  state.scenePicked = true
  const next = defaultProfile(id)
  state.style = next.style
  state.density = next.density
  state.velocity = next.velocity
  state.opacity = next.opacity
  pushScene()
  paintLabels()
  paintPressed()
  persist()
}

const chooseStyle = (id) => {
  if (!sceneStyleIds.includes(id)) {
    return
  }
  state.style = id
  pushScene()
  paintLabels()
  paintPressed()
  persist()
}

const resetScene = () => {
  const next = defaultProfile(state.scene)
  state.style = next.style
  state.density = next.density
  state.velocity = next.velocity
  state.opacity = next.opacity
  pushScene()
  paintLabels()
  paintPressed()
  persist()
}

const resetAll = () => {
  Object.assign(state, { ...DEFAULT_LOOK })
  activeCategory = 'all'
  renderCategories()
  renderScenes()
  applyAll()
}

const mountTabs = () => {
  const tabs = queryEls('.tab')
  const panels = queryEls('.tab-panel')

  const select = (id) => {
    for (const tab of tabs) {
      const active = tab.dataset.tab === id
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.panel !== id
    }
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => select(tab.dataset.tab))
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        return
      }
      event.preventDefault()
      const index = tabs.indexOf(tab)
      let next = index
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
      if (event.key === 'Home') next = 0
      if (event.key === 'End') next = tabs.length - 1
      const target = tabs[next]
      select(target.dataset.tab)
      target.focus()
    })
  }
}

const clampUnit = (value) => Math.min(1, Math.max(0, value))

const mountScroll = () => {
  const hero = document.querySelector('[data-hero]')
  const promise = document.querySelector('[data-promise]')
  const lab = document.querySelector('[data-lab]')
  const features = document.querySelector('[data-features]')
  const difference = document.querySelector('[data-difference]')
  const peek = document.querySelector('[data-peek]')
  const steps = queryEls('.promise-step')
  const featureRows = features ? queryEls('.feature-row') : []
  const featureLinks = features ? queryEls('[data-feature-link]') : []
  const diffRows = difference ? queryEls('.diff-row') : []
  const termClauses = queryEls('.term-clause')
  const navLinks = queryEls('.nav-links a')

  let paintQueued = false
  let measureQueued = false
  let geometry = null
  let height = window.innerHeight
  let lastHero = ''
  let lastPromise = ''
  let lastLab = ''
  let lastFeature = -1
  let lastDiff = -1
  let lastTerm = -1
  let lastNav = -1

  const documentTop = (element) => {
    if (!element) {
      return null
    }
    return element.getBoundingClientRect().top + window.scrollY
  }

  const measure = () => {
    height = window.innerHeight
    geometry = {
      heroHeight: hero ? hero.offsetHeight : 1,
      promiseTop: documentTop(promise),
      promiseHeight: promise ? promise.offsetHeight : 1,
      labTop: documentTop(lab),
      labHeight: lab ? lab.offsetHeight : 1,
      featureTops: featureRows.map(documentTop),
      diffTops: diffRows.map(documentTop),
      termTops: termClauses.map(documentTop),
      navTops: navLinks.map((link) => {
        const href = link.getAttribute('href') ?? ''
        return href.startsWith('#') ? documentTop(document.querySelector(href)) : null
      }),
      navLine: (document.querySelector('.site-header')?.offsetHeight ?? 66) + 44,
      maxScroll: Math.max(0, document.documentElement.scrollHeight - height),
    }
  }

  const paint = () => {
    paintQueued = false
    if (geometry === null) {
      return
    }

    if (reduced.matches) {
      if (lastHero !== '0') {
        hero?.style.setProperty('--hero-shift', '0')
        lastHero = '0'
      }
      if (lastPromise !== '1') {
        promise?.style.setProperty('--promise-progress', '1')
        lastPromise = '1'
      }
      steps.forEach((step) => step.classList.add('is-active'))
      if (lastLab !== '0.5') {
        lab?.style.setProperty('--lab-scroll', '0.5')
        lastLab = '0.5'
      }
      peek?.classList.add('is-visible')
      return
    }

    const y = window.scrollY
    const h = height

    if (hero) {
      const value = clampUnit(y / Math.max(1, geometry.heroHeight)).toFixed(3)
      if (value !== lastHero) {
        hero.style.setProperty('--hero-shift', value)
        lastHero = value
      }
    }

    if (promise && geometry.promiseTop !== null) {
      const localTop = geometry.promiseTop - y
      const progress = clampUnit((h * 0.82 - localTop) / (h * 0.68))
      const value = progress.toFixed(3)
      if (value !== lastPromise) {
        promise.style.setProperty('--promise-progress', value)
        lastPromise = value
      }
      const activeCount = progress >= 0.6 ? 3 : progress >= 0.3 ? 2 : 1
      steps.forEach((step, index) => {
        const active = index < activeCount
        if (step.classList.contains('is-active') !== active) {
          step.classList.toggle('is-active', active)
        }
      })
    }

    if (lab && geometry.labTop !== null) {
      const localTop = geometry.labTop - y
      const progress = clampUnit((h - localTop) / (h + geometry.labHeight))
      const value = progress.toFixed(3)
      if (value !== lastLab) {
        lab.style.setProperty('--lab-scroll', value)
        lastLab = value
      }
    }

    if (features) {
      let active = 0
      for (let index = 0; index < geometry.featureTops.length; index += 1) {
        if (geometry.featureTops[index] - y <= h * 0.48) {
          active = index
        }
      }
      if (active !== lastFeature) {
        featureRows.forEach((row, index) => row.classList.toggle('is-active', index === active))
        featureLinks.forEach((link, index) => link.classList.toggle('is-active', index === active))
        lastFeature = active
      }
    }

    if (difference) {
      let active = 0
      for (let index = 0; index < geometry.diffTops.length; index += 1) {
        if (geometry.diffTops[index] - y <= h * 0.54) {
          active = index
        }
      }
      if (active !== lastDiff) {
        diffRows.forEach((row, index) => row.classList.toggle('is-active', index === active))
        lastDiff = active
      }
    }

    if (termClauses.length > 0) {
      let active = 0
      for (let index = 0; index < geometry.termTops.length; index += 1) {
        if (geometry.termTops[index] - y <= h * 0.58) {
          active = index
        }
      }
      if (active !== lastTerm) {
        termClauses.forEach((clause, index) => clause.classList.toggle('is-active', index === active))
        lastTerm = active
      }
    }

    if (navLinks.length > 0) {
      const atBottom = y >= geometry.maxScroll - 4
      let active = atBottom ? navLinks.length - 1 : 0
      if (!atBottom) {
        for (let index = 0; index < geometry.navTops.length; index += 1) {
          const top = geometry.navTops[index]
          if (top !== null && top - y <= geometry.navLine) {
            active = index
          }
        }
      }
      if (active !== lastNav) {
        navLinks.forEach((link, index) => {
          const current = index === active
          link.classList.toggle('is-current', current)
          if (current) {
            link.setAttribute('aria-current', 'location')
          } else {
            link.removeAttribute('aria-current')
          }
        })
        lastNav = active
      }
    }
  }

  const schedulePaint = () => {
    if (paintQueued) {
      return
    }
    paintQueued = true
    window.requestAnimationFrame(paint)
  }

  const scheduleMeasure = () => {
    if (measureQueued) {
      return
    }
    measureQueued = true
    window.requestAnimationFrame(() => {
      measureQueued = false
      measure()
      paint()
    })
  }

  window.addEventListener('scroll', schedulePaint, { passive: true })
  window.addEventListener('resize', scheduleMeasure, { passive: true })
  reduced.addEventListener('change', scheduleMeasure)
  if (document.fonts?.ready) {
    document.fonts.ready.then(scheduleMeasure).catch(() => {})
  }
  refreshScrollLayout = scheduleMeasure
  measure()
  paint()

  if (peek && 'IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue
          }
          peek.classList.add('is-visible')
          observer.disconnect()
        }
      },
      { threshold: 0.22 },
    )
    observer.observe(peek)
  } else {
    peek?.classList.add('is-visible')
  }
}

const mountPreview = () => {
  const shell = document.querySelector('[data-preview]')
  const openButton = document.querySelector('[data-preview-open]')
  const image = document.querySelector('[data-preview-image]')
  const title = document.querySelector('[data-preview-title]')
  const description = document.querySelector('[data-preview-description]')
  const count = document.querySelector('[data-preview-count]')
  const dialog = document.querySelector('[data-preview-dialog]')

  if (!shell || !openButton || !image || !title || !description || !count || !dialog) {
    return
  }

  const dialogImage = dialog.querySelector('[data-preview-dialog-image]')
  const dialogTitle = dialog.querySelector('[data-preview-dialog-title]')
  const dialogDescription = dialog.querySelector('[data-preview-dialog-description]')
  const dialogCount = dialog.querySelector('[data-preview-dialog-count]')
  const dialogClose = dialog.querySelector('[data-preview-close]')
  const dialogPrev = dialog.querySelector('[data-preview-prev]')
  const dialogNext = dialog.querySelector('[data-preview-next]')
  const stage = dialog.querySelector('[data-preview-stage]')
  const thumbs = dialog.querySelector('[data-preview-thumbs]')
  const dialogReduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let index = 0
  let timer = 0
  let paused = false

  thumbs.innerHTML = slides
    .map(
      (slide, slideIndex) =>
        `<button class="preview-thumb" type="button" role="tab" data-preview-thumb="${slideIndex}" aria-selected="false"><img src="${escapeHtml(slide.image)}" alt="" loading="lazy" /></button>`,
    )
    .join('')
  const thumbButtons = [...thumbs.querySelectorAll('[data-preview-thumb]')]

  const copyFor = (slide) => slide[language] ?? slide.en

  const paintPreview = () => {
    const slide = slides[index]
    const copy = copyFor(slide)
    const orientation = slide.portrait ? 'portrait' : 'landscape'
    image.src = slide.image
    image.alt = `${copy.title} preview`
    image.dataset.orientation = orientation
    title.textContent = copy.title
    description.textContent = copy.description
    count.textContent = `${index + 1} / ${slides.length}`
    if (dialogImage instanceof HTMLImageElement) {
      dialogImage.src = slide.image
      dialogImage.alt = `${copy.title} preview`
      dialogImage.dataset.orientation = orientation
    }
    if (dialogTitle) dialogTitle.textContent = copy.title
    if (dialogDescription) dialogDescription.textContent = copy.description
    if (dialogCount) dialogCount.textContent = `${index + 1} / ${slides.length}`
    thumbButtons.forEach((button, thumbIndex) => {
      const active = thumbIndex === index
      button.setAttribute('aria-selected', String(active))
      button.setAttribute('aria-label', copyFor(slides[thumbIndex]).title)
      button.classList.toggle('is-active', active)
    })
    if (dialog.open) {
      thumbButtons[index]?.scrollIntoView({
        behavior: dialogReduced.matches ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center',
      })
    }
  }

  const goTo = (next) => {
    index = (next + slides.length) % slides.length
    paintPreview()
  }

  const stopTimer = () => {
    window.clearInterval(timer)
    timer = 0
  }

  const startTimer = () => {
    stopTimer()
    if (dialogReduced.matches) {
      return
    }
    timer = window.setInterval(() => {
      if (!paused && !dialog.open && !document.hidden) {
        goTo(index + 1)
      }
    }, 5000)
  }

  const resetTimer = () => {
    startTimer()
  }

  const openDialog = () => {
    paused = true
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      dialog.setAttribute('open', '')
    }
    document.body.classList.add('preview-locked')
    paintPreview()
  }

  const closeDialog = () => {
    if (dialog.open && typeof dialog.close === 'function') {
      dialog.close()
    } else {
      dialog.removeAttribute('open')
      paused = false
      document.body.classList.remove('preview-locked')
      resetTimer()
    }
  }

  openButton.addEventListener('click', openDialog)
  dialogClose?.addEventListener('click', closeDialog)
  dialogPrev?.addEventListener('click', () => goTo(index - 1))
  dialogNext?.addEventListener('click', () => goTo(index + 1))
  thumbButtons.forEach((button, thumbIndex) => {
    button.addEventListener('click', () => {
      goTo(thumbIndex)
      resetTimer()
    })
  })
  dialog.addEventListener('close', () => {
    paused = false
    document.body.classList.remove('preview-locked')
    resetTimer()
  })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      closeDialog()
    }
  })
  dialog.addEventListener('keydown', (event) => {
    if (!dialog.open) {
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goTo(index - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      goTo(index + 1)
    }
  })

  if (stage) {
    let startX = null
    let startY = null
    stage.addEventListener(
      'pointerdown',
      (event) => {
        startX = event.clientX
        startY = event.clientY
      },
      { passive: true },
    )
    stage.addEventListener(
      'pointerup',
      (event) => {
        if (startX === null || startY === null) {
          return
        }
        const dx = event.clientX - startX
        const dy = event.clientY - startY
        startX = null
        startY = null
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          goTo(index + (dx < 0 ? 1 : -1))
        }
      },
      { passive: true },
    )
    stage.addEventListener('pointercancel', () => {
      startX = null
      startY = null
    })
  }

  const autoplayAllowed = () => !dialogReduced.matches
  dialogReduced.addEventListener('change', () => {
    if (autoplayAllowed()) {
      startTimer()
    } else {
      stopTimer()
    }
  })

  // warm the rest of the carousel after first paint so the 5s swap is instant
  window.setTimeout(() => {
    for (const slide of slides) {
      const preload = new Image()
      preload.src = slide.image
    }
  }, 600)

  paintPreview()
  startTimer()
  return paintPreview
}

const mountCopy = () => {
  const button = document.querySelector('[data-copy-snippet]')
  const label = document.querySelector('[data-copy-label]')
  const snippet = document.querySelector('[data-snippet]')

  if (!button || !label || !snippet) {
    return
  }

  button.addEventListener('click', async () => {
    const text = [...snippet.querySelectorAll('.snippet-text')]
      .map((line) => line.textContent ?? '')
      .join('\n')

    try {
      await navigator.clipboard.writeText(text)
      copied = true
      label.textContent = translate('Copied', language)
      button.classList.add('is-copied')
      window.setTimeout(() => {
        copied = false
        label.textContent = translate('Copy', language)
        button.classList.remove('is-copied')
      }, 1800)
    } catch {
      label.textContent = translate('Select and copy', language)
    }
  })
}

const mountLanguage = () => {
  let menu
  menu = mountLanguageMenu((next) => {
    if (next === language) {
      return
    }
    language = next
    try {
      window.localStorage.setItem(LANG_KEY, language)
    } catch {
      /* storage can be blocked; the page still works */
    }
    applyLanguage(language)
    if (!copied) {
      const copyLabel = document.querySelector('[data-copy-label]')
      if (copyLabel) {
        copyLabel.textContent = translate('Copy', language)
      }
    }
    renderPalettes()
    renderFonts()
    renderCategories()
    renderScenes()
    renderSceneControls()
    paintLabels()
    paintPressed()
    refreshPreview()
    refreshScrollLayout()
    syncUrl()
    menu.setLanguage(language)
  })
  menu.setLanguage(language)
}

const mount = () => {
  applyLanguage(language)
  renderPalettes()
  renderFonts()
  renderCategories()
  renderScenes()
  renderSceneControls()
  mountTabs()
  mountScroll()
  refreshPreview = mountPreview() ?? (() => {})
  mountCopy()
  mountLanguage()

  document.querySelector('[data-palette-grid]')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-palette]') : null
    if (target) {
      choosePalette(target.dataset.palette)
    }
  })
  document.querySelector('[data-font-grid]')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-font]') : null
    if (target) {
      chooseFont(target.dataset.font)
    }
  })
  document.querySelector('[data-category-tabs]')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-category]') : null
    if (target) {
      activeCategory = target.dataset.category
      renderCategories()
      renderScenes()
    }
  })
  document.querySelector('[data-scene-grid]')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-scene]') : null
    if (target) {
      chooseScene(target.dataset.scene)
    }
  })
  document.querySelector('[data-style-picker]')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-style]') : null
    if (target) {
      chooseStyle(target.dataset.style)
    }
  })
  for (const input of queryEls('[data-control]')) {
    input.addEventListener('input', () => {
      const key = input.dataset.control
      const number = Number(input.value)
      state[key] = Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : state[key]
      pushScene()
      paintPressed()
      persist()
    })
  }
  document.querySelector('[data-reset-scene]')?.addEventListener('click', resetScene)
  document.querySelector('[data-reset-all]')?.addEventListener('click', resetAll)

  root.dataset.palette = state.palette
  root.dataset.font = state.font
  controller = startAtmosphere(canvas, sceneToApply())
  if (reduced.matches) {
    controller.stop()
  }
  applyAll()
}

mount()
