/** The brand mark: the same open hexagon and two ribbons as the favicon, drawn from palette tokens. */
export function Brand({ size = 'md' }: { size?: 'xs' | 'sm' | 'md' }) {
  const scale = size === 'xs' ? 'size-5' : size === 'sm' ? 'size-7' : 'size-12'

  return (
    <span className="inline-flex shrink-0 items-center" translate="no">
      <svg viewBox="0 0 1024 1024" role="img" aria-label="Spenicle" className={scale}>
        <path
          d="M 156.69 268.36 L 468.38 88.41 A 87.23 87.23 0 0 1 555.62 88.41 L 857.03 262.43 A 87.23 87.23 0 0 1 900.65 337.98 L 900.65 686.02 A 87.23 87.23 0 0 1 857.03 761.57 L 555.62 935.59 A 87.23 87.23 0 0 1 468.38 935.59 L 166.97 761.57 A 87.23 87.23 0 0 1 123.35 686.02 L 123.35 326.11"
          fill="none"
          className="stroke-primary"
          strokeWidth={64.6}
          strokeLinecap="butt"
          strokeLinejoin="round"
        />
        <path
          d="M 799.26 399.19 L 567.86 240.07 A 98.59 98.59 0 0 0 456.14 240.07 L 290.15 354.21 A 98.59 98.59 0 0 0 290.15 516.68 L 456.14 630.83 A 98.59 98.59 0 0 0 567.86 630.83 L 646.19 576.96"
          fill="none"
          className="stroke-text"
          strokeWidth={64.6}
          strokeLinecap="butt"
          strokeLinejoin="round"
          transform="rotate(180 512 512)"
        />
        <path
          d="M 799.26 399.19 L 567.86 240.07 A 98.59 98.59 0 0 0 456.14 240.07 L 290.15 354.21 A 98.59 98.59 0 0 0 290.15 516.68 L 456.14 630.83 A 98.59 98.59 0 0 0 567.86 630.83 L 646.19 576.96"
          fill="none"
          className="stroke-accent"
          strokeWidth={64.6}
          strokeLinecap="butt"
          strokeLinejoin="round"
        />
        <circle cx="512" cy="512" r="38.5" className="fill-accent" />
      </svg>
    </span>
  )
}
