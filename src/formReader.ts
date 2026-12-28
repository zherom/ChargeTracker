/**
 * Liest und prüft die Werte eines abgeschickten Formulars. Fehler werden gesammelt,
 * damit alle Felder auf einmal markiert werden können.
 */
export type FormErrors = Record<string, string>

interface NumberRules {
  min?: number
  /** Der Wert muss größer als 0 sein. */
  positive?: boolean
  max?: number
  integer?: boolean
  /** "12.345" als zwölftausend lesen, nicht als 12,345. Für Kilometerstände. */
  thousands?: boolean
}

export function parseNumber(text: string, thousands = false): number | null {
  let normalized = text.replace(/\s/g, '')
  if (normalized.includes(',')) {
    if (!/^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(normalized)) return null
    normalized = normalized.replaceAll('.', '').replace(',', '.')
  } else if (thousands && /^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replaceAll('.', '')
  }
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null
}

export class FormReader {
  readonly errors: FormErrors = {}
  private readonly data: FormData

  constructor(form: HTMLFormElement | FormData) {
    this.data = form instanceof FormData ? form : new FormData(form)
  }

  get valid(): boolean {
    return Object.keys(this.errors).length === 0
  }

  fail(name: string, message: string): void {
    this.errors[name] ??= message
  }

  text(name: string): string {
    const value = this.data.get(name)
    return typeof value === 'string' ? value.trim() : ''
  }

  requiredText(name: string): string {
    const value = this.text(name)
    if (!value) this.fail(name, 'Bitte ausfüllen.')
    return value
  }

  checked(name: string): boolean {
    return this.data.has(name)
  }

  optionalNumber(name: string, rules: NumberRules = {}): number | null {
    const text = this.text(name)
    if (!text) return null
    const value = parseNumber(text, rules.thousands)
    if (value === null) this.fail(name, 'Bitte eine Zahl eingeben.')
    else if (rules.integer && !Number.isInteger(value)) this.fail(name, 'Bitte eine ganze Zahl eingeben.')
    else if (rules.positive && value <= 0) this.fail(name, 'Der Wert muss größer als 0 sein.')
    else if (rules.min !== undefined && value < rules.min) this.fail(name, `Mindestens ${rules.min}.`)
    else if (rules.max !== undefined && value > rules.max) this.fail(name, `Höchstens ${rules.max}.`)
    return value
  }

  /** Liefert bei Fehlern 0. Vor dem Speichern deshalb immer `valid` prüfen. */
  number(name: string, rules: NumberRules = {}): number {
    if (!this.text(name)) this.fail(name, 'Bitte ausfüllen.')
    return this.optionalNumber(name, rules) ?? 0
  }

  /** Datum mit Uhrzeit, höchstens `now`. */
  pastDateTime(name: string, now: string): string {
    const value = this.text(name).slice(0, 16)
    if (!value) this.fail(name, 'Bitte Datum und Uhrzeit angeben.')
    else if (value > now) this.fail(name, 'Der Zeitpunkt liegt in der Zukunft.')
    return value
  }
}
