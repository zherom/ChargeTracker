import { expect, it } from 'vitest'
import { averageIntervalDays } from './frequency.ts'
import type { TrackerEvent } from './model.ts'

const refills = (...dates: string[]): TrackerEvent[] =>
  dates.map((date) => ({
    id: date,
    deviceId: 'soap',
    type: 'renewal',
    date,
    note: '',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }))

it.each([
  ['ohne Ereignis', [], null],
  ['mit einem Ereignis', ['2026-05-01T08:00'], null],
  ['mit mehreren am selben Tag', ['2026-05-01T08:00', '2026-05-01T20:00'], null],
  ['unsortiert', ['2026-05-31T08:00', '2026-05-01T20:00', '2026-05-11T08:00'], 15],
])('berechnet den Abstand %s', (_name, dates, expected) => {
  expect(averageIntervalDays(refills(...dates))).toBe(expected)
})
