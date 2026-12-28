import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { mergeData } from './domain/backup.ts'
import type { Device, TrackerData, TrackerEvent } from './domain/model.ts'
import type { TrackerStore } from './storage/store.ts'

/** Alle Aktionen melden zurück, ob das Speichern geklappt hat. */
interface Tracker extends TrackerData {
  saveDevices(devices: Device[]): Promise<boolean>
  deleteDevice(id: string): Promise<boolean>
  saveEvent(event: TrackerEvent): Promise<boolean>
  deleteEvent(id: string): Promise<boolean>
  importData(data: TrackerData, mode: 'merge' | 'replace'): Promise<boolean>
}

// Ein Context entspricht provide/inject in Vue: Der Provider stellt Daten bereit,
// jede Komponente darunter liest sie mit useTracker().
const TrackerContext = createContext<Tracker | null>(null)

export function useTracker(): Tracker {
  const tracker = use(TrackerContext)
  if (!tracker) throw new Error('useTracker() braucht einen TrackerProvider.')
  return tracker
}

interface Props {
  openStore: () => Promise<TrackerStore>
  children: ReactNode
}

export function TrackerProvider({ openStore, children }: Props) {
  // useState entspricht ref(): Erst setState löst ein neues Rendern aus, Mutieren nicht.
  const [store, setStore] = useState<TrackerStore | null>(null)
  const [data, setData] = useState<TrackerData | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Läuft nach dem ersten Rendern, ähnlich wie onMounted(). Die zurückgegebene
  // Funktion räumt auf wie onUnmounted().
  useEffect(() => {
    let active = true
    async function open() {
      try {
        const opened = await openStore()
        const loaded = await opened.load()
        if (!active) return
        setStore(opened)
        setData(loaded)
      } catch (cause) {
        if (active) setError(`Der Speicher lässt sich nicht öffnen: ${messageOf(cause)}`)
      }
    }
    void open()
    return () => {
      active = false
    }
  }, [openStore])

  // useMemo entspricht computed(), nur nennt man die Abhängigkeiten selbst.
  const tracker = useMemo<Tracker | null>(() => {
    if (!store || !data) return null

    async function change(action: (store: TrackerStore) => Promise<void>): Promise<boolean> {
      try {
        await action(store!)
        setData(await store!.load())
        setError(null)
        return true
      } catch (cause) {
        setError(`Das hat nicht geklappt: ${messageOf(cause)}`)
        return false
      }
    }

    return {
      ...data,
      saveDevices: (devices) => change((s) => s.saveDevices(devices)),
      deleteDevice: (id) => change((s) => s.deleteDevice(id)),
      saveEvent: (event) => change((s) => s.saveEvent(event)),
      deleteEvent: (id) => change((s) => s.deleteEvent(id)),
      importData: (incoming, mode) =>
        change(async (s) =>
          s.replaceAll(mode === 'merge' ? mergeData(await s.load(), incoming) : incoming),
        ),
    }
  }, [store, data])

  return (
    <>
      {error && (
        <p className="banner" role="alert">
          {error}
        </p>
      )}
      {tracker && <TrackerContext value={tracker}>{children}</TrackerContext>}
      {!tracker && !error && <p className="loading">Lädt …</p>}
    </>
  )
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}
