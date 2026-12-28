import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Field, NumberField } from '../components/Field.tsx'
import { groupNames } from '../domain/groups.ts'
import type { Device, DeviceKind, EMoto, TrackerEvent } from '../domain/model.ts'
import { newEntry, touchEntry } from '../domain/newEntry.ts'
import { findOdometerConflict, odometerPoints, START_POINT_ID } from '../domain/odometer.ts'
import { formatDateTime, formatNumber, KIND_LABELS, nowLocal, STANDALONE_KINDS, toInput } from '../format.ts'
import { FormReader, type FormErrors } from '../formReader.ts'
import { useTracker } from '../TrackerContext.tsx'
import { NotFound } from './NotFound.tsx'

/** Legt ein Gerät oder Verbrauchsmaterial an oder bearbeitet es. Die Art lässt sich später nicht mehr ändern. */
export function DeviceFormPage() {
  const { deviceId, parentId: parentParam } = useParams()
  const { devices, events } = useTracker()
  const device = devices.find((candidate) => candidate.id === deviceId)
  if (deviceId && !device) return <NotFound />

  const parentId = device?.kind === 'consumable' ? device.parentId : parentParam
  const parent = devices.find((candidate) => candidate.id === parentId)
  if (parentId && (!parent || parent.kind === 'consumable')) return <NotFound />
  return (
    <DeviceForm
      device={device}
      parent={parent}
      events={events.filter((event) => event.deviceId === deviceId)}
    />
  )
}

interface FormProps {
  device: Device | undefined
  /** Das zugehörige Gerät, nur bei Verbrauchsmaterial. */
  parent: Device | undefined
  events: TrackerEvent[]
}

function DeviceForm({ device, parent, events }: FormProps) {
  const navigate = useNavigate()
  const { devices, saveDevices } = useTracker()
  const [kind, setKind] = useState<DeviceKind>(device?.kind ?? (parent ? 'consumable' : 'gadget'))
  const [errors, setErrors] = useState<FormErrors>({})

  const cancelTarget = device ?? parent
  const cancelUrl = cancelTarget ? `/geraet/${cancelTarget.id}` : '/'

  // Die Eingabefelder verwalten ihren Wert selbst (defaultValue statt v-model),
  // gelesen wird das Formular erst beim Abschicken.
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormReader(event.currentTarget)
    const entry = readDevice(form, kind, device, parent, events)
    setErrors(form.errors)
    if (form.valid && (await saveDevices([entry]))) {
      await navigate(`/geraet/${parent?.id ?? entry.id}`, { replace: true })
    }
  }

  return (
    <>
      {parent && <p className="kicker">{parent.name}</p>}
      <h1>
        {device ? `${device.name} bearbeiten` : parent ? 'Neues Verbrauchsmaterial' : 'Neues Gerät'}
      </h1>
      <form onSubmit={submit} noValidate>
        {!device && !parent && (
          <fieldset className="choices">
            <legend>Art</legend>
            {STANDALONE_KINDS.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name="kind"
                  checked={kind === option}
                  onChange={() => {
                    setKind(option)
                    setErrors({})
                  }}
                />
                {KIND_LABELS[option]}
              </label>
            ))}
          </fieldset>
        )}

        <Field name="name" label="Name" errors={errors} defaultValue={device?.name} />
        {!parent && (
          <Field
            name="group"
            label="Gruppe (optional)"
            hint="Geräte mit derselben Gruppe stehen in der Übersicht zusammen."
            errors={errors}
            suggestions={groupNames(devices)}
            defaultValue={device?.group}
          />
        )}

        {kind === 'gadget' && (
          <NumberField
            name="reminderIntervalDays"
            label="Laden alle"
            unit="Tage"
            errors={errors}
            defaultValue={device?.kind === 'gadget' ? device.reminderIntervalDays : 90}
          />
        )}
        {kind === 'battery' && (
          <>
            <Field
              name="batteryType"
              label="Batterietyp (optional)"
              errors={errors}
              suggestions={['AA', 'AAA', 'C', 'D', '9 V', 'CR2032', 'CR2025']}
              defaultValue={device?.kind === 'battery' ? device.batteryType : ''}
            />
            <NumberField
              name="batteryCount"
              label="Anzahl"
              errors={errors}
              defaultValue={device?.kind === 'battery' ? device.batteryCount : 1}
            />
          </>
        )}
        {kind === 'consumable' && (
          <fieldset className="choices">
            <legend>Was du erfasst</legend>
            <label>
              <input
                type="radio"
                name="renewal"
                value="refill"
                defaultChecked={device?.kind !== 'consumable' || device.renewal === 'refill'}
              />
              Nachfüllen
            </label>
            <label>
              <input
                type="radio"
                name="renewal"
                value="replace"
                defaultChecked={device?.kind === 'consumable' && device.renewal === 'replace'}
              />
              Tausch
            </label>
          </fieldset>
        )}
        {kind === 'emoto' && (
          <EMotoFields moto={device?.kind === 'emoto' ? device : undefined} errors={errors} />
        )}

        <Field name="note" label="Notiz (optional)" errors={errors} defaultValue={device?.note} />

        <div className="actions">
          <button type="submit" className="primary">
            Speichern
          </button>
          <Link to={cancelUrl} className="button">
            Abbrechen
          </Link>
        </div>
      </form>
    </>
  )
}

function EMotoFields({ moto, errors }: { moto: EMoto | undefined; errors: FormErrors }) {
  return (
    <>
      <NumberField
        name="capacityKwh"
        label="Akkukapazität (optional)"
        unit="kWh"
        hint="Wird gebraucht, um Teilladungen in den Ladestand einzurechnen."
        errors={errors}
        defaultValue={toInput(moto?.capacityKwh)}
      />
      <NumberField
        name="rangeKm"
        label="Reichweite bei vollem Akku"
        unit="km"
        errors={errors}
        defaultValue={toInput(moto?.rangeKm)}
      />
      <NumberField
        name="chargePowerW"
        label="Übliche Ladeleistung"
        unit="W"
        errors={errors}
        defaultValue={toInput(moto?.chargePowerW)}
      />
      <NumberField
        name="chargeLossPercent"
        label="Ladeverlust"
        unit="%"
        hint="Anteil der Energie aus der Steckdose, der nicht im Akku ankommt."
        errors={errors}
        defaultValue={toInput(moto?.chargeLossPercent ?? 10)}
      />
      <fieldset>
        <legend>Ausgangsstand</legend>
        <p className="hint">
          {moto
            ? 'Ab hier rechnet die App. Den heutigen Ladestand korrigierst du besser mit „Stand erfassen“.'
            : 'Ab hier rechnet die App. Trag ein, was jetzt gilt.'}
        </p>
        <Field
          name="startDate"
          label="Zeitpunkt"
          type="datetime-local"
          errors={errors}
          defaultValue={moto?.start.date ?? nowLocal()}
        />
        <NumberField
          name="startOdometerKm"
          label="Kilometerstand"
          unit="km"
          errors={errors}
          defaultValue={toInput(moto?.start.odometerKm)}
        />
        <NumberField
          name="startChargePercent"
          label="Ladestand"
          unit="%"
          errors={errors}
          defaultValue={toInput(moto?.start.chargePercent)}
        />
      </fieldset>
    </>
  )
}

function readDevice(
  form: FormReader,
  kind: DeviceKind,
  existing: Device | undefined,
  parent: Device | undefined,
  events: TrackerEvent[],
): Device {
  const base = {
    ...(existing ? touchEntry(existing) : newEntry()),
    name: form.requiredText('name'),
    note: form.text('note'),
  }
  const group = form.text('group') || undefined
  switch (kind) {
    case 'gadget':
      return {
        ...base,
        kind,
        group,
        reminderIntervalDays: form.number('reminderIntervalDays', {
          integer: true,
          positive: true,
          max: 3650,
        }),
      }
    case 'battery':
      return {
        ...base,
        kind,
        group,
        batteryType: form.text('batteryType'),
        batteryCount: form.number('batteryCount', { integer: true, positive: true }),
      }
    case 'consumable':
      if (!parent) throw new Error('Verbrauchsmaterial braucht ein Gerät.')
      return {
        ...base,
        kind,
        parentId: parent.id,
        renewal: form.text('renewal') === 'replace' ? 'replace' : 'refill',
      }
    case 'car':
    case 'plain':
      return { ...base, kind, group }
    case 'emoto': {
      const moto: EMoto = {
        ...base,
        kind,
        group,
        capacityKwh: form.optionalNumber('capacityKwh', { positive: true }),
        rangeKm: form.number('rangeKm', { positive: true }),
        chargePowerW: form.number('chargePowerW', { positive: true, thousands: true }),
        chargeLossPercent: form.number('chargeLossPercent', { min: 0, max: 90 }),
        start: {
          date: form.pastDateTime('startDate', nowLocal()),
          odometerKm: form.number('startOdometerKm', { min: 0, thousands: true }),
          chargePercent: form.number('startChargePercent', { min: 0, max: 100 }),
        },
      }
      const start = { id: START_POINT_ID, date: moto.start.date, km: moto.start.odometerKm }
      const conflict = findOdometerConflict(start, odometerPoints(moto, events))
      if (conflict) {
        form.fail(
          'startOdometerKm',
          `Passt nicht zum Eintrag vom ${formatDateTime(conflict.date)} mit ${formatNumber(conflict.km)} km.`,
        )
      }
      return moto
    }
  }
}
