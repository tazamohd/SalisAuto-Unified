import { useEffect, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Chip, ChipGroup } from '../Chip'
import { Icon } from '../Icon'
import { Input } from '../Input'
import { formatSar, parseSar } from '../Money'
import { ScanButton } from '../CameraCapture'
import { checkVin, normalizeVin } from '@/lib/vin'
import { ComboboxField } from './ComboboxField'
import { FileField } from './FileField'
import { useFormContext } from './FormElement'
import { SearchSelectField } from './SearchSelectField'
import { SignatureField } from './SignatureField'
import type { FieldProps } from './types'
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
}: FieldProps) {
  const { t } = usePreferences()
  const form = useFormContext()

  // Registers this name as "really on screen" for the submit-refusal path
  // above — see `registerField`'s doc comment.
  useEffect(() => form.registerField(name, label), [form, name, label])

  const id = fieldId(form.id, name)
  const messageId = `${id}-message`
  const error = form.errors[name]
  // A message the user has not yet earned is noise: errors wait for a blur, or
  // for the submit that refused the form.
  const showError = Boolean(error) && (form.touched[name] || form.submitted)
  const describedBy = showError || hint ? messageId : undefined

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
            'w-full resize-y rounded border bg-inset px-3.5 py-2.5 font-ui text-sm text-heading outline-none',
            'transition-all duration-200 ease-salis',
            'focus:border-salis-blue focus:bg-card focus:shadow-[0_0_0_3px_rgba(10,94,215,.15)]',
            'disabled:cursor-not-allowed disabled:opacity-60',
            showError ? 'border-salis-orange' : 'border-border'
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
          className={cn(
            'h-12 w-full rounded border bg-inset px-3 font-action text-sm text-heading outline-none',
            'transition-all duration-200 ease-salis',
            'focus:border-salis-blue focus:bg-card focus:shadow-[0_0_0_3px_rgba(10,94,215,.15)]',
            'disabled:cursor-not-allowed disabled:opacity-60',
            showError ? 'border-salis-orange' : 'border-border'
          )}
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
          className="font-mono"
          trailing={
            unit ? (
              <span dir="ltr" className="font-mono text-[11px] font-semibold text-muted">
                {unit}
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
        'h-12 w-full rounded border bg-inset px-3.5 font-mono text-sm text-heading outline-none',
        'transition-all duration-200 ease-salis',
        'focus:border-salis-blue focus:bg-card focus:shadow-[0_0_0_3px_rgba(10,94,215,.15)]',
        'disabled:cursor-not-allowed disabled:opacity-60',
        showError ? 'border-salis-orange' : 'border-border'
      )
      control = (
        <div className="flex items-center gap-2">
          <input
            {...common}
            type="date"
            dir="ltr"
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
          className={latin ? 'font-mono' : undefined}
        />
      )
    }
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="font-action text-xs font-medium text-heading">
        {t(label)}
        {required ? (
          <span aria-hidden className="text-salis-orange">
            {' *'}
          </span>
        ) : null}
      </label>
      {control}
      {kind === 'currency' ? <CurrencyPreview value={raw} /> : null}
      {kind === 'vin' && !showError ? <VinCheckLine value={raw} /> : null}
      {showError ? (
        <span
          id={messageId}
          className="flex items-center gap-1.5 text-[13px] font-medium text-salis-orange-ink"
        >
          {/* 13px on --salis-orange-ink, not 11px on --salis-orange. The
              artboard sets this line at 13px, and the bright orange is a fill
              value: as text it is below AA on a card, which is the whole
              reason the ink shade exists (tokens/colors.css). */}
          <Icon name="AlertCircle" size={14} className="flex-shrink-0" />
          {t(error ?? '')}
        </span>
      ) : hint ? (
        <span id={messageId} className="flex items-center gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="flex-shrink-0" />
          {t(hint)}
        </span>
      ) : null}
    </div>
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
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-salis-blue" role="status">
        <Icon name="CheckCircle2" size={12} className="flex-shrink-0" />
        {t('Check digit verified')}
      </span>
    )
  }
  if (check.status === 'unverified') {
    return (
      <span className="flex items-center gap-1.5 text-[11px] text-muted" role="status">
        <Icon name="Info" size={12} className="flex-shrink-0" />
        {t('This VIN carries no check digit. Compare it with the vehicle before saving.')}
      </span>
    )
  }
  if (check.status === 'mismatch') {
    return (
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-salis-orange" role="status">
        <Icon name="AlertCircle" size={12} className="flex-shrink-0" />
        {t(VIN_CHECK_DIGIT_MESSAGE)}
      </span>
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
    <span dir="ltr" className="font-mono text-[11px] text-muted">
      {formatSar(amount)}
    </span>
  )
}
