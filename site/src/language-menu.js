export const LANG_KEY = 'spenicle.site.lang'

const FLAGS = {
  en: '<svg class="lang-flag" viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" fill="#012169" /><path d="M0 0l28 20M28 0L0 20" stroke="#fff" stroke-width="4" /><path d="M0 0l28 20M28 0L0 20" stroke="#c8102e" stroke-width="2" /><path d="M14 0v20M0 10h28" stroke="#fff" stroke-width="6" /><path d="M14 0v20M0 10h28" stroke="#c8102e" stroke-width="3" /></svg>',
  id: '<svg class="lang-flag" viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" fill="#fff" /><rect width="28" height="10" fill="#ce1126" /></svg>',
}

const NAMES = {
  en: 'English',
  id: 'Bahasa Indonesia',
}

const CARET =
  '<svg class="lang-caret" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>'

export function mountLanguageMenu(onChange) {
  const host = document.querySelector('[data-lang-menu]')
  if (!host) {
    return { setLanguage() {} }
  }

  host.innerHTML = `
    <button class="lang-trigger" type="button" data-lang-trigger aria-haspopup="menu" aria-expanded="false" aria-label="Language">
      <span class="lang-current-flag" data-lang-current-flag></span>
      <span class="lang-code" data-lang-current-code>EN</span>
      ${CARET}
    </button>
    <div class="lang-options" role="menu" aria-label="Language" data-lang-options hidden>
      ${Object.entries(NAMES)
        .map(
          ([code, name]) =>
            `<button class="lang-option" type="button" role="menuitemradio" aria-checked="false" data-lang-option="${code}">${FLAGS[code]}<span class="lang-name">${name}</span><span class="lang-code">${code.toUpperCase()}</span></button>`,
        )
        .join('')}
    </div>
  `

  const trigger = host.querySelector('[data-lang-trigger]')
  const currentFlag = host.querySelector('[data-lang-current-flag]')
  const currentCode = host.querySelector('[data-lang-current-code]')
  const list = host.querySelector('[data-lang-options]')
  const options = [...host.querySelectorAll('[data-lang-option]')]
  let current = 'en'
  let open = false

  const render = (lang) => {
    if (!Object.hasOwn(FLAGS, lang)) {
      return
    }
    current = lang
    currentFlag.innerHTML = FLAGS[lang]
    currentCode.textContent = lang.toUpperCase()
    trigger.setAttribute('aria-label', lang === 'id' ? 'Bahasa: Bahasa Indonesia' : 'Language: English')
    options.forEach((option) => {
      const active = option.dataset.langOption === lang
      option.setAttribute('aria-checked', String(active))
      option.classList.toggle('is-current', active)
    })
  }

  const setOpen = (next, focusOption = false) => {
    open = next
    list.hidden = !next
    host.classList.toggle('is-open', next)
    trigger.setAttribute('aria-expanded', String(next))
    if (next && focusOption) {
      const target = options.find((option) => option.dataset.langOption === current) ?? options[0]
      target?.focus()
    }
  }

  const close = (focusTrigger = false) => {
    setOpen(false)
    if (focusTrigger) {
      trigger.focus()
    }
  }

  trigger.addEventListener('click', () => setOpen(!open))
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true, true)
    } else if (event.key === 'Escape') {
      close()
    }
  })

  options.forEach((option, index) => {
    option.addEventListener('click', () => {
      const lang = option.dataset.langOption
      close(true)
      if (lang && lang !== current) {
        render(lang)
        onChange(lang)
      }
    })
    option.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close(true)
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        options[(index + direction + options.length) % options.length]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        options[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        options[options.length - 1]?.focus()
      } else if (event.key === 'Tab') {
        close()
      }
    })
  })

  document.addEventListener('pointerdown', (event) => {
    if (!open) {
      return
    }
    if (event.target instanceof Node && !host.contains(event.target)) {
      close()
    }
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      close(true)
    }
  })

  render('en')
  return {
    setLanguage(lang) {
      render(lang)
    },
  }
}
