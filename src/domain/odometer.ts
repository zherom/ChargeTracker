import type { Device, TrackerEvent } from './model.ts'

export interface OdometerPoint {
  id: string
  date: string
  km: number
}

export const START_POINT_ID = 'start'

/** Alle bekannten Kilometerstände eines Fahrzeugs, beim E-Motorrad mit Ausgangsstand. */
export function odometerPoints(device: Device, events: TrackerEvent[]): OdometerPoint[] {
  const points = events.flatMap((event) =>
    'odometerKm' in event && event.odometerKm !== null
      ? [{ id: event.id, date: event.date, km: event.odometerKm }]
      : [],
  )
  if (device.kind === 'emoto') {
    points.push({ id: START_POINT_ID, date: device.start.date, km: device.start.odometerKm })
  }
  return points
}

/** Der Zähler läuft nur vorwärts: Sucht einen Eintrag, dem der neue Stand widerspricht. */
export function findOdometerConflict(
  point: OdometerPoint,
  others: OdometerPoint[],
): OdometerPoint | undefined {
  return others.find(
    (other) =>
      other.id !== point.id &&
      ((other.date < point.date && other.km > point.km) ||
        (other.date > point.date && other.km < point.km)),
  )
}
