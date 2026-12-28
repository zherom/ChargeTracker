/** Verwaltungsfelder für einen neuen Eintrag. */
export function newEntry(now = new Date()) {
  const timestamp = now.toISOString()
  return { id: crypto.randomUUID(), createdAt: timestamp, updatedAt: timestamp }
}

/** Verwaltungsfelder für eine Änderung: ID und Anlagedatum bleiben erhalten. */
export function touchEntry(entry: { id: string; createdAt: string }, now = new Date()) {
  return { id: entry.id, createdAt: entry.createdAt, updatedAt: now.toISOString() }
}
