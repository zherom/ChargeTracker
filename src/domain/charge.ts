import { newestFirst, type EMoto, type EventOf, type TrackerEvent } from './model.ts'

/** Anteil des Akkus, den die Reichweitenanzeige als Reserve zurückhält. */
export const RESERVE_PERCENT = 10

export type ChargeEstimate =
  | {
      known: true
      percent: number
      /** Strecke, bis nur noch die Reserve übrig ist. */
      kmToReserve: number
      reserveKm: number
      asOf: { date: string; odometerKm: number }
    }
  /** Teilladung ohne bekannte Akkukapazität: der Ladestand lässt sich nicht berechnen. */
  | { known: false }

/** Energie an der Steckdose: gemessen oder aus Dauer und üblicher Ladeleistung. */
export function chargedKwh(moto: EMoto, charge: EventOf<'emotoCharge'>): number | null {
  if (charge.kwh !== null) return charge.kwh
  if (charge.durationMin !== null) return (charge.durationMin / 60) * (moto.chargePowerW / 1000)
  return null
}

/**
 * Spielt alle Ereignisse seit dem Ausgangspunkt nacheinander durch. Weil nichts
 * zwischengespeichert wird, wirkt jede spätere Korrektur sofort auf das Ergebnis.
 */
export function estimateCharge(moto: EMoto, events: TrackerEvent[]): ChargeEstimate {
  const { start } = moto
  let percent: number | null = start.chargePercent
  let odometerKm = start.odometerKm
  let date = start.date

  const relevant = events.filter((event) => event.date >= start.date).toSorted(newestFirst).reverse()
  for (const event of relevant) {
    if (event.type !== 'emotoCharge' && event.type !== 'emotoReading') continue

    const distance = Math.max(0, event.odometerKm - odometerKm)
    if (percent !== null) percent = clamp(percent - (distance / moto.rangeKm) * 100)
    odometerKm = Math.max(odometerKm, event.odometerKm)
    date = event.date

    if (event.type === 'emotoReading') {
      percent = event.chargePercent ?? percent
    } else if (event.full) {
      percent = 100
    } else if (percent !== null) {
      const kwh = chargedKwh(moto, event)
      if (kwh === null || moto.capacityKwh === null) {
        percent = null
      } else {
        const stored = kwh * (1 - moto.chargeLossPercent / 100)
        percent = clamp(percent + (stored / moto.capacityKwh) * 100)
      }
    }
  }

  if (percent === null) return { known: false }
  const kmPerPercent = moto.rangeKm / 100
  return {
    known: true,
    percent,
    kmToReserve: Math.max(0, percent - RESERVE_PERCENT) * kmPerPercent,
    reserveKm: Math.min(percent, RESERVE_PERCENT) * kmPerPercent,
    asOf: { date, odometerKm },
  }
}

function clamp(percent: number): number {
  return Math.min(100, Math.max(0, percent))
}
