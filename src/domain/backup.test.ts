import { describe, expect, it } from 'vitest'
import { mergeData, parseBackup, serializeBackup } from './backup.ts'
import type { Device, TrackerData, TrackerEvent } from './model.ts'

const stamps = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
const car: Device = { ...stamps, id: 'car', kind: 'car', name: 'Auto', note: '' }
const refuel: TrackerEvent = {
  ...stamps,
  id: 'e1',
  deviceId: 'car',
  type: 'refuel',
  date: '2026-05-01T08:00',
  note: '',
  liters: 40.5,
  pricePerLiter: 1.759,
  odometerKm: null,
}
const soap: Device = {
  ...stamps,
  id: 'soap',
  kind: 'consumable',
  parentId: 'car',
  name: 'Seife',
  note: '',
  renewal: 'refill',
}
const data: TrackerData = { devices: [car], events: [refuel] }

function exported(content: object): string {
  return JSON.stringify({ format: 'chargetracker', version: 1, ...content })
}

describe('Export und Import', () => {
  it('liest den eigenen Export unverändert zurück', () => {
    expect(parseBackup(serializeBackup(data, new Date()))).toEqual(data)
  })

  it.each([
    ['kaputtes JSON', '{', /kein gültiges JSON/],
    ['fremde Dateien', '{"foo":1}', /kein Export von ChargeTracker/],
    ['neuere Formate', JSON.stringify({ format: 'chargetracker', version: 2 }), /Format 2/],
    ['ungültige Werte', exported({ devices: [car], events: [{ ...refuel, liters: -1 }] }), /events\.0\.liters/],
    ['Ereignisse ohne Gerät', exported({ devices: [], events: [refuel] }), /fehlt das Gerät/],
    ['Verbrauchsmaterial ohne Gerät', exported({ devices: [soap], events: [] }), /„Seife“ fehlt das Gerät/],
    ['doppelte IDs', exported({ devices: [car, car], events: [] }), /doppelte IDs/],
    [
      'Ereignisse der falschen Geräteart',
      exported({
        devices: [car],
        events: [{ ...stamps, id: 'e', deviceId: 'car', type: 'gadgetCharge', date: refuel.date, note: '' }],
      }),
      /passt nicht zur Art/,
    ],
  ])('lehnt %s ab', (_name, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })
})

it('liest Dateien ohne Gruppen und behält Gruppe und Verbrauchsmaterial beim Export', () => {
  expect(parseBackup(exported({ devices: [car], events: [refuel] }))).toEqual(data)

  const grouped: TrackerData = {
    devices: [{ ...car, group: 'Garage' }, soap],
    events: [{ ...stamps, id: 'r', deviceId: 'soap', type: 'renewal', date: refuel.date, note: '' }],
  }
  expect(parseBackup(serializeBackup(grouped, new Date()))).toEqual(grouped)
})

describe('mergeData', () => {
  it('ergänzt Neues, behält Vorhandenes und nimmt bei Doppeltem die neuere Fassung', () => {
    const other: Device = { ...car, id: 'other', name: 'Zweitwagen' }
    const newer = { ...car, name: 'Neuer Name', updatedAt: '2026-02-01T00:00:00.000Z' }
    const older = { ...refuel, liters: 1, updatedAt: '2025-01-01T00:00:00.000Z' }

    expect(mergeData(data, { devices: [newer, other], events: [older] })).toEqual({
      devices: [newer, other],
      events: [refuel],
    })
  })
})
