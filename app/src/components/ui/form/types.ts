import type { ReactNode } from 'react'

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'currency'
  | 'percentage'
  | 'date'
  | 'daterange'
  | 'select'
  | 'searchselect'
  | 'combobox'
  | 'multiselect'
  | 'file'
  | 'vin'
  | 'vat'
  | 'number'
  | 'signature'

export interface FieldOption {
  value: string
  /** English source string — translated at render. A record's own name (a
   *  customer) passes through `t()` unchanged, since it has no entry. */
  label: string
  /** A second line that tells two same-named records apart — a phone number.
   *  Shown by `searchselect` and `combobox`, left to right. */
  hint?: string
  /** A glyph shown before the label — a vehicle brand's mark. Decorative: it
   *  must carry `aria-hidden`, since the label is the accessible text. Shown
   *  by `searchselect` (in the list and on the closed control) and `combobox`. */
  icon?: ReactNode
}

export interface FieldProps {
  name: string
  /** English source string — translated at render, so Arabic works. */
  label: string
  kind?: FieldKind
  placeholder?: string
  /** Shown under the field while there is no error, as the design's helper
   *  text is ("Optional. Required only for VAT-registered customers."). */
  hint?: string
  required?: boolean
  readOnly?: boolean
  disabled?: boolean
  /** Choices for `select` and `multiselect`; for `searchselect` and
   *  `combobox`, the choices to offer (the server's matches when `onSearch` is
   *  given). */
  options?: readonly FieldOption[]
  /** `searchselect` / `combobox`: the typed term goes to the caller, which asks
   *  the server and passes the matches back as `options`, instead of the
   *  options being filtered in the browser. For any list the server pages —
   *  the browser only ever holds one page of it (DEF-008). */
  onSearch?: (term: string) => void
  /** The server has not answered the latest term yet. */
  searching?: boolean
  /** `combobox`: an option was chosen (the field's value becomes its label). */
  onPick?: (option: FieldOption) => void
  rows?: number
  /** `file` only — the accept filter, e.g. `.pdf,image/*`. */
  accept?: string
  /** `file` only — allow more than one. */
  multiple?: boolean
  /** `number` only — the unit shown inside the field's trailing edge, e.g.
   *  `km`. A Latin unit symbol, kept as the SI/trade spelling in Arabic too. */
  unit?: string
  /** `number` only — the smallest value the control accepts. Default 0. */
  min?: number
  /** Shows «(اختياري · optional)» after the label. Opt-in rather than
   *  inferred from `required`, so a form chooses where the marker helps. */
  optional?: boolean
  /** The value was filled in for the user — a VIN decode, a returning
   *  customer — and is drawn on blue tint so it reads as "check this". */
  autoFilled?: boolean
  /** English source string: a confirmation line in blue-ink with a tick,
   *  shown while the field has no error ("Verified — Toyota Camry 2022"). */
  success?: string
  /** 44 px by default; `lg` is 48 px for mobile and the workshop floor. */
  size?: 'md' | 'lg'
  className?: string
}
