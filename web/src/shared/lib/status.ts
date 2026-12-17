/** The one thing a line can offer: undo the write it is about. */
export type StatusAction = {
  label: string
  onSelect: () => void
}

/** One line the shell says about a write: what it did, or why it did not. */
export type StatusReport =
  | { tone: 'done'; message: string; action?: StatusAction | undefined }
  | { tone: 'failed'; error: unknown }

type StatusSink = (report: StatusReport) => void

/**
 * The write path reports, the shell listens. It is a module-level sink rather than a context
 * because the reporter is often not a component: the query client's own mutation cache is where a
 * failed write lands, and it sits outside React on purpose.
 */
let sink: StatusSink | undefined

/** The host is the only listener, and it is mounted once with the shell. */
export function setStatusSink(next: StatusSink | undefined): void {
  sink = next
}

export function reportStatus(report: StatusReport): void {
  sink?.(report)
}
