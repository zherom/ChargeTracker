import type { Device, TrackerData, TrackerEvent } from '../domain/model.ts'

/**
 * Alles, was die App vom Speicher braucht. Die Oberfläche kennt nur dieses Interface,
 * deshalb lässt sich IndexedDB später ergänzen oder austauschen.
 */
export interface TrackerStore {
  load(): Promise<TrackerData>
  /** Speichert alle Geräte oder, bei einem Fehler, keines. */
  saveDevices(devices: Device[]): Promise<void>
  /** Löscht das Gerät mit seinem Verbrauchsmaterial und allen Ereignissen. */
  deleteDevice(id: string): Promise<void>
  saveEvent(event: TrackerEvent): Promise<void>
  deleteEvent(id: string): Promise<void>
  replaceAll(data: TrackerData): Promise<void>
}
