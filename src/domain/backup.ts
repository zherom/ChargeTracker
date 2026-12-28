import { z } from 'zod'
import { deviceSchema, EVENT_TYPES, eventSchema, type DeviceKind, type TrackerData } from './model.ts'

const FORMAT = 'chargetracker'
const VERSION = 1

const headerSchema = z.object({ format: z.literal(FORMAT), version: z.number() })
const contentSchema = z.object({ devices: z.array(deviceSchema), events: z.array(eventSchema) })

/** Fehler mit einer Meldung, die so angezeigt werden kann. */
export class ImportError extends Error {}

export function serializeBackup(data: TrackerData, exportedAt: Date): string {
  const { devices, events } = data
  return JSON.stringify(
    { format: FORMAT, version: VERSION, exportedAt: exportedAt.toISOString(), devices, events },
    null,
    2,
  )
}

export function parseBackup(text: string): TrackerData {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new ImportError('Die Datei enthält kein gültiges JSON.')
  }

  const header = headerSchema.safeParse(json)
  if (!header.success) throw new ImportError('Die Datei ist kein Export von ChargeTracker.')
  if (header.data.version !== VERSION) {
    throw new ImportError(
      `Die Datei hat das Format ${header.data.version}, diese App liest nur Format ${VERSION}.`,
    )
  }

  const content = contentSchema.safeParse(json)
  if (!content.success) {
    const where = content.error.issues[0]?.path.join('.') || 'unbekannt'
    throw new ImportError(`Die Datei enthält ungültige Daten (Stelle: ${where}).`)
  }
  assertConsistent(content.data)
  return content.data
}

/** Vereinigt beide Bestände. Gibt es einen Eintrag doppelt, gewinnt der zuletzt geänderte. */
export function mergeData(current: TrackerData, incoming: TrackerData): TrackerData {
  const merged = {
    devices: mergeById(current.devices, incoming.devices),
    events: mergeById(current.events, incoming.events),
  }
  assertConsistent(merged)
  return merged
}

function mergeById<T extends { id: string; updatedAt: string }>(current: T[], incoming: T[]): T[] {
  const byId = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) {
    const existing = byId.get(item.id)
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()]
}

/** Prüft, was die Schemas nicht sehen: eindeutige IDs und die Bezüge zwischen den Listen. */
function assertConsistent({ devices, events }: TrackerData): void {
  const kinds = new Map<string, DeviceKind>(devices.map((device) => [device.id, device.kind]))
  if (kinds.size !== devices.length || new Set(events.map((e) => e.id)).size !== events.length) {
    throw new ImportError('Die Datei enthält doppelte IDs.')
  }
  for (const device of devices) {
    if (device.kind !== 'consumable') continue
    const parentKind = kinds.get(device.parentId)
    if (!parentKind || parentKind === 'consumable') {
      throw new ImportError(`Zum Verbrauchsmaterial „${device.name}“ fehlt das Gerät.`)
    }
  }
  for (const event of events) {
    const kind = kinds.get(event.deviceId)
    if (!kind) throw new ImportError(`Zum Ereignis vom ${event.date} fehlt das Gerät.`)
    if (!EVENT_TYPES[kind].includes(event.type)) {
      throw new ImportError(`Das Ereignis vom ${event.date} passt nicht zur Art des Geräts.`)
    }
  }
}
