import { DateFormat, formatDate } from '@/shared/lib/date'

/** The last day of a month, so a 31st rule does not roll into the next one on a short month. */
function lastDayOf(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function next(date: Date, cadence: string, dayOfMonth: number): Date {
  switch (cadence) {
    case 'daily':
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
    case 'weekly':
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7)
    case 'yearly':
      return new Date(date.getFullYear() + 1, date.getMonth(), dayOfMonth)
    default:
      return new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        Math.min(dayOfMonth, lastDayOf(date.getFullYear(), date.getMonth() + 1)),
      )
  }
}

/**
 * The next `count` due days the worker would queue, from the two fields that decide them: the
 * cadence and the first day. It is the schedule read out loud, not a second scheduler: nothing here
 * decides what the rule does, it only says when it does it.
 */
export function nextDueDays(cadence: string, first: string, count = 4): string[] {
  const start = new Date(`${first}T00:00:00`)
  const days: string[] = []

  if (Number.isNaN(start.getTime())) {
    return days
  }

  const dayOfMonth = start.getDate()
  let day = start

  for (let index = 0; index < count; index += 1) {
    days.push(formatDate(day, DateFormat.Iso))
    day = next(day, cadence, dayOfMonth)
  }

  return days
}
