import { openDB, type DBSchema } from 'idb'
import { consumablesOf, type Device, type TrackerEvent } from '../domain/model.ts'
import type { TrackerStore } from './store.ts'

interface Schema extends DBSchema {
  devices: { key: string; value: Device }
  events: { key: string; value: TrackerEvent; indexes: { deviceId: string } }
}

export async function openIndexedDbStore(name = 'chargetracker'): Promise<TrackerStore> {
  const db = await openDB<Schema>(name, 1, {
    upgrade(database) {
      database.createObjectStore('devices', { keyPath: 'id' })
      database.createObjectStore('events', { keyPath: 'id' }).createIndex('deviceId', 'deviceId')
    },
    // Ein anderer Tab braucht eine neuere Version der Datenbank: nicht im Weg stehen.
    blocking(_current, _blocked, event) {
      ;(event.target as IDBDatabase).close()
    },
  })

  return {
    async load() {
      const tx = db.transaction(['devices', 'events'])
      const [devices, events] = await Promise.all([
        tx.objectStore('devices').getAll(),
        tx.objectStore('events').getAll(),
      ])
      return { devices, events }
    },

    async saveDevices(devices) {
      const tx = db.transaction('devices', 'readwrite')
      await Promise.all([...devices.map((device) => tx.store.put(device)), tx.done])
    },

    async deleteDevice(id) {
      const tx = db.transaction(['devices', 'events'], 'readwrite')
      const devices = tx.objectStore('devices')
      const events = tx.objectStore('events')
      const ids = [id, ...consumablesOf(id, await devices.getAll()).map((item) => item.id)]
      const eventIds = await Promise.all(
        ids.map((deviceId) => events.index('deviceId').getAllKeys(deviceId)),
      )
      await Promise.all([
        ...ids.map((deviceId) => devices.delete(deviceId)),
        ...eventIds.flat().map((eventId) => events.delete(eventId)),
        tx.done,
      ])
    },

    async saveEvent(event) {
      await db.put('events', event)
    },

    async deleteEvent(id) {
      await db.delete('events', id)
    },

    async replaceAll(data) {
      const tx = db.transaction(['devices', 'events'], 'readwrite')
      const devices = tx.objectStore('devices')
      const events = tx.objectStore('events')
      await Promise.all([
        devices.clear(),
        events.clear(),
        ...data.devices.map((device) => devices.put(device)),
        ...data.events.map((event) => events.put(event)),
        tx.done,
      ])
    },
  }
}
