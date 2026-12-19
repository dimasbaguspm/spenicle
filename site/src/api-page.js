import './styles/fonts.css'
import './styles/palettes.css'
import '../../web/src/styles/fonts.css'
import './styles/site.css'

import { startAtmosphere } from '@/app/layouts/atmosphere/engine'
import swaggerCssUrl from 'swagger-ui-dist/swagger-ui.css?url'
import swaggerJsUrl from 'swagger-ui-dist/swagger-ui-bundle.js?url'

import openapiSpec from '../../openapi.json'
import { applyLanguage, detect, translate } from './i18n.js'
import { LANG_KEY, mountLanguageMenu } from './language-menu.js'
import { normalizeBase, parseLook, validateBase } from './look.js'

document.documentElement.classList.add('js')

const STORAGE_KEY = 'spenicle.site.look'
const savedLook = parseLook('', window.localStorage.getItem(STORAGE_KEY))
const baseUrl = import.meta.env.BASE_URL
const API_META = {
  en: {
    title: 'API docs | Spenicle',
    description:
      'OpenAPI 3.1 reference and Swagger UI playground for Spenicle. Point it at your own instance and try a route.',
  },
  id: {
    title: 'Dokumentasi API | Spenicle',
    description:
      'Referensi OpenAPI 3.1 dan playground Swagger UI untuk Spenicle. Arahkan ke instansimu sendiri dan coba rutenya.',
  },
}
let language = detect(
  window.location.search,
  window.localStorage.getItem(LANG_KEY),
  navigator.languages ?? [navigator.language ?? 'en'],
)

const mountLook = () => {
  document.documentElement.dataset.palette = savedLook.palette
  document.documentElement.dataset.font = savedLook.font
  document
    .getElementById('favicon')
    ?.setAttribute('href', `${baseUrl}palettes/${savedLook.palette}/favicon.svg`)

  const surface = getComputedStyle(document.documentElement)
    .getPropertyValue('--app-surface')
    .trim()
  if (surface !== '') {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface)
  }

  document
    .querySelector('.scene-wrap')
    ?.style.setProperty('--atmosphere-opacity', String(savedLook.opacity / 180))

  const canvas = document.getElementById('atmosphere')
  if (!(canvas instanceof HTMLCanvasElement)) {
    return
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = startAtmosphere(canvas, {
    scene: savedLook.scene,
    style: savedLook.style,
    density: savedLook.density,
    velocity: savedLook.velocity,
    opacity: savedLook.opacity,
  })
  if (reduced.matches) {
    controller.stop()
  }
}

mountLook()

const API_BASE_KEY = 'spenicle.site.api-base'
const DEFAULT_BASE = 'http://localhost:8080'

const swaggerState = {
  loading: false,
  loaded: false,
  ui: null,
  base: DEFAULT_BASE,
}

const loadStyle = (href) =>
  new Promise((resolve, reject) => {
    if (document.querySelector(`link[href="${href}"]`)) {
      resolve()
      return
    }
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', reject, { once: true })
    document.head.prepend(link)
  })

const loadScript = (src) =>
  new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.addEventListener('load', resolve, { once: true })
    script.addEventListener('error', reject, { once: true })
    document.head.append(script)
  })

const specForBase = (base) => ({
  ...openapiSpec,
  servers: [{ url: base, description: 'Your Spenicle instance' }],
})

const syncApiControls = (base) => {
  const status = document.querySelector('[data-api-status]')

  if (status) {
    status.textContent =
      language === 'id'
        ? `Skema tertanam. Permintaan dikirim ke ${base}.`
        : `Embedded schema. Requests go to ${base}.`
  }
}

const applyApiLanguage = () => {
  applyLanguage(language, document, { meta: false })
  const meta = API_META[language] ?? API_META.en
  document.title = meta.title
  document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description)
  const loading = document.querySelector('.swagger-loading')
  if (loading && !swaggerState.loaded) {
    loading.textContent = translate('Loading the API playground...', language)
  }
  syncApiControls(swaggerState.base)
}

const loadSwagger = async () => {
  if (swaggerState.loaded || swaggerState.loading) {
    return
  }
  swaggerState.loading = true

  try {
    await Promise.all([loadStyle(swaggerCssUrl), loadScript(swaggerJsUrl)])
    if (typeof window.SwaggerUIBundle !== 'function') {
      throw new Error('Swagger UI bundle unavailable')
    }
    swaggerState.ui = window.SwaggerUIBundle({
      dom_id: '#swagger',
      spec: specForBase(swaggerState.base),
      layout: 'BaseLayout',
      docExpansion: 'list',
      defaultModelsExpandDepth: -1,
      tryItOutEnabled: true,
      displayRequestDuration: true,
      filter: true,
      persistAuthorization: true,
      requestInterceptor: (request) => {
        const current = normalizeBase(swaggerState.base)
        if (!current) {
          return request
        }
        try {
          const url = new URL(request.url, window.location.origin)
          if (url.origin === window.location.origin) {
            request.url = `${current}${url.pathname}${url.search}`
          }
        } catch {
          /* leave the request untouched */
        }
        return request
      },
    })
    swaggerState.loaded = true
  } catch {
    const host = document.querySelector('[data-swagger]')
    if (host) {
      host.innerHTML = `<p class="swagger-loading">${translate('Could not load Swagger UI. Check the console and refresh.', language)}</p>`
    }
  } finally {
    swaggerState.loading = false
  }
}

const mountNav = () => {
  const links = [...document.querySelectorAll('.nav-links [data-nav-target]')]
  if (links.length === 0) {
    return
  }
  const targets = links.map((link) => document.getElementById(link.dataset.navTarget))
  let queued = false
  const update = () => {
    queued = false
    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 64
    const line = headerBottom + 44
    let active = 0
    targets.forEach((target, index) => {
      if (target && target.getBoundingClientRect().top <= line) {
        active = index
      }
    })
    links.forEach((link, index) => {
      const current = index === active
      link.classList.toggle('is-current', current)
      if (current) {
        link.setAttribute('aria-current', 'location')
      } else {
        link.removeAttribute('aria-current')
      }
    })
  }
  const schedule = () => {
    if (queued) {
      return
    }
    queued = true
    window.requestAnimationFrame(update)
  }
  links.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      const target = targets[index]
      if (!target) {
        return
      }
      event.preventDefault()
      const headerBottom =
        document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 64
      const top = target.getBoundingClientRect().top + window.scrollY - headerBottom - 14
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'instant' : 'smooth' })
      schedule()
    })
  })
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule, { passive: true })
  update()
}

const mountLanguage = () => {
  const menu = mountLanguageMenu((next) => {
    language = next
    try {
      window.localStorage.setItem(LANG_KEY, language)
    } catch {
      /* storage can be blocked; the page still works */
    }
    menu.setLanguage(language)
    applyApiLanguage()
    const url = new URL(window.location.href)
    url.searchParams.set('lang', language)
    window.history.replaceState(null, '', url)
  })
  menu.setLanguage(language)
  applyApiLanguage()
}

const mount = () => {
  mountNav()
  const input = document.querySelector('[data-api-base]')
  const apply = document.querySelector('[data-api-apply]')
  const download = document.querySelector('[data-openapi-link]')
  const queryBase = new URLSearchParams(window.location.search).get('base')
  const storedBase = window.localStorage.getItem(API_BASE_KEY)
  const initialBase =
    validateBase(queryBase) ?? validateBase(storedBase) ?? DEFAULT_BASE

  swaggerState.base = initialBase
  if (input instanceof HTMLInputElement) {
    input.value = initialBase
  }
  mountLanguage()

  if (download instanceof HTMLAnchorElement) {
    const blob = new Blob([JSON.stringify(openapiSpec, null, 2)], { type: 'application/json' })
    download.href = URL.createObjectURL(blob)
    download.download = 'spenicle-openapi.json'
  }

  const applyBase = () => {
    const raw = input instanceof HTMLInputElement ? input.value : swaggerState.base
    const next = validateBase(raw)
    if (next === null) {
      const status = document.querySelector('[data-api-status]')
      if (status) {
        status.textContent = translate(
          'Enter an http or https URL, such as http://localhost:8080.',
          language,
        )
      }
      return
    }
    swaggerState.base = next
    if (input instanceof HTMLInputElement) {
      input.value = next
    }
    try {
      window.localStorage.setItem(API_BASE_KEY, next)
    } catch {
      /* storage can be blocked; the page still works */
    }
    const url = new URL(window.location.href)
    url.searchParams.set('base', next)
    window.history.replaceState(null, '', url)
    syncApiControls(next)
    if (swaggerState.ui && typeof swaggerState.ui.specActions?.updateJsonSpec === 'function') {
      swaggerState.ui.specActions.updateJsonSpec(specForBase(next))
    }
  }

  apply?.addEventListener('click', applyBase)
  input?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      applyBase()
    }
  })

  void loadSwagger()
}

mount()
