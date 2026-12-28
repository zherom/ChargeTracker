import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import type { Device, TrackerEvent } from '../domain/model.ts'
import { openIndexedDbStore } from './indexedDbStore.ts'

const stamps = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const device = (id: string): Device => ({ ...stamps, id, kind: 'car', name: id, note: '' })
const refuel = (id: string, deviceId: string): TrackerEvent => ({
  ...stamps,
  id,
  deviceId,
  type: 'refuel',
  date: '2026-05-01T08:00',
  note: '',
  liters: 40,
  pricePerLiter: 1.7,
  odometerKm: null,
})
const consumable = (id: string, parentId: string): Device => ({
  ...stamps,
  id,
  parentId,
  kind: 'consumable',
  name: id,
  note: '',
  renewal: 'refill',
})
const renewal = (id: string, deviceId: string): TrackerEvent => ({
  ...stamps,
  id,
  deviceId,
  type: 'renewal',
  date: '2026-05-01T08:00',
  note: '',
})

it('behält Daten nach dem erneuten Öffnen', async () => {
  const store = await openIndexedDbStore('reopen')
  await store.saveDevices([device('a')])
  await store.saveEvent(refuel('1', 'a'))
  await store.saveEvent({ ...refuel('1', 'a'), note: 'geändert' })

  const reopened = await openIndexedDbStore('reopen')
  expect(await reopened.load()).toEqual({
    devices: [device('a')],
    events: [{ ...refuel('1', 'a'), note: 'geändert' }],
  })
})

it('löscht mit einem Gerät nur dessen Verbrauchsmaterial und Ereignisse', async () => {
  const store = await openIndexedDbStore('delete')
  await store.replaceAll({
    devices: [device('a'), device('b'), consumable('c', 'a')],
    events: [refuel('1', 'a'), refuel('2', 'a'), refuel('3', 'b'), renewal('4', 'c')],
  })
  await store.deleteDevice('a')
  expect(await store.load()).toEqual({ devices: [device('b')], events: [refuel('3', 'b')] })
})

it('ersetzt den ganzen Bestand', async () => {
  const store = await openIndexedDbStore('replace')
  await store.replaceAll({ devices: [device('a')], events: [refuel('1', 'a')] })
  await store.replaceAll({ devices: [device('b')], events: [] })
  expect(await store.load()).toEqual({ devices: [device('b')], events: [] })
})
