/** The shapes `Field` is described by — shared by the field controls. */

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
  | 'multiselect'
  | 'file'
  | 'vin'
  | 'vat'
  | 'signature'

export interface FieldOption {
  value: string
  /** English source string — translated at render. */
  label: string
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
  /** Choices for `select` and `multiselect`. */
  options?: readonly FieldOption[]
  rows?: number
  /** `file` only — the accept filter, e.g. `.pdf,image/*`. */
  accept?: string
  /** `file` only — allow more than one. */
  multiple?: boolean
  className?: string
}
