import { newestFirst, type Gadget, type TrackerEvent } from './model.ts'

/** Tag der nächsten Ladung als "YYYY-MM-DD", oder null, solange keine Ladung erfasst ist. */
export function nextChargeDay(gadget: Gadget, events: TrackerEvent[]): string | null {
  const last = events.toSorted(newestFirst)[0]
  if (!last) return null
  // In UTC rechnen, damit die Zeitumstellung keinen Tag verschiebt.
  const day = new Date(`${last.date.slice(0, 10)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + gadget.reminderIntervalDays)
  return day.toISOString().slice(0, 10)
}

/** Ganze Tage von `from` bis `to` (beide "YYYY-MM-DD"), negativ in der Vergangenheit. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}
