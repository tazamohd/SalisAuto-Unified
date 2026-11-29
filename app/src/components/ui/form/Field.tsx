import { useEffect, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Chip, ChipGroup } from '../Chip'
import { Icon } from '../Icon'
import { FIELD_HEIGHTS, Input, fieldSurface } from '../Input'
import { formatSar, parseSar } from '../Money'
import { ScanButton } from '../CameraCapture'
import { localeFor } from '@/lib/formatDate'
import { checkVin, normalizeVin } from '@/lib/vin'
import { ComboboxField } from './ComboboxField'
import { FileField } from './FileField'
import { useFormContext } from './FormElement'
import { SearchSelectField } from './SearchSelectField'
import { SignatureField } from './SignatureField'
import type { FieldProps } from './types'
import { fieldErrorText } from './form-error-text'
import { fieldId } from './useZodForm'

/** The one message for a VIN whose mandatory check digit is wrong — shared by
 *  the as-you-type line and the schema refinement on forms that save a VIN. */
export const VIN_CHECK_DIGIT_MESSAGE =
  "The VIN's check digit does not match. One character is misread or mistyped."

// ── Fields ──────────────────────────────────────────────────────────────────

export function Field({
  name,
  label,
  kind = 'text',
  placeholder,
  hint,
  required,
  readOnly,
  disabled,
  options,
  rows = 3,
  accept,
  multiple,
  unit,
  min = 0,
  className,
  onSearch,
  searching,
  onPick,
  optional,
  autoFilled,
  success,
  size = 'md',
}: FieldProps) {
  const { t, language } = usePreferences()
  const form = useFormContext()
  /* Native date controls are formatted by the browser per the element's
   * `lang`; pinned to the session's formatting locale so an English session
   * never shows Arabic-Indic digits (live-audit L4) — the same rule `Input`
   * applies to its picker types. */
  const pickerLang = localeFor(language)

  // Registers this name as "really on screen" for the submit-refusal path
  // above — see `registerField`'s doc comment.
  useEffect(() => form.registerField(name, label), [form, name, label])

  const id = fieldId(form.id, name)
  const messageId = `${id}-message`
  const error = form.errors[name]
  // A message the user has not yet earned is noise: errors wait for a blur, or
  // for the submit that refused the form.
  const showError = Boolean(error) && (form.touched[name] || form.submitted)
  const describedBy = showError || success || hint ? messageId : undefined

  const raw = form.values[name]
  const onBlur = () => form.markTouched(name)

  /** What every control needs; the typed extras are added per element, because
   *  `<select>` has no placeholder and a file input has no readonly. */
  const common = {
    id,
    name,
    disabled,
    onBlur,
    'aria-invalid': showError || undefined,
    'aria-describedby': describedBy,
  } as const
  const textish = {
    ...common,
    required,
    readOnly,
    placeholder: placeholder ? t(placeholder) : undefined,
  } as const

  let control: ReactNode
  switch (kind) {
    case 'textarea':
      control = (
        <textarea
          {...textish}
          rows={rows}
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          className={cn(
            fieldSurface({ invalid: showError, autoFilled }),
            'min-h-11 w-full resize-y px-3.5 py-2.5 font-ui text-sm'
          )}
        />
      )
      break

    case 'select':
      control = (
        <select
          {...common}
          required={required}
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          className={cn(fieldSurface({ invalid: showError, autoFilled }), 'w-full px-3', FIELD_HEIGHTS[size])}
        >
          <option value="">{t(placeholder ?? 'Select')}</option>
          {(options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </select>
      )
      break

    case 'multiselect': {
      const selected = Array.isArray(raw) ? (raw as string[]) : []
      control = (
        <ChipGroup label={t(label)} multi>
          {(options ?? []).map((option) => (
            <Chip
              key={option.value}
              multi
              label={t(option.label)}
              selected={selected.includes(option.value)}
              onToggle={() => {
                form.markTouched(name)
                form.setValue(
                  name,
                  selected.includes(option.value)
                    ? selected.filter((value) => value !== option.value)
                    : [...selected, option.value]
                )
              }}
            />
          ))}
        </ChipGroup>
      )
      break
    }

    case 'file':
      control = (
        <FileField
          id={id}
          name={name}
          disabled={disabled}
          describedBy={describedBy}
          accept={accept}
          multiple={multiple}
          files={Array.isArray(raw) ? (raw as File[]) : []}
          invalid={showError}
          onBlur={onBlur}
          onFiles={(files) => {
            form.markTouched(name)
            form.setValue(name, files)
          }}
        />
      )
      break

    case 'currency':
      control = (
        <Input
          {...textish}
          inputMode="decimal"
          dir="ltr"
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          invalid={showError}
          autoFilled={autoFilled}
          size={size}
          className="font-mono"
          // The prefix sits inside the field, and `Input` positions it with a
          // logical inset so Arabic puts it on the correct edge.
          icon={<span className="font-mono text-[11px] font-semibold">SAR</span>}
        />
      )
      break

    case 'number':
      // A whole-number reading — an odometer, a quantity. Digits are pinned
      // LTR and monospaced like the other Latin runs, and the value stays a
      // string here: the schema turns it into a number, so an empty field is
      // "nothing entered" rather than zero.
      control = (
        <Input
          {...textish}
          type="number"
          min={min}
          step={1}
          inputMode="numeric"
          dir="ltr"
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          invalid={showError}
          autoFilled={autoFilled}
          size={size}
          className="font-mono"
          trailing={
            unit ? (
              <span dir="ltr" className="font-mono text-[11px] font-semibold text-muted">
                {t(unit)}
              </span>
            ) : undefined
          }
        />
      )
      break

    case 'percentage':
      control = (
        <Input
          {...textish}
          type="number"
          min={0}
          max={100}
          step="any"
          inputMode="decimal"
          dir="ltr"
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          invalid={showError}
          autoFilled={autoFilled}
          size={size}
          className="font-mono"
          trailing={<span className="font-mono text-[11px] font-semibold text-muted">%</span>}
        />
      )
      break

    case 'daterange': {
      const parts = typeof raw === 'string' ? raw.split('|') : ['', '']
      const fromVal = parts[0] ?? ''
      const toVal = parts[1] ?? ''
      const dateClass = cn(
        fieldSurface({ invalid: showError, autoFilled }),
        'w-full px-3.5 font-mono',
        FIELD_HEIGHTS[size]
      )
      control = (
        <div className="flex items-center gap-2">
          <input
            {...common}
            type="date"
            dir="ltr"
            lang={pickerLang}
            required={required}
            readOnly={readOnly}
            value={fromVal}
            onChange={(event) => form.setValue(name, `${event.target.value}|${toVal}`)}
            aria-label={t('From date')}
            className={dateClass}
          />
          <span className="flex-shrink-0 text-xs text-muted">{t('to')}</span>
          <input
            id={`${id}-to`}
            name={`${name}-to`}
            type="date"
            dir="ltr"
            lang={pickerLang}
            disabled={disabled}
            readOnly={readOnly}
            value={toVal}
            onChange={(event) => form.setValue(name, `${fromVal}|${event.target.value}`)}
            onBlur={onBlur}
            aria-label={t('To date')}
            className={dateClass}
          />
        </div>
      )
      break
    }

    case 'searchselect':
      control = (
        <SearchSelectField
          id={id}
          name={name}
          disabled={disabled}
          placeholder={placeholder ? t(placeholder) : undefined}
          options={options ?? []}
          value={typeof raw === 'string' ? raw : ''}
          invalid={showError}
          onBlur={onBlur}
          onChange={(value) => {
            form.markTouched(name)
            form.setValue(name, value)
          }}
          describedBy={describedBy}
          onSearch={onSearch}
          searching={searching}
        />
      )
      break

    case 'combobox':
      control = (
        <ComboboxField
          id={id}
          name={name}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          placeholder={placeholder ? t(placeholder) : undefined}
          options={options ?? []}
          value={typeof raw === 'string' ? raw : ''}
          invalid={showError}
          onBlur={onBlur}
          onChange={(value) => form.setValue(name, value)}
          onPick={(option) => {
            form.markTouched(name)
            form.setValue(name, option.label)
            onPick?.(option)
          }}
          describedBy={describedBy}
          onSearch={onSearch}
          searching={searching}
        />
      )
      break

    case 'vin':
      control = (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Input
              {...textish}
              dir="ltr"
              maxLength={17}
              pattern="[A-HJ-NPR-Z0-9]{17}"
              value={typeof raw === 'string' ? raw : ''}
              onChange={(event) => form.setValue(name, event.target.value.toUpperCase())}
              invalid={showError}
              autoFilled={autoFilled}
              size={size}
              className="font-mono uppercase"
            />
          </div>
          {/* Native only; renders nothing in a browser, where typing is the
              fallback and goes through the same check below. */}
          <ScanButton
            kind="vin"
            disabled={disabled || readOnly}
            onCode={(code) => {
              form.markTouched(name)
              form.setValue(name, normalizeVin(code))
            }}
          />
        </div>
      )
      break

    case 'vat':
      control = (
        <Input
          {...textish}
          dir="ltr"
          maxLength={15}
          inputMode="numeric"
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value.replace(/\D/g, ''))}
          invalid={showError}
          autoFilled={autoFilled}
          size={size}
          className="font-mono"
        />
      )
      break

    case 'signature':
      control = (
        <SignatureField
          id={id}
          name={name}
          disabled={disabled}
          value={typeof raw === 'string' ? raw : ''}
          invalid={showError}
          onBlur={onBlur}
          onChange={(dataUrl) => {
            form.markTouched(name)
            form.setValue(name, dataUrl)
          }}
          describedBy={describedBy}
        />
      )
      break

    default: {
      const type =
        kind === 'email' ? 'email' : kind === 'phone' ? 'tel' : kind === 'date' ? 'date' : 'text'
      // Latin runs — phone numbers and ISO dates — are pinned LTR and
      // monospaced, or the bidi algorithm reorders their digits in Arabic.
      const latin = kind === 'phone' || kind === 'date'
      control = (
        <Input
          {...textish}
          type={type}
          dir={latin ? 'ltr' : undefined}
          value={typeof raw === 'string' ? raw : ''}
          onChange={(event) => form.setValue(name, event.target.value)}
          invalid={showError}
          autoFilled={autoFilled}
          size={size}
          className={latin ? 'font-mono' : undefined}
        />
      )
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="font-action text-sm font-semibold text-heading">
        {t(label)}
        {required ? (
          <span aria-hidden className="text-salis-orange">
            {' *'}
          </span>
        ) : optional ? (
          <span className="font-normal text-muted">
            {' '}
            {t('(optional)')}
          </span>
        ) : null}
      </label>
      {control}
      {kind === 'currency' ? <CurrencyPreview value={raw} /> : null}
      {kind === 'vin' && !showError ? <VinCheckLine value={raw} /> : null}
      {showError ? (
        <FieldMessage id={messageId} tone="error">
          {/* Through the shared mapper, not bare `t`: zod's generated defaults
              and the server's 23505 sentence carry inlined numbers and column
              names no catalog key can cover (audit M1). */}
          {fieldErrorText(error ?? '', t)}
        </FieldMessage>
      ) : success ? (
        <FieldMessage id={messageId} tone="success">
          {t(success)}
        </FieldMessage>
      ) : hint ? (
        <FieldMessage id={messageId} tone="hint">
          {t(hint)}
        </FieldMessage>
      ) : null}
    </div>
  )
}

/** The line under a control, wired to it through `aria-describedby`:
 *  an error in orange-ink with a 14 px alert glyph, a confirmation in blue-ink
 *  with a tick, or muted 13 px helper text. Colour is never the only signal —
 *  each tone has its glyph and its own words. */
export function FieldMessage({
  id,
  tone,
  role,
  children,
}: {
  id?: string
  tone: 'error' | 'success' | 'hint'
  role?: 'status'
  children: ReactNode
}) {
  return (
    <span
      id={id}
      role={role}
      className={cn(
        'flex items-start gap-1.5 text-[13px]',
        tone === 'error' ? 'font-medium text-orange-ink' : tone === 'success' ? 'font-medium text-blue-ink' : 'text-muted'
      )}
    >
      {tone === 'hint' ? null : (
        <Icon name={tone === 'error' ? 'AlertCircle' : 'Check'} size={14} strokeWidth={2.5} className="mt-0.5 flex-shrink-0" />
      )}
      {children}
    </span>
  )
}

/** The VIN's check digit, said as soon as there are 17 characters to check.
 *  A mismatch where the digit is mandatory is also a schema error on the forms
 *  that save a VIN (see `VehicleForm.tsx`), which replaces this line once the
 *  field is touched; this is the early, as-you-type version of it. */
function VinCheckLine({ value }: { value: unknown }) {
  const { t } = usePreferences()
  if (typeof value !== 'string') return null
  const check = checkVin(value)
  if (check.status === 'verified') {
    return (
      <FieldMessage tone="success" role="status">
        {t('Check digit verified')}
      </FieldMessage>
    )
  }
  if (check.status === 'unverified') {
    return (
      <FieldMessage tone="hint" role="status">
        {t('This VIN carries no check digit. Compare it with the vehicle before saving.')}
      </FieldMessage>
    )
  }
  if (check.status === 'mismatch') {
    return (
      <FieldMessage tone="error" role="status">
        {t(VIN_CHECK_DIGIT_MESSAGE)}
      </FieldMessage>
    )
  }
  return null
}

/** Echoes what the typed amount will be stored as. Formatting is the one place
 *  a currency field can silently disagree with the ledger, so it is shown. */
function CurrencyPreview({ value }: { value: unknown }) {
  if (typeof value !== 'string' || !value.trim()) return null
  const amount = parseSar(value)
  if (!amount) return null
  return (
    <span dir="ltr" className="font-mono text-xs text-muted">
      {formatSar(amount)}
    </span>
  )
}
