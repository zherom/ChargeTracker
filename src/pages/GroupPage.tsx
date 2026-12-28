import { useState, type SubmitEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Field } from '../components/Field.tsx'
import { touchEntry } from '../domain/newEntry.ts'
import { FormReader, type FormErrors } from '../formReader.ts'
import { useTracker } from '../TrackerContext.tsx'
import { NotFound } from './NotFound.tsx'

/** Benennt eine Gruppe um oder löst sie auf. Die Geräte bleiben dabei erhalten. */
export function GroupPage() {
  const { name } = useParams()
  const navigate = useNavigate()
  const { devices, saveDevices } = useTracker()
  const [errors, setErrors] = useState<FormErrors>({})

  const members = devices
    .filter((device) => device.kind !== 'consumable')
    .filter((device) => device.group === name)
  if (!name || members.length === 0) return <NotFound />

  async function moveTo(group: string | undefined) {
    const changed = members.map((device) => ({ ...device, ...touchEntry(device), group }))
    if (await saveDevices(changed)) await navigate('/', { replace: true })
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormReader(event.currentTarget)
    const newName = form.requiredText('name')
    if (newName !== name && devices.some((device) => device.group === newName)) {
      form.fail('name', 'Diese Gruppe gibt es schon.')
    }
    setErrors(form.errors)
    if (form.valid) await moveTo(newName)
  }

  async function dissolve() {
    const question = `Gruppe „${name}“ auflösen? Die Geräte und ihre Ereignisse bleiben erhalten.`
    if (window.confirm(question)) await moveTo(undefined)
  }

  return (
    <>
      <h1>Gruppe bearbeiten</h1>
      <form onSubmit={submit} noValidate>
        <Field name="name" label="Name" errors={errors} defaultValue={name} />
        <p className="hint">
          Enthält: {members.map((device) => device.name).join(', ')}. Welche Geräte dazugehören, legst
          du beim jeweiligen Gerät fest.
        </p>
        <div className="actions">
          <button type="submit" className="primary">
            Speichern
          </button>
          <Link to="/" className="button">
            Abbrechen
          </Link>
          <button type="button" className="danger" onClick={dissolve}>
            Gruppe auflösen
          </button>
        </div>
      </form>
    </>
  )
}
