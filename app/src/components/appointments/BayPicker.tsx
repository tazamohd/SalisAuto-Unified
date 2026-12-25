/** The bay picker on the appointment form (audit task 6.1.4).
 *
 *  Lists this organization's active service bays (the `serviceBays`
 *  collection) and writes two form values when one is chosen:
 *
 *   - `bay` (the bay's English name) — the text the bay-overlap rule compares,
 *     so the booking and the server rule agree on which bay it is;
 *   - `bayId` — the `service_bays` row the booking links to (migration 0196).
 *
 *  Every option carries both names: the Arabic name and the English name, with
 *  the session's language first, so a bay reads the same to an Arabic-speaking
 *  adviser and to an English-speaking one without switching language. When the
 *  garage has no active bay yet the picker falls back to the plain free-text
 *  Bay field the form used before, so an empty list never blocks a booking. */
import { useEffect, useMemo } from 'react'
import { cn } from '@/lib/cn'
import { errorText as errorTextFor } from '@/lib/errorMessage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { FIELD_HEIGHTS, fieldSurface } from '@/components/ui/Input'
import { Field, FieldMessage } from '@/components/ui/form/Field'
import { useFormContext } from '@/components/ui/form/FormElement'
import { fieldId } from '@/components/ui/form/useZodForm'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import type { ServiceBayRow } from '@/data/repository'

/** The option standing for a stored bay name that is not one of the active
 *  bays (a legacy booking, or a bay since blocked). Keeps the stored text
 *  visible without pretending it is linked to a bay row. */
const STORED_BAY = '__stored_bay__'

const PICKER_HINT = 'Each bay is shown with its Arabic and English names.'
const FALLBACK_HINT = 'No bays set up yet — type the bay name.'

// Registry rows expose a display code as `id` and the database key as `_id`.
const bayIdentity = (bay: ServiceBayRow) => bay._id ?? bay.id

export function BayPicker({
  name = 'bay',
  bayIdField = 'bayId',
  label = 'Bay',
}: {
  /** Form value holding the bay name (the overlap rule's text). */
  name?: string
  /** Form value holding the linked service bay's id. */
  bayIdField?: string
  /** English source label, translated at render. */
  label?: string
}) {
  const { t, language } = usePreferences()
  const form = useFormContext()
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE })
  const rows = (bays.data ?? []) as readonly ServiceBayRow[]
  const activeBays = useMemo(() => rows.filter((bay) => bay.status === 'active'), [rows])

  const rawBay = form.values[name]
  const currentBay = typeof rawBay === 'string' ? rawBay : ''
  const rawBayId = form.values[bayIdField]
  const currentBayId = typeof rawBayId === 'string' ? rawBayId : ''
  /* The linked bay first: only a bay's code is unique, so two bays may share a
   * name and the name alone cannot say which was picked. A booking with no
   * link is still matched by its name. */
  const named = activeBays.filter((bay) => bay.name === currentBay)
  const selected = named.find((bay) => bayIdentity(bay) === currentBayId) ?? named[0] ?? null

  // Registers the field for the form's error summary, as `<Field>` does.
  useEffect(() => form.registerField(name, label), [form, name, label])

  // A link that no longer names the bay in the text is stale — typed over,
  // or pointing at a bay that disappeared. Drop it so the next save does not
  // write a link the text contradicts.
  useEffect(() => {
    if (!currentBayId) return
    const linked = rows.find((bay) => bayIdentity(bay) === currentBayId)
    if (!linked || linked.name !== currentBay) form.setValue(bayIdField, '')
  }, [rows, currentBayId, currentBay, form, bayIdField])

  const id = fieldId(form.id, name)
  const messageId = `${id}-message`

  // Loaded with no active bay, or not loaded at all: a list that could not be
  // read must not stop the booking either.
  if (!bays.isLoading && activeBays.length === 0) {
    return (
      <Field
        name={name}
        label={label}
        kind="combobox"
        required
        options={[]}
        placeholder="Pick a bay"
        hint={FALLBACK_HINT}
      />
    )
  }

  const options = activeBays.map((bay) => {
    const english = bay.name.trim()
    const arabic = (bay.nameAr ?? '').trim()
    const primary = language === 'ar' ? arabic || english : english
    const secondary = language === 'ar' ? english : arabic
    const bilingual = secondary && secondary !== primary ? `${primary} · ${secondary}` : primary
    return { id: bayIdentity(bay), text: `${bay.code} · ${bilingual}` }
  })

  const error = form.errors[name]
  const errorText = error ? errorTextFor(error, t, language) : ''
  const showError = Boolean(error) && (form.touched[name] || form.submitted)
  const value = selected ? bayIdentity(selected) : currentBay.trim() ? STORED_BAY : ''
  const onBlur = () => form.markTouched(name)

  const choose = (next: string) => {
    form.markTouched(name)
    if (next === STORED_BAY) return
    const bay = activeBays.find((row) => bayIdentity(row) === next)
    if (!bay) {
      form.setValue(name, '')
      form.setValue(bayIdField, '')
      return
    }
    form.setValue(name, bay.name)
    form.setValue(bayIdField, bayIdentity(bay))
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-action text-sm font-semibold text-heading">
        {t(label)}
        <span aria-hidden className="text-salis-orange">
          {' *'}
        </span>
      </label>
      <select
        id={id}
        name={name}
        required
        value={value}
        onBlur={onBlur}
        onChange={(event) => choose(event.target.value)}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? messageId : `${messageId}-hint`}
        className={cn(fieldSurface({ invalid: showError }), 'w-full px-3', FIELD_HEIGHTS.md)}
      >
        <option value="">{t('Pick a bay')}</option>
        {currentBay.trim() && !selected ? <option value={STORED_BAY}>{currentBay}</option> : null}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.text}
          </option>
        ))}
      </select>
      {showError ? (
        <FieldMessage id={messageId} tone="error">
          {errorText}
        </FieldMessage>
      ) : (
        <FieldMessage id={`${messageId}-hint`} tone="hint">
          {t(PICKER_HINT)}
        </FieldMessage>
      )}
    </div>
  )
}
