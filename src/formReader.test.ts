import { describe, expect, it } from 'vitest'
import { FormReader, parseNumber } from './formReader.ts'

describe('parseNumber', () => {
  it.each([
    ['1,759', false, 1.759],
    ['1.759', false, 1.759],
    ['12.345', true, 12345],
    ['12.345,6', true, 12345.6],
    ['12345.6', true, 12345.6],
    [' 1 200 ', false, 1200],
    ['1,2,3', false, null],
    ['12 km', false, null],
  ])('liest "%s" (Tausenderpunkte: %s) als %s', (text, thousands, expected) => {
    expect(parseNumber(text, thousands)).toBe(expected)
  })
})

it('FormReader sammelt alle Fehler', () => {
  const data = new FormData()
  data.set('liters', '-3')
  data.set('date', '2026-05-02T10:00')
  const form = new FormReader(data)

  form.number('liters', { positive: true })
  form.requiredText('name')
  form.pastDateTime('date', '2026-05-01T10:00')
  expect(form.optionalNumber('odometerKm')).toBeNull()

  expect(form.valid).toBe(false)
  expect(Object.keys(form.errors)).toEqual(['liters', 'name', 'date'])
})
