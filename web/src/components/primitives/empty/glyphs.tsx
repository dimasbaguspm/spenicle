import type { SVGProps } from 'react'

/**
 * The marks an empty screen wears. Brass line work at a fixed 1.25 stroke: they are drawn
 * like the rest of the product — one weight, no fills, no gradients — so an empty plate reads as
 * composed rather than as a missing image. Decorative, so they say nothing to a screen reader.
 */
type Glyph = (props: SVGProps<SVGSVGElement>) => React.JSX.Element

const frame = {
  width: '100%',
  height: '100%',
  viewBox: '0 0 72 72',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

/** A ledger page with its ruled lines and one coin resting on the corner. */
export const LedgerGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <path d="M18 10h26l10 10v42H18z" />
    <path d="M44 10v10h10" />
    <path d="M25 29h22M25 37h22M25 45h13" />
    <circle cx="47" cy="52" r="7" />
    <path d="M47 49v6M45 50.5h4M45 53.5h4" />
  </svg>
)

/** A receipt with a torn foot: the capture queue, before anyone decides what it was. */
export const ReceiptGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <path d="M22 10h28v52l-7-4-7 4-7-4-7 4z" />
    <path d="M29 24h14M29 32h14M29 40h8" />
  </svg>
)

/** A statement arriving: an arrow into an open tray. */
export const ImportGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <path d="M14 42v14a6 6 0 0 0 6 6h32a6 6 0 0 0 6-6V42" />
    <path d="M36 12v26M28 30l8 8 8-8" />
  </svg>
)

/** A document leaving: the same tray, the arrow the other way. */
export const ExportGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <path d="M14 42v14a6 6 0 0 0 6 6h32a6 6 0 0 0 6-6V42" />
    <path d="M36 38V12M28 20l8-8 8 8" />
  </svg>
)

/** An envelope: the mailbox before any watch has brought a mail in. */
export const MailGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <rect x="12" y="20" width="48" height="34" rx="4" />
    <path d="M15 24l21 17 21-17" />
    <path d="M15 50l15-13M57 50L42 37" />
  </svg>
)

/** A magnifier over a rule: the search found nothing, and says so without alarm. */
export const SearchGlyph: Glyph = (props) => (
  <svg {...frame} {...props}>
    <circle cx="32" cy="30" r="14" />
    <path d="M42 40l12 12" />
    <path d="M25 30h14" />
  </svg>
)
