import { expect, it } from 'vitest'
import { findOdometerConflict } from './odometer.ts'

const points = [
  { id: 'a', date: '2026-05-01T08:00', km: 1000 },
  { id: 'b', date: '2026-05-10T08:00', km: 1200 },
]

it.each([
  ['dazwischen', '2026-05-05T08:00', 1100, undefined],
  ['kleiner als ein früherer Stand', '2026-05-05T08:00', 900, 'a'],
  ['größer als ein späterer Stand', '2026-05-05T08:00', 1300, 'b'],
])('prüft den Kilometerstand: %s', (_name, date, km, conflictId) => {
  expect(findOdometerConflict({ id: 'new', date, km }, points)?.id).toBe(conflictId)
})

it('vergleicht einen bearbeiteten Eintrag nicht mit sich selbst', () => {
  expect(findOdometerConflict({ id: 'a', date: '2026-05-09T08:00', km: 900 }, points)).toBeUndefined()
})
