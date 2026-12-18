import { Link } from '@tanstack/react-router'
import { animate, stagger } from 'animejs'
import { Camera, Keyboard, Mic, Plus, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'
import { openPalette } from '@/shared/lib/palette'

/** The four things the plus does: three ways in on the top row, the third and the search below. */
const intakes = [
  { mode: 'manual', labelKey: 'entry.intake.type', Icon: Keyboard, place: 'top-0 left-0' },
  { mode: 'photo', labelKey: 'entry.intake.snap', Icon: Camera, place: 'top-0 right-0' },
  { mode: 'voice', labelKey: 'entry.intake.say', Icon: Mic, place: 'bottom-0 left-0' },
] as const

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
/**
 * The thumb bar's plus, as everything a person starts here: three ways to log something and the
 * search that finds what is already logged, laid out as a square above it — a shape a thumb reads
 * as "pick one of four" faster than any label — and the bottom bar keeps working while it is open:
 * the layer that catches the dismissing tap stops above the bar, so the other four slots are
 * neither dimmed nor blocked. A menu that freezes the nav it lives in is a dialog, not a menu.
 *
 * The panel stays mounted so it can collapse as well as open; the buttons are `inert` while it is
 * shut, which is what keeps a thumb and a screen reader out of a menu nobody can see.
 */
export function IntakeFab() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const items = panel.current?.querySelectorAll('[data-intake]')

    if (items === undefined || items.length === 0) {
      return
    }

    if (reducedMotion()) {
      animate(items, { opacity: open ? 1 : 0, duration: 0 })
      return
    }

    animate(
      items,
      open
        ? {
            opacity: [0, 1],
            translateY: [18, 0],
            scale: [0.86, 1],
            duration: 340,
            delay: stagger(60, { start: 40, from: 'center' }),
            ease: 'out(3)',
          }
        : {
            opacity: 0,
            translateY: 8,
            scale: 0.94,
            duration: 140,
            ease: 'in(2)',
          },
    )
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      {open
        ? createPortal(
            <div
              role="presentation"
              className="fixed inset-0 z-20 lg:hidden"
              onClick={() => {
                setOpen(false)
              }}
            />,
            document.body,
          )
        : null}

      <div className="relative flex justify-center">
        <div
          ref={panel}
          inert={!open}
          aria-hidden={!open}
          className={cn(
            'absolute bottom-full left-1/2 z-40 -ml-32 mb-7 h-40 w-64',
            open ? '' : 'pointer-events-none',
          )}
        >
          {intakes.map((intake) => (
            <div
              key={intake.mode}
              data-intake
              className={cn(
                'absolute flex w-20 flex-col items-center gap-1.5 opacity-0',
                intake.place,
              )}
            >
              <Link
                to="/ledger/new"
                search={{ mode: intake.mode }}
                aria-label={t(intake.labelKey)}
                className="border-border bg-surface text-text hover:border-border-strong flex size-12 items-center justify-center rounded-full border shadow-ui-fab transition-colors"
                onClick={() => {
                  setOpen(false)
                }}
              >
                <intake.Icon className="size-5" aria-hidden="true" strokeWidth={1.75} />
              </Link>
              <Text
                as="span"
                tone="caption"
                className="border-border bg-surface text-text-muted rounded-full border px-2.5 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase shadow-ui-fab-sm"
              >
                {t(intake.labelKey)}
              </Text>
            </div>
          ))}

          {/* the fourth thing the plus does: find, rather than make */}
          <div
            data-intake
            className="absolute right-0 bottom-0 flex w-20 flex-col items-center gap-1.5 opacity-0"
          >
            <button
              type="button"
              aria-label={t('common.search')}
              className="border-border bg-surface text-text hover:border-border-strong flex size-12 items-center justify-center rounded-full border shadow-ui-fab transition-colors"
              onClick={() => {
                openPalette()
                setOpen(false)
              }}
            >
              <Search className="size-5" aria-hidden="true" strokeWidth={1.75} />
            </button>
            <Text
              as="span"
              tone="caption"
              className="border-border bg-surface text-text-muted rounded-full border px-2.5 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase shadow-ui-fab-sm"
            >
              {t('common.search')}
            </Text>
          </div>
        </div>

        <button
          type="button"
          aria-label={t(open ? 'entry.intake.closeMenu' : 'entry.intake.addEntry')}
          aria-expanded={open}
          className="bg-primary text-on-primary hover:bg-primary-hover relative z-40 flex size-12 items-center justify-center rounded-full shadow-ui-fab transition-colors"
          onClick={() => {
            setOpen((previous) => !previous)
          }}
        >
          <Plus
            className={cn(
              'size-5 transition-transform duration-200',
              open ? 'rotate-45' : 'rotate-0',
            )}
            aria-hidden="true"
            strokeWidth={2}
          />
        </button>
      </div>
    </>
  )
}
