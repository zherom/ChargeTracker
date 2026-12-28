import type { Device, DeviceKind, EventType } from './domain/model.ts'

export const KIND_LABELS: Record<DeviceKind, string> = {
  gadget: 'Gadget mit Akku',
  battery: 'Gerät mit Batterien',
  car: 'Benzinauto',
  emoto: 'E-Motorrad',
  plain: 'Gerät ohne Akku',
  consumable: 'Verbrauchsmaterial',
}

/** Arten, die für sich stehen. Verbrauchsmaterial gibt es nur an einem Gerät. */
export const STANDALONE_KINDS: DeviceKind[] = (Object.keys(KIND_LABELS) as DeviceKind[]).filter(
  (kind) => kind !== 'consumable',
)

const EVENT_LABELS: Record<Exclude<EventType, 'renewal'>, string> = {
  gadgetCharge: 'Ladung',
  batteryChange: 'Batteriewechsel',
  refuel: 'Tanken',
  emotoCharge: 'Ladung',
  emotoReading: 'Stand',
}

export function eventLabel(type: EventType, device: Device): string {
  if (type !== 'renewal') return EVENT_LABELS[type]
  return device.kind === 'consumable' && device.renewal === 'replace' ? 'Tausch' : 'Nachfüllen'
}

/** Name mit Gruppe oder, bei Verbrauchsmaterial, mit seinem Gerät. */
export function fullName(device: Device, devices: Device[]): string {
  const prefix =
    device.kind === 'consumable'
      ? devices.find((candidate) => candidate.id === device.parentId)?.name
      : device.group
  return prefix ? `${prefix}: ${device.name}` : device.name
}

export function groupUrl(name: string): string {
  return `/gruppe/${encodeURIComponent(name)}`
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits })
}

export function formatPrice(value: number, digits = 2): string {
  return value.toLocaleString('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** Nimmt "YYYY-MM-DD" oder "YYYY-MM-DDTHH:mm" und zeigt nur den Tag. */
export function formatDay(date: string): string {
  const [year, month, day] = date.slice(0, 10).split('-')
  return `${day}.${month}.${year}`
}

export function formatDateTime(date: string): string {
  return `${formatDay(date)}, ${date.slice(11)}`
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} Min.`
  return rest === 0 ? `${hours} Std.` : `${hours} Std. ${rest} Min.`
}

/** Jetzige Ortszeit als "YYYY-MM-DDTHH:mm", passend zum Eingabefeld für Datum und Uhrzeit. */
export function nowLocal(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Zahl für ein Eingabefeld: mit Komma, ohne Tausenderpunkte. */
export function toInput(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}
