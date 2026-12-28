import { Link } from 'react-router'
import { DeviceEntry } from '../components/DeviceEntry.tsx'
import { groupNames } from '../domain/groups.ts'
import type { Device, TrackerEvent } from '../domain/model.ts'
import { nextChargeDay } from '../domain/reminder.ts'
import { groupUrl, KIND_LABELS, STANDALONE_KINDS } from '../format.ts'
import { useTracker } from '../TrackerContext.tsx'

export function OverviewPage() {
  const { devices, events } = useTracker()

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
  const groups = groupNames(devices)

  return (
    <>
      <div className="title-row">
        <h1>Geräte</h1>
        <Link to="/neu" className="button primary">
          Neu
        </Link>
      </div>
      {groups.length > 0 && (
        <section>
          <h2>Gruppen</h2>
          <ul className="cards">
            {groups.map((group) => (
              <li key={group} className="card">
                <div className="title-row">
                  <h3>{group}</h3>
                  <Link to={groupUrl(group)}>
                    Bearbeiten<span className="visually-hidden">: Gruppe {group}</span>
                  </Link>
                </div>
                <ul className="group-entries">
                  {devices
                    .filter((device) => device.group === group)
                    .toSorted(compareInGroup)
                    .map((device) => (
                      <li key={device.id}>
                        <DeviceEntry device={device} heading="h4" />
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
      {STANDALONE_KINDS.map((kind) => {
        const sameKind = devices
          .filter((device) => !device.group && device.kind === kind)
          .toSorted((a, b) => compareDevices(a, b, eventsOf))
        if (sameKind.length === 0) return null
        return (
          <section key={kind}>
            <h2>{KIND_LABELS[kind]}</h2>
            <ul className="cards">
              {sameKind.map((device) => (
                <li key={device.id} className="card">
                  <DeviceEntry device={device} heading="h3" />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

/** Feste Reihenfolge nach Art und Name, damit die Einträge einer Gruppe nicht springen. */
function compareInGroup(a: Device, b: Device): number {
  return (
    STANDALONE_KINDS.indexOf(a.kind) - STANDALONE_KINDS.indexOf(b.kind) ||
    a.name.localeCompare(b.name, 'de')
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
