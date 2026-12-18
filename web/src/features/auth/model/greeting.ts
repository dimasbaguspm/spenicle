export type GreetingPeriod = 'morning' | 'afternoon' | 'evening' | 'late'

/** The hour in the instance's timezone decides the greeting; a bad zone falls back to the device. */
export function greetingPeriod(now: Date, timeZone: string): GreetingPeriod {
  let hour: number

  try {
    hour =
      Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone,
          hour: '2-digit',
          hour12: false,
        }).format(now),
      ) % 24
  } catch {
    hour = now.getHours()
  }

  if (!Number.isFinite(hour)) {
    hour = now.getHours()
  }

  if (hour >= 5 && hour < 12) {
    return 'morning'
  }

  if (hour >= 12 && hour < 17) {
    return 'afternoon'
  }

  if (hour >= 17 && hour < 22) {
    return 'evening'
  }

  return 'late'
}

export function greetingKey(period: GreetingPeriod, named: boolean): string {
  const base = `auth.signIn.greeting.${period}`

  return named ? `${base}Named` : base
}
