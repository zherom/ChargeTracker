import type { TrackerEvent } from './model.ts'
import { daysBetween } from './reminder.ts'

/** Durchschnittlicher Abstand in ganzen Tagen, mindestens 1. null, solange es keinen Abstand gibt. */
export function averageIntervalDays(events: TrackerEvent[]): number | null {
  const days = events.map((event) => event.date.slice(0, 10)).toSorted()
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last || first === last) return null
  return Math.max(1, Math.round(daysBetween(first, last) / (days.length - 1)))
}
