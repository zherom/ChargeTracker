import { Link, useNavigate, useParams } from 'react-router'
import { DeviceStatus } from '../components/DeviceStatus.tsx'
import { chargedKwh } from '../domain/charge.ts'
import { EVENT_TYPES, newestFirst, type Device, type TrackerEvent } from '../domain/model.ts'
import {
  eventLabel,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatPrice,
  fullName,
  KIND_LABELS,
} from '../format.ts'
import { useTracker } from '../TrackerContext.tsx'
import { NotFound } from './NotFound.tsx'

export function DevicePage() {
  const { deviceId } = useParams()
  const navigate = useNavigate()
  const { devices, events: allEvents, deleteDevice } = useTracker()

  const device = devices.find((candidate) => candidate.id === deviceId)
  if (!device) return <NotFound />
  const events = allEvents.filter((event) => event.deviceId === device.id).toSorted(newestFirst)

  async function remove(target: Device) {
    const question = `„${fullName(target)}“ mit allen Ereignissen (${events.length}) löschen?`
    if (window.confirm(question) && (await deleteDevice(target.id))) {
      await navigate('/', { replace: true })
    }
  }

  return (
    <>
      <p className="kicker">
        {device.group && `${device.group} · `}
        {KIND_LABELS[device.kind]}
      </p>
      <h1>{device.name}</h1>
      <DeviceStatus device={device} events={events} />
      <p className="hint">{describeDevice(device)}</p>
      {device.note && <p className="note">{device.note}</p>}

      <div className="actions">
        {EVENT_TYPES[device.kind].map((type, index) => (
          <Link
            key={type}
            to={`/geraet/${device.id}/neu/${type}`}
            className={index === 0 ? 'button primary' : 'button'}
          >
            {eventLabel(type, device)} erfassen
          </Link>
        ))}
      </div>

      <h2>Ereignisse</h2>
      {events.length === 0 && <p>Noch keine Ereignisse.</p>}
      <ul className="events">
        {events.map((event) => (
          <li key={event.id}>
            <Link to={`/geraet/${device.id}/ereignis/${event.id}`}>
              <span className="event-date">{formatDateTime(event.date)}</span>
              <span>{describeEvent(event, device)}</span>
              {device.kind === 'emoto' && event.date < device.start.date && (
                <span className="hint">Vor dem Ausgangsstand, zählt nicht für den Ladestand</span>
              )}
              {event.note && <span className="note">{event.note}</span>}
            </Link>
          </li>
        ))}
      </ul>

      <div className="actions">
        <Link to={`/geraet/${device.id}/bearbeiten`} className="button">
          Gerät bearbeiten
        </Link>
        <button type="button" className="danger" onClick={() => remove(device)}>
          Gerät löschen
        </button>
      </div>
    </>
  )
}

function describeDevice(device: Device): string {
  switch (device.kind) {
    case 'gadget':
      return `Alle ${device.reminderIntervalDays} Tage laden`
    case 'battery':
      return `${device.batteryCount} × ${device.batteryType || 'Batterie'}`
    case 'consumable':
    case 'car':
      return ''
    case 'emoto':
      return [
        device.capacityKwh === null
          ? 'Akkukapazität noch offen'
          : `Akku ${formatNumber(device.capacityKwh, 2)} kWh`,
        `Reichweite ${formatNumber(device.rangeKm)} km`,
        `Laden mit ${formatNumber(device.chargePowerW)} W`,
        `Ladeverlust ${formatNumber(device.chargeLossPercent, 1)} %`,
      ].join(' · ')
  }
}

function describeEvent(event: TrackerEvent, device: Device): string {
  switch (event.type) {
    case 'gadgetCharge':
      return 'Geladen'
    case 'batteryChange':
      return `Batterien gewechselt: ${event.brand}`
    case 'renewal':
      return device.kind === 'consumable' && device.renewal === 'replace' ? 'Getauscht' : 'Nachgefüllt'
    case 'refuel':
      return [
        `${formatNumber(event.liters, 2)} l zu ${formatPrice(event.pricePerLiter, 3)}/l`,
        formatPrice(event.liters * event.pricePerLiter),
        event.odometerKm !== null && `${formatNumber(event.odometerKm)} km`,
      ]
        .filter(Boolean)
        .join(' · ')
    case 'emotoCharge': {
      const kwh = device.kind === 'emoto' ? chargedKwh(device, event) : event.kwh
      return [
        event.full ? 'Vollgeladen' : 'Geladen',
        event.durationMin !== null && formatDuration(event.durationMin),
        kwh !== null && `${event.kwh === null ? 'ca. ' : ''}${formatNumber(kwh, 2)} kWh`,
        `${formatNumber(event.odometerKm)} km`,
      ]
        .filter(Boolean)
        .join(' · ')
    }
    case 'emotoReading':
      return event.chargePercent === null
        ? `Kilometerstand ${formatNumber(event.odometerKm)} km`
        : `Ladestand auf ${formatNumber(event.chargePercent)} % gesetzt · ${formatNumber(event.odometerKm)} km`
  }
}
