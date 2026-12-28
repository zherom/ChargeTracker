import type { Device } from './model.ts'

/** Alle verwendeten Gruppennamen, alphabetisch. */
export function groupNames(devices: Device[]): string[] {
  const names = devices.flatMap((device) => (device.group ? [device.group] : []))
  return [...new Set(names)].toSorted((a, b) => a.localeCompare(b, 'de'))
}
