/** One line of a journal, as every timeline in the app reads it. */
export type TimelineRow = {
  ref: string
  label: string
  detail: string | undefined
  /** the other row this line is about, so the timeline can link instead of printing a hash */
  related: string | undefined
  actor: string
  when: string
}
