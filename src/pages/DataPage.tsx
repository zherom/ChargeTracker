import { useState, type ChangeEvent } from 'react'
import { ImportError, parseBackup, serializeBackup } from '../domain/backup.ts'
import type { TrackerData } from '../domain/model.ts'
import { nowLocal } from '../format.ts'
import { useTracker } from '../TrackerContext.tsx'

export function DataPage() {
  const { devices, events, importData } = useTracker()
  const [pending, setPending] = useState<{ fileName: string; data: TrackerData } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  function exportData() {
    const json = serializeBackup({ devices, events }, new Date())
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `chargetracker-${nowLocal().slice(0, 10)}.json`
    link.click()
    // Erst später freigeben, manche Browser lesen die Datei verzögert.
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setPending(null)
    setError(null)
    setDone(null)
    try {
      setPending({ fileName: file.name, data: parseBackup(await file.text()) })
    } catch (cause) {
      setError(cause instanceof ImportError ? cause.message : 'Die Datei lässt sich nicht lesen.')
    }
    // Zurücksetzen, damit dieselbe Datei noch einmal gewählt werden kann.
    input.value = ''
  }

  async function runImport(data: TrackerData, mode: 'merge' | 'replace') {
    const question = `Alle vorhandenen Daten (${countText({ devices, events })}) durch die Datei ersetzen?`
    if (mode === 'replace' && devices.length > 0 && !window.confirm(question)) return
    if (await importData(data, mode)) {
      setPending(null)
      setDone(mode === 'merge' ? 'Die Daten sind zusammengeführt.' : 'Die Daten sind ersetzt.')
    }
  }

  return (
    <>
      <h1>Daten</h1>
      <p>
        In diesem Browser gespeichert: {countText({ devices, events })}. Zum Sichern oder Übertragen
        auf ein anderes Gerät exportierst du sie als Datei.
      </p>

      <h2>Export</h2>
      <button type="button" className="primary" onClick={exportData} disabled={devices.length === 0}>
        Als JSON exportieren
      </button>

      <h2>Import</h2>
      <label className="field">
        Exportierte Datei auswählen
        <input type="file" accept=".json,application/json" onChange={chooseFile} />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <div className="card">
          <p>
            <strong>{pending.fileName}</strong> enthält {countText(pending.data)}.
          </p>
          <p className="hint">
            Beim Zusammenführen bleibt alles Vorhandene erhalten. Gibt es einen Eintrag doppelt, gilt
            die neuere Fassung. Hier gelöschte Einträge kommen zurück, wenn sie in der Datei stehen.
          </p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => runImport(pending.data, 'merge')}>
              Zusammenführen
            </button>
            <button type="button" className="danger" onClick={() => runImport(pending.data, 'replace')}>
              Alles ersetzen
            </button>
          </div>
        </div>
      )}
      <output>{done}</output>
    </>
  )
}

function countText({ devices, events }: TrackerData): string {
  const eventText = events.length === 1 ? '1 Ereignis' : `${events.length} Ereignisse`
  const consumables = devices.filter((device) => device.kind === 'consumable').length
  const count = devices.length - consumables
  const deviceText = count === 1 ? '1 Gerät' : `${count} Geräte`
  return consumables > 0
    ? `${deviceText}, ${consumables}-mal Verbrauchsmaterial und ${eventText}`
    : `${deviceText} und ${eventText}`
}
