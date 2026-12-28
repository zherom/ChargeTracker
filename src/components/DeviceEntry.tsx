import { Link } from 'react-router'
import { consumablesOf, type Device } from '../domain/model.ts'
import { newEntry } from '../domain/newEntry.ts'
import { fullName, nowLocal } from '../format.ts'
import { useTracker } from '../TrackerContext.tsx'
import { DeviceStatus } from './DeviceStatus.tsx'

interface Props {
  device: Device
  heading: 'h3' | 'h4' | 'h5'
}

/** Ein Gerät in einer Liste: Name, Stand und Schnellerfassung, darunter sein Verbrauchsmaterial. */
export function DeviceEntry({ device, heading: Heading }: Props) {
  const { devices, events } = useTracker()
  const consumables = consumablesOf(device.id, devices)
  return (
    <div className="entry">
      <Heading>
        <Link to={`/geraet/${device.id}`}>{device.name}</Link>
      </Heading>
      <DeviceStatus
        device={device}
        events={events.filter((event) => event.deviceId === device.id)}
      />
      <QuickEntryButton device={device} />
      {consumables.length > 0 && (
        <ul className="consumables">
          {consumables.map((consumable) => (
            <li key={consumable.id}>
              {/* Eine Komponente darf sich selbst verwenden, wie in Vue. */}
              <DeviceEntry device={consumable} heading={Heading === 'h3' ? 'h4' : 'h5'} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Erfasst Ereignisse, die nur ein Datum haben, mit einem Klick. */
function QuickEntryButton({ device }: { device: Device }) {
  const { devices, saveEvent } = useTracker()
  if (device.kind !== 'gadget' && device.kind !== 'consumable') return null

  const type = device.kind === 'gadget' ? 'gadgetCharge' : 'renewal'
  const label =
    device.kind === 'gadget'
      ? 'Jetzt geladen'
      : device.renewal === 'refill'
        ? 'Jetzt nachgefüllt'
        : 'Jetzt getauscht'
  return (
    <button
      type="button"
      onClick={() =>
        saveEvent({ ...newEntry(), type, deviceId: device.id, date: nowLocal(), note: '' })
      }
    >
      {label}
      <span className="visually-hidden">: {fullName(device, devices)}</span>
    </button>
  )
}
