import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Field, NumberField } from '../components/Field.tsx'
import {
  EVENT_TYPES,
  type Device,
  type EMoto,
  type EventOf,
  type EventType,
  type TrackerEvent,
} from '../domain/model.ts'
import { newEntry, touchEntry } from '../domain/newEntry.ts'
import { findOdometerConflict, odometerPoints } from '../domain/odometer.ts'
import { eventLabel, formatDateTime, formatNumber, fullName, nowLocal, toInput } from '../format.ts'
import { FormReader, parseNumber, type FormErrors } from '../formReader.ts'
import { useTracker } from '../TrackerContext.tsx'
import { NotFound } from './NotFound.tsx'

/** Erfasst ein neues Ereignis (/neu/:type) oder bearbeitet ein vorhandenes. */
export function EventFormPage() {
  const { deviceId, eventId, type: typeParam } = useParams()
  const { devices, events } = useTracker()

  const device = devices.find((candidate) => candidate.id === deviceId)
  if (!device) return <NotFound />
  const existing = events.find((event) => event.id === eventId && event.deviceId === deviceId)
  const type = existing?.type ?? EVENT_TYPES[device.kind].find((known) => known === typeParam)
  if (!type || (eventId && !existing)) return <NotFound />

  return <EventForm device={device} type={type} existing={existing} />
}

interface FormProps {
  device: Device
  type: EventType
  existing: TrackerEvent | undefined
}

function EventForm({ device, type, existing }: FormProps) {
  const navigate = useNavigate()
  const { devices, events: allEvents, saveEvent, deleteEvent } = useTracker()
  const [errors, setErrors] = useState<FormErrors>({})

  const deviceUrl = `/geraet/${device.id}`
  const events = allEvents.filter((event) => event.deviceId === device.id)
  const odometer = odometerPoints(device, events)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormReader(event.currentTarget)
    const entry = readEvent(form, type, device, existing)
    if ('odometerKm' in entry && entry.odometerKm !== null) {
      const point = { id: entry.id, date: entry.date, km: entry.odometerKm }
      const conflict = findOdometerConflict(point, odometer)
      if (conflict) {
        form.fail(
          'odometerKm',
          `Passt nicht zum Eintrag vom ${formatDateTime(conflict.date)} mit ${formatNumber(conflict.km)} km.`,
        )
      }
    }
    setErrors(form.errors)
    if (form.valid && (await saveEvent(entry))) await navigate(deviceUrl, { replace: true })
  }

  async function remove(target: TrackerEvent) {
    if (window.confirm('Dieses Ereignis löschen?') && (await deleteEvent(target.id))) {
      await navigate(deviceUrl, { replace: true })
    }
  }

  const lastKm = odometer.length > 0 ? Math.max(...odometer.map((point) => point.km)) : null
  const odometerHint = lastKm === null ? undefined : `Höchster Stand bisher: ${formatNumber(lastKm)} km`

  return (
    <>
      <p className="kicker">{fullName(device, devices)}</p>
      <h1>
        {eventLabel(type, device)} {existing ? 'bearbeiten' : 'erfassen'}
      </h1>
      <form onSubmit={submit} noValidate>
        <Field
          name="date"
          label="Zeitpunkt"
          type="datetime-local"
          errors={errors}
          defaultValue={existing?.date ?? nowLocal()}
        />

        {type === 'batteryChange' && (
          <Field
            name="brand"
            label="Marke der neuen Batterien"
            errors={errors}
            suggestions={knownBrands(allEvents)}
            defaultValue={existing?.type === 'batteryChange' ? existing.brand : ''}
          />
        )}
        {type === 'refuel' && (
          <RefuelFields
            existing={existing?.type === 'refuel' ? existing : undefined}
            errors={errors}
            odometerHint={odometerHint}
          />
        )}
        {type === 'emotoCharge' && device.kind === 'emoto' && (
          <EMotoChargeFields
            moto={device}
            existing={existing?.type === 'emotoCharge' ? existing : undefined}
            errors={errors}
            odometerHint={odometerHint}
          />
        )}
        {type === 'emotoReading' && (
          <EMotoReadingFields
            existing={existing?.type === 'emotoReading' ? existing : undefined}
            errors={errors}
            odometerHint={odometerHint}
          />
        )}

        <Field name="note" label="Notiz (optional)" errors={errors} defaultValue={existing?.note} />

        <div className="actions">
          <button type="submit" className="primary">
            Speichern
          </button>
          <Link to={deviceUrl} className="button">
            Abbrechen
          </Link>
          {existing && (
            <button type="button" className="danger" onClick={() => remove(existing)}>
              Löschen
            </button>
          )}
        </div>
      </form>
    </>
  )
}

interface FieldsProps<T extends EventType> {
  existing: EventOf<T> | undefined
  errors: FormErrors
  odometerHint: string | undefined
}

function RefuelFields({ existing, errors, odometerHint }: FieldsProps<'refuel'>) {
  return (
    <>
      <NumberField
        name="liters"
        label="Menge"
        unit="l"
        errors={errors}
        defaultValue={toInput(existing?.liters)}
      />
      <NumberField
        name="pricePerLiter"
        label="Preis pro Liter"
        unit="€"
        errors={errors}
        defaultValue={toInput(existing?.pricePerLiter)}
      />
      <NumberField
        name="odometerKm"
        label="Kilometerstand (optional)"
        unit="km"
        hint={odometerHint}
        errors={errors}
        defaultValue={toInput(existing?.odometerKm)}
      />
    </>
  )
}

function EMotoChargeFields({
  moto,
  existing,
  errors,
  odometerHint,
}: FieldsProps<'emotoCharge'> & { moto: EMoto }) {
  const minutes = existing?.durationMin ?? null
  // Diese beiden Felder steuert React (value + onChange, das ausgeschriebene v-model),
  // weil sich der Hinweis bei jeder Eingabe mitändert.
  const [hoursText, setHoursText] = useState(minutes === null ? '' : String(Math.floor(minutes / 60)))
  const [minutesText, setMinutesText] = useState(minutes === null ? '' : toInput(minutes % 60))

  const hours = (parseNumber(hoursText) ?? 0) + (parseNumber(minutesText) ?? 0) / 60
  const kwhHint =
    hours > 0
      ? `Ohne Angabe rechnet die App mit ca. ${formatNumber((hours * moto.chargePowerW) / 1000, 2)} kWh (${formatNumber(moto.chargePowerW)} W).`
      : 'Ohne Angabe wird sie aus der Ladedauer berechnet.'

  return (
    <>
      <NumberField
        name="odometerKm"
        label="Kilometerstand"
        unit="km"
        hint={odometerHint}
        errors={errors}
        defaultValue={toInput(existing?.odometerKm)}
      />
      <div className="field-pair">
        <NumberField
          name="hours"
          label="Ladedauer"
          unit="Std."
          errors={errors}
          value={hoursText}
          onChange={(event) => setHoursText(event.target.value)}
        />
        <NumberField
          name="minutes"
          label="Minuten"
          unit="Min."
          errors={errors}
          value={minutesText}
          onChange={(event) => setMinutesText(event.target.value)}
        />
      </div>
      <NumberField
        name="kwh"
        label="Geladene Energie (optional)"
        unit="kWh"
        hint={kwhHint}
        errors={errors}
        defaultValue={toInput(existing?.kwh)}
      />
      <label className="checkbox">
        <input type="checkbox" name="full" defaultChecked={existing?.full} />
        Vollgeladen
      </label>
    </>
  )
}

function EMotoReadingFields({ existing, errors, odometerHint }: FieldsProps<'emotoReading'>) {
  return (
    <>
      <NumberField
        name="odometerKm"
        label="Kilometerstand"
        unit="km"
        hint={odometerHint}
        errors={errors}
        defaultValue={toInput(existing?.odometerKm)}
      />
      <NumberField
        name="chargePercent"
        label="Ladestand korrigieren (optional)"
        unit="%"
        hint="Leer lassen, dann schätzt die App ihn aus den gefahrenen Kilometern."
        errors={errors}
        defaultValue={toInput(existing?.chargePercent)}
      />
    </>
  )
}

function readEvent(
  form: FormReader,
  type: EventType,
  device: Device,
  existing: TrackerEvent | undefined,
): TrackerEvent {
  const base = {
    ...(existing ? touchEntry(existing) : newEntry()),
    deviceId: device.id,
    date: form.pastDateTime('date', nowLocal()),
    note: form.text('note'),
  }
  const odometerRules = { min: 0, thousands: true }
  switch (type) {
    case 'gadgetCharge':
    case 'renewal':
      return { ...base, type }
    case 'batteryChange':
      return { ...base, type, brand: form.requiredText('brand') }
    case 'refuel':
      return {
        ...base,
        type,
        liters: form.number('liters', { positive: true }),
        pricePerLiter: form.number('pricePerLiter', { positive: true }),
        odometerKm: form.optionalNumber('odometerKm', odometerRules),
      }
    case 'emotoCharge': {
      const hours = form.optionalNumber('hours', { min: 0 }) ?? 0
      const minutes = form.optionalNumber('minutes', { min: 0 }) ?? 0
      const durationMin = Math.round(hours * 60 + minutes) || null
      const kwh = form.optionalNumber('kwh', { positive: true })
      const full = form.checked('full')
      if (durationMin === null && kwh === null && !full) {
        form.fail('hours', 'Bitte Ladedauer oder Energie angeben oder „Vollgeladen“ ankreuzen.')
      }
      return {
        ...base,
        type,
        odometerKm: form.number('odometerKm', odometerRules),
        durationMin,
        kwh,
        full,
      }
    }
    case 'emotoReading':
      return {
        ...base,
        type,
        odometerKm: form.number('odometerKm', odometerRules),
        chargePercent: form.optionalNumber('chargePercent', { min: 0, max: 100 }),
      }
  }
}

/** Schon verwendete Marken als Vorschläge, damit jede Marke immer gleich geschrieben wird. */
function knownBrands(events: TrackerEvent[]): string[] {
  const brands = events.flatMap((event) => (event.type === 'batteryChange' ? [event.brand] : []))
  return [...new Set(brands)].toSorted((a, b) => a.localeCompare(b, 'de'))
}
