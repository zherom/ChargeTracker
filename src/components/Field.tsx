import { useId, type InputHTMLAttributes } from 'react'
import type { FormErrors } from '../formReader.ts'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  name: string
  label: string
  errors: FormErrors
  unit?: string
  hint?: string
  suggestions?: string[]
}

/** Beschriftetes Eingabefeld mit Einheit, Hinweis und Fehlermeldung. */
export function Field({ name, label, errors, unit, hint, suggestions, ...input }: Props) {
  const id = useId()
  const error = errors[name]
  const description = error ?? hint
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-row">
        <input
          {...input}
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={description ? `${id}-description` : undefined}
          list={suggestions ? `${id}-list` : undefined}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {suggestions && (
        <datalist id={`${id}-list`}>
          {suggestions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </datalist>
      )}
      {description && (
        <p id={`${id}-description`} className={error ? 'error' : 'hint'}>
          {description}
        </p>
      )}
    </div>
  )
}

/**
 * Zahlenfeld. Bewusst kein type="number": Je nach Sprache des Browsers
 * würde dort das Dezimalkomma verschluckt.
 */
export function NumberField(props: Props) {
  return <Field {...props} type="text" inputMode="decimal" autoComplete="off" />
}
