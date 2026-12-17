type TimeProps = {
  /** the machine-readable day the prose shows; a screen never writes one by hand */
  dateTime: string
  /** the ISO stamp a pointer can read, when it differs from the prose */
  title?: string | undefined
  children: string
  className?: string | undefined
}

/**
 * A day on screen. The element carries `dateTime`, so a reader, a crawler and a form filler
 * all read the same date the row shows.
 */
export function Time({ dateTime, title, children, className }: TimeProps) {
  return (
    <time dateTime={dateTime} title={title} className={className}>
      {children}
    </time>
  )
}
