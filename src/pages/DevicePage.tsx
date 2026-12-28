import { Link, useNavigate, useParams } from 'react-router'
import { DeviceEntry } from '../components/DeviceEntry.tsx'
import { DeviceStatus } from '../components/DeviceStatus.tsx'
import { chargedKwh } from '../domain/charge.ts'
import { consumablesOf, EVENT_TYPES, newestFirst, type Device, type TrackerEvent } from '../domain/model.ts'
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
  const consumables = consumablesOf(device.id, devices)
  const parent =
    device.kind === 'consumable'
      ? devices.find((candidate) => candidate.id === device.parentId)
      : undefined

  const noun = device.kind === 'consumable' ? 'Verbrauchsmaterial' : 'Gerät'
  const eventTypes = EVENT_TYPES[device.kind]

  async function remove(target: Device) {
    const contents = consumables.length > 0 ? 'Verbrauchsmaterial und allen Ereignissen' : 'allen Ereignissen'
    const question = `„${fullName(target, devices)}“ mit ${contents} löschen?`
    if (window.confirm(question) && (await deleteDevice(target.id))) {
      await navigate(parent ? `/geraet/${parent.id}` : '/', { replace: true })
    }
  }

  return (
    <>
      <p className="kicker">
        {parent && (
          <>
            <Link to={`/geraet/${parent.id}`}>{parent.name}</Link>
            {' · '}
          </>
        )}
        {device.group && `${device.group} · `}
        {KIND_LABELS[device.kind]}
      </p>
      <h1>{device.name}</h1>
      <DeviceStatus device={device} events={events} />
      <p className="hint">{describeDevice(device)}</p>
      {device.note && <p className="note">{device.note}</p>}

      <div className="actions">
        {eventTypes.map((type, index) => (
          <Link
            key={type}
            to={`/geraet/${device.id}/neu/${type}`}
            className={index === 0 ? 'button primary' : 'button'}
          >
            {eventLabel(type, device)} erfassen
          </Link>
        ))}
      </div>

      {device.kind !== 'consumable' && (
        <>
          <h2>Verbrauchsmaterial</h2>
          {consumables.length === 0 && (
            <p>Was du an diesem Gerät nachfüllst oder tauschst, zum Beispiel Seife oder eine Kartusche.</p>
          )}
          <ul className="consumables">
            {consumables.map((consumable) => (
              <li key={consumable.id}>
                <DeviceEntry device={consumable} heading="h3" />
              </li>
            ))}
          </ul>
          <div className="actions">
            <Link
              to={`/geraet/${device.id}/verbrauchsmaterial/neu`}
              className={eventTypes.length === 0 ? 'button primary' : 'button'}
            >
              Verbrauchsmaterial hinzufügen
            </Link>
          </div>
        </>
      )}

      {eventTypes.length > 0 && <h2>Ereignisse</h2>}
      {eventTypes.length > 0 && events.length === 0 && <p>Noch keine Ereignisse.</p>}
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
          {noun} bearbeiten
        </Link>
        <button type="button" className="danger" onClick={() => remove(device)}>
          {noun} löschen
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
    case 'plain':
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
