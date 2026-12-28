import { z } from 'zod'

/**
 * Das Datenmodell als Zod-Schemas. Die TypeScript-Typen werden daraus abgeleitet,
 * und beim Import prüfen dieselben Schemas die fremde Datei.
 */

/** Ortszeit ohne Zeitzone, z. B. "2026-12-28T18:30". Lässt sich als Text sortieren. */
const localDateTime = z.iso.datetime({ local: true, offset: false, precision: -1 })
/** Zeitstempel in UTC, nur für Verwaltung und Abgleich. */
const timestamp = z.iso.datetime()

const positive = z.number().positive()
const nonNegative = z.number().nonnegative()
const percent = z.number().min(0).max(100)

const deviceBase = {
  id: z.string().min(1),
  name: z.string().min(1),
  note: z.string(),
  /** Name der Gruppe. Fehlt bei Geräten ohne Gruppe und in älteren Daten. */
  group: z.string().min(1).optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
}

export const gadgetSchema = z.object({
  ...deviceBase,
  kind: z.literal('gadget'),
  reminderIntervalDays: z.number().int().positive(),
})

export const batteryDeviceSchema = z.object({
  ...deviceBase,
  kind: z.literal('battery'),
  /** z. B. "AA" */
  batteryType: z.string(),
  batteryCount: z.number().int().positive(),
})

/** Hat selbst nichts zu erfassen, nur sein Verbrauchsmaterial, z. B. ein Sprudler. */
export const plainDeviceSchema = z.object({
  ...deviceBase,
  kind: z.literal('plain'),
})

/**
 * Etwas, das nachgefüllt oder getauscht wird, z. B. Seife oder eine Kartusche.
 * Gehört immer zu einem Gerät und steht dort, deshalb hat es keine eigene Gruppe.
 */
export const consumableSchema = z.object({
  ...deviceBase,
  kind: z.literal('consumable'),
  group: z.undefined().optional(),
  parentId: z.string().min(1),
  renewal: z.enum(['refill', 'replace']),
})

export const carSchema = z.object({
  ...deviceBase,
  kind: z.literal('car'),
})

export const emotoSchema = z.object({
  ...deviceBase,
  kind: z.literal('emoto'),
  /** null, solange die Kapazität nicht bekannt ist. */
  capacityKwh: positive.nullable(),
  rangeKm: positive,
  chargePowerW: positive,
  chargeLossPercent: z.number().min(0).lt(100),
  /** Ausgangspunkt der Berechnung. Frühere Ereignisse ändern den Ladestand nicht. */
  start: z.object({ date: localDateTime, odometerKm: nonNegative, chargePercent: percent }),
})

export const deviceSchema = z.discriminatedUnion('kind', [
  gadgetSchema,
  batteryDeviceSchema,
  carSchema,
  emotoSchema,
  plainDeviceSchema,
  consumableSchema,
])

const eventBase = {
  id: z.string().min(1),
  deviceId: z.string().min(1),
  date: localDateTime,
  note: z.string(),
  createdAt: timestamp,
  updatedAt: timestamp,
}

export const eventSchema = z.discriminatedUnion('type', [
  z.object({ ...eventBase, type: z.literal('gadgetCharge') }),
  z.object({ ...eventBase, type: z.literal('batteryChange'), brand: z.string().min(1) }),
  z.object({ ...eventBase, type: z.literal('renewal') }),
  z.object({
    ...eventBase,
    type: z.literal('refuel'),
    liters: positive,
    pricePerLiter: positive,
    odometerKm: nonNegative.nullable(),
  }),
  z.object({
    ...eventBase,
    type: z.literal('emotoCharge'),
    odometerKm: nonNegative,
    durationMin: positive.nullable(),
    /** Gemessen an der Steckdose. null: wird aus Dauer und Ladeleistung berechnet. */
    kwh: positive.nullable(),
    full: z.boolean(),
  }),
  z.object({
    ...eventBase,
    type: z.literal('emotoReading'),
    odometerKm: nonNegative,
    /** Korrigiert den geschätzten Ladestand. null: nur der Kilometerstand ist bekannt. */
    chargePercent: percent.nullable(),
  }),
])

export type Device = z.infer<typeof deviceSchema>
export type DeviceKind = Device['kind']
export type EMoto = Extract<Device, { kind: 'emoto' }>
export type Gadget = Extract<Device, { kind: 'gadget' }>
export type Consumable = Extract<Device, { kind: 'consumable' }>
export type TrackerEvent = z.infer<typeof eventSchema>
export type EventType = TrackerEvent['type']
export type EventOf<T extends EventType> = Extract<TrackerEvent, { type: T }>

export interface TrackerData {
  devices: Device[]
  events: TrackerEvent[]
}

/** Welche Ereignisse zu welcher Geräteart gehören. Das erste ist die Voreinstellung. */
export const EVENT_TYPES: Record<DeviceKind, readonly EventType[]> = {
  gadget: ['gadgetCharge'],
  battery: ['batteryChange'],
  car: ['refuel'],
  emoto: ['emotoCharge', 'emotoReading'],
  plain: [],
  consumable: ['renewal'],
}

/** Das Verbrauchsmaterial eines Geräts, nach Name. */
export function consumablesOf(parentId: string, devices: Device[]): Consumable[] {
  return devices
    .filter((device) => device.kind === 'consumable')
    .filter((consumable) => consumable.parentId === parentId)
    .toSorted((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Neueste zuerst. Bei gleichem Zeitpunkt entscheidet die Reihenfolge der Eingabe. */
export function newestFirst(a: TrackerEvent, b: TrackerEvent): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
}
