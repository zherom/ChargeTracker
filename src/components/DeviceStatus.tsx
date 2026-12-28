import { estimateCharge, RESERVE_PERCENT } from '../domain/charge.ts'
import { averageIntervalDays } from '../domain/frequency.ts'
import { newestFirst, type Device, type EMoto, type TrackerEvent } from '../domain/model.ts'
import { daysBetween, nextChargeDay } from '../domain/reminder.ts'
import { formatDateTime, formatDay, formatNumber, formatPrice, nowLocal } from '../format.ts'

interface Props {
  device: Device
  events: TrackerEvent[]
}

/** Kurzer Stand eines Geräts, für die Übersicht und die Detailseite. */
export function DeviceStatus({ device, events }: Props) {
  const last = events.toSorted(newestFirst)[0]
  switch (device.kind) {
    case 'gadget': {
      const day = nextChargeDay(device, events)
      if (!day) return <p className="status">Noch keine Ladung erfasst</p>
      const days = daysBetween(nowLocal().slice(0, 10), day)
      return (
        <p className={days <= 0 ? 'status due' : 'status'}>
          {dueText(days)} ({formatDay(day)})
        </p>
      )
    }
    case 'battery':
      return (
        <p className="status">
          {last?.type === 'batteryChange'
            ? `Letzter Wechsel ${formatDay(last.date)}, ${last.brand}`
            : 'Noch kein Wechsel erfasst'}
        </p>
      )
    case 'plain':
      return null
    case 'consumable': {
      const verb = device.renewal === 'refill' ? 'nachgefüllt' : 'getauscht'
      if (!last) return <p className="status">Noch nicht {verb}</p>
      const days = averageIntervalDays(events)
      return (
        <div className="status">
          <p>
            Zuletzt {verb} {formatDay(last.date)}
          </p>
          {days !== null && (
            <p>{days === 1 ? 'Im Schnitt jeden Tag' : `Im Schnitt alle ${formatNumber(days)} Tage`}</p>
          )}
        </div>
      )
    }
    case 'car':
      return (
        <p className="status">
          {last?.type === 'refuel'
            ? `Zuletzt getankt ${formatDay(last.date)}, ${formatNumber(last.liters, 2)} l zu ${formatPrice(last.pricePerLiter, 3)}/l`
            : 'Noch nicht getankt'}
        </p>
      )
    case 'emoto':
      return <EMotoStatus moto={device} events={events} />
  }
}

function dueText(days: number): string {
  if (days < -1) return `Laden seit ${-days} Tagen fällig`
  if (days === -1) return 'Laden seit gestern fällig'
  if (days === 0) return 'Heute laden'
  if (days === 1) return 'Morgen laden'
  return `Laden in ${days} Tagen`
}

function EMotoStatus({ moto, events }: { moto: EMoto; events: TrackerEvent[] }) {
  const estimate = estimateCharge(moto, events)
  if (!estimate.known) {
    return (
      <p className="status">
        Ladestand unbekannt. Für Teilladungen fehlt die Akkukapazität. Du kannst sie beim Motorrad
        eintragen oder den Ladestand unter „Stand“ angeben.
      </p>
    )
  }
  const { percent, kmToReserve, reserveKm, asOf } = estimate
  return (
    <div className="status">
      <p className="charge-value">ca. {formatNumber(percent)} %</p>
      <meter
        min={0}
        max={100}
        low={RESERVE_PERCENT + 10}
        value={percent}
        aria-label="Geschätzter Ladestand"
      />
      <p>
        ca. {formatNumber(kmToReserve)} km, danach ca. {formatNumber(reserveKm)} km Reserve
      </p>
      <p className="hint">
        Stand {formatDateTime(asOf.date)} bei {formatNumber(asOf.odometerKm)} km
      </p>
    </div>
  )
}
