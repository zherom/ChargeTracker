import { expect, it } from 'vitest'
import type { Gadget, TrackerEvent } from './model.ts'
import { daysBetween, nextChargeDay } from './reminder.ts'

const stamps = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const gadget: Gadget = { ...stamps, id: 'g', kind: 'gadget', name: 'Kamera', note: '', reminderIntervalDays: 30 }
const charge = (date: string): TrackerEvent => ({
  ...stamps, id: date, deviceId: 'g', type: 'gadgetCharge', note: '', date,
})

it('rechnet ab der letzten Ladung, auch über die Zeitumstellung', () => {
  expect(nextChargeDay(gadget, [charge('2026-03-10T23:30'), charge('2026-01-01T08:00')])).toBe('2026-04-09')
  expect(nextChargeDay(gadget, [])).toBeNull()
})

it('zählt die Tage bis zum Termin', () => {
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  expect(daysBetween('2026-03-30', '2026-03-28')).toBe(-2)
})
