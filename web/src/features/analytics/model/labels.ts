export const sourceLabelKeys = {
  manual: 'entry.source.typed',
  share: 'entry.source.shared',
  email: 'entry.source.mail',
  statement: 'entry.source.statement',
  recurring: 'entry.source.schedule',
  adjustment: 'entry.source.correction',
} as const

export type SourceLabelKey = (typeof sourceLabelKeys)[keyof typeof sourceLabelKeys]

export const weekdayLabelKeys = [
  'analytics.habits.weekdays.mon',
  'analytics.habits.weekdays.tue',
  'analytics.habits.weekdays.wed',
  'analytics.habits.weekdays.thu',
  'analytics.habits.weekdays.fri',
  'analytics.habits.weekdays.sat',
  'analytics.habits.weekdays.sun',
] as const

export type WeekdayLabelKey = (typeof weekdayLabelKeys)[number]
