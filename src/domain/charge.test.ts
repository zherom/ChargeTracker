import { describe, expect, it } from 'vitest'
import { estimateCharge } from './charge.ts'
import type { EMoto, EventOf, TrackerEvent } from './model.ts'

const stamps = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }

const moto: EMoto = {
  ...stamps,
  id: 'moto',
  kind: 'emoto',
  name: 'Moto',
  note: '',
  capacityKwh: 6,
  rangeKm: 150,
  chargePowerW: 600,
  chargeLossPercent: 10,
  start: { date: '2026-05-01T08:00', odometerKm: 1000, chargePercent: 100 },
}

function charge(date: string, odometerKm: number, rest: Partial<EventOf<'emotoCharge'>>): TrackerEvent {
  return {
    ...stamps,
    id: date,
    deviceId: 'moto',
    type: 'emotoCharge',
    note: '',
    date,
    odometerKm,
    durationMin: null,
    kwh: null,
    full: false,
    ...rest,
  }
}

function reading(date: string, odometerKm: number, chargePercent: number | null): TrackerEvent {
  return { ...stamps, id: date, deviceId: 'moto', type: 'emotoReading', note: '', date, odometerKm, chargePercent }
}

function percentOf(device: EMoto, events: TrackerEvent[]): number | null {
  const estimate = estimateCharge(device, events)
  return estimate.known ? estimate.percent : null
}

describe('estimateCharge', () => {
  it('beginnt mit dem Ausgangsstand', () => {
    expect(estimateCharge(moto, [])).toEqual({
      known: true,
      percent: 100,
      kmToReserve: 135,
      reserveKm: 15,
      asOf: { date: '2026-05-01T08:00', odometerKm: 1000 },
    })
  })

  it('rechnet 100 km Fahrt und 3 Stunden Laden mit 600 W', () => {
    // 100 % − 100/150 = 33,3 %. Dazu 1,8 kWh × 0,9 = 1,62 kWh von 6 kWh = 27 %.
    const events = [charge('2026-05-01T18:00', 1100, { durationMin: 180 })]
    expect(percentOf(moto, events)).toBeCloseTo(60.33, 2)
  })

  it('nimmt gemessene kWh statt der Ladedauer', () => {
    const events = [charge('2026-05-01T18:00', 1100, { durationMin: 180, kwh: 2 })]
    expect(percentOf(moto, events)).toBeCloseTo(63.33, 2)
  })

  it('setzt „vollgeladen“ auf 100 % und lädt nie darüber hinaus', () => {
    expect(percentOf(moto, [charge('2026-05-01T18:00', 1100, { full: true })])).toBe(100)
    expect(percentOf(moto, [charge('2026-05-01T18:00', 1010, { kwh: 5 })])).toBe(100)
  })

  it('fällt nicht unter 0 %', () => {
    expect(percentOf(moto, [reading('2026-05-02T18:00', 1400, null)])).toBe(0)
  })

  it('verarbeitet Ereignisse nach Datum, nicht nach Reihenfolge der Eingabe', () => {
    const events = [
      reading('2026-05-03T18:00', 1130, null),
      charge('2026-05-02T18:00', 1100, { full: true }),
    ]
    expect(percentOf(moto, events)).toBeCloseTo(80)
  })

  it('übernimmt eine Korrektur des Ladestands und rechnet ab dort weiter', () => {
    const events = [reading('2026-05-02T18:00', 1100, 50), reading('2026-05-03T18:00', 1115, null)]
    expect(percentOf(moto, events)).toBeCloseTo(40)
  })

  it('ignoriert Ereignisse vor dem Ausgangsstand', () => {
    expect(percentOf(moto, [reading('2026-04-01T18:00', 900, 5)])).toBe(100)
  })

  it('kennt nach einer Teilladung ohne Kapazität den Stand erst nach dem Vollladen wieder', () => {
    const open = { ...moto, capacityKwh: null }
    const partial = charge('2026-05-02T18:00', 1100, { durationMin: 180 })
    expect(percentOf(open, [reading('2026-05-02T18:00', 1030, null)])).toBeCloseTo(80)
    expect(percentOf(open, [partial])).toBeNull()
    expect(percentOf(open, [partial, charge('2026-05-03T18:00', 1150, { full: true })])).toBe(100)
  })
})
