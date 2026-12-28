import { Link } from 'react-router'
import { DeviceStatus } from '../components/DeviceStatus.tsx'
import { newEntry } from '../domain/newEntry.ts'
import type { Device, DeviceKind, TrackerEvent } from '../domain/model.ts'
import { nextChargeDay } from '../domain/reminder.ts'
import { KIND_LABELS, nowLocal } from '../format.ts'
import { useTracker } from '../TrackerContext.tsx'

const KINDS = Object.keys(KIND_LABELS) as DeviceKind[]

export function OverviewPage() {
  const { devices, events, saveEvent } = useTracker()

  if (devices.length === 0) {
    return (
      <>
        <h1>Geräte</h1>
        <p>
          Hier erscheinen deine Gadgets, Geräte und Fahrzeuge. Alle Daten bleiben in diesem Browser.
        </p>
        <div className="actions">
          <Link to="/neu" className="button primary">
            Erstes Gerät anlegen
          </Link>
          <Link to="/daten" className="button">
            Daten importieren
          </Link>
        </div>
      </>
    )
  }

  const eventsByDevice = Map.groupBy(events, (event) => event.deviceId)
  const eventsOf = (device: Device) => eventsByDevice.get(device.id) ?? []

  return (
    <>
      <div className="title-row">
        <h1>Geräte</h1>
        <Link to="/neu" className="button primary">
          Neu
        </Link>
      </div>
      {KINDS.map((kind) => {
        const group = devices
          .filter((device) => device.kind === kind)
          .toSorted((a, b) => compareDevices(a, b, eventsOf))
        if (group.length === 0) return null
        return (
          <section key={kind}>
            <h2>{KIND_LABELS[kind]}</h2>
            <ul className="cards">
              {group.map((device) => (
                <li key={device.id} className="card">
                  <h3>
                    <Link to={`/geraet/${device.id}`}>{device.name}</Link>
                  </h3>
                  <DeviceStatus device={device} events={eventsOf(device)} />
                  {device.kind === 'gadget' && (
                    <button
                      type="button"
                      onClick={() =>
                        saveEvent({
                          ...newEntry(),
                          type: 'gadgetCharge',
                          deviceId: device.id,
                          date: nowLocal(),
                          note: '',
                        })
                      }
                    >
                      Jetzt geladen<span className="visually-hidden">: {device.name}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

/** Gadgets nach Fälligkeit, solche ohne Ladung zuerst. Alles andere nach Name. */
function compareDevices(a: Device, b: Device, eventsOf: (device: Device) => TrackerEvent[]): number {
  if (a.kind === 'gadget' && b.kind === 'gadget') {
    const dayA = nextChargeDay(a, eventsOf(a)) ?? ''
    const dayB = nextChargeDay(b, eventsOf(b)) ?? ''
    if (dayA !== dayB) return dayA < dayB ? -1 : 1
  }
  return a.name.localeCompare(b.name, 'de')
}
