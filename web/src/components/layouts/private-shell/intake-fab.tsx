import { Link } from '@tanstack/react-router'
import { animate, stagger } from 'animejs'
import { Camera, Keyboard, Mic, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'

/** The three ways in, in the order the intake chooser lists them. */
const intakes = [
  { mode: 'manual', label: 'Type it', Icon: Keyboard, place: 'bottom-0 left-0' },
  { mode: 'photo', label: 'Snap it', Icon: Camera, place: 'bottom-9 left-1/2 -ml-10' },
  { mode: 'voice', label: 'Say it', Icon: Mic, place: 'bottom-0 right-0' },
] as const

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The thumb bar's plus, as the three ways in. One tap spreads them up in a triangle around it —
 * the shape says "pick one of three" faster than any label — and the bottom bar keeps working while
 * it is open: the layer that catches the dismissing tap stops above the bar, so the other four
 * slots are neither dimmed nor blocked. A menu that freezes the nav it lives in is a dialog, not a
 * menu.
 *
 * The panel stays mounted so it can collapse as well as open; the links are `inert` while it is
 * shut, which is what keeps a thumb and a screen reader out of a menu nobody can see.
 */
export function IntakeFab() {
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
            'absolute bottom-full left-1/2 z-40 -ml-32 mb-7 h-24 w-64',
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
                aria-label={intake.label}
                className="border-border bg-surface text-text hover:border-border-strong flex size-12 items-center justify-center rounded-full border shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)] transition-colors"
                onClick={() => {
                  setOpen(false)
                }}
              >
                <intake.Icon className="size-5" aria-hidden="true" strokeWidth={1.75} />
              </Link>
              <Text
                as="span"
                tone="caption"
                className="border-border bg-surface text-text-muted rounded-full border px-2.5 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase shadow-[0_4px_12px_-6px_rgba(0,0,0,0.8)]"
              >
                {intake.label}
              </Text>
            </div>
          ))}
        </div>

        <button
          type="button"
          aria-label={open ? 'Close the new entry menu' : 'Add entry'}
          aria-expanded={open}
          className="bg-primary text-on-primary hover:bg-primary-hover relative z-40 flex size-12 items-center justify-center rounded-full shadow-[0_8px_20px_-10px_rgba(0,0,0,0.9)] transition-colors"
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
