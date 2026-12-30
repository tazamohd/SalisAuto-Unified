/** "Add" for one kind of diagnostic record, on the Diagnostic Report.
 *
 *  A report about one job card is the only place a diagnostic record can be
 *  written, because every record must name that card. The button appears only
 *  when the URL names a card, the build has an API and the user holds
 *  `jobcards:e` — the grant a technician has on job cards, where the generic
 *  collection router's create would want `c` and refuse them. The screen that
 *  mounts this decides all three and mounts nothing otherwise.
 *
 *  The form validates with the contract's own body schema before it sends
 *  anything, so the screen and the route refuse the same input for the same
 *  reason, and Save stays off until the record is one the server will take. A
 *  refusal the server still gives — a card reassigned under the user, a
 *  session that lapsed — is shown as the server said it, and nothing is added
 *  to the list.
 *
 *  Money is typed in riyals and sent as integer halalas (`toHalalas`), the
 *  unit the money columns hold. Arabic is optional on every text field, as it
 *  is on the route: a finding can be recorded before anyone translates it,
 *  and the report falls back to the English.
 */
import { useId, useState, type ReactNode } from 'react'
import {
  diagnosticCopyCreateBody,
  diagnosticFindingCreateBody,
  diagnosticLabourCreateBody,
  diagnosticPartCreateBody,
  diagnosticStageCreateBody,
} from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError } from '@/data/repository'
import { toHalalas } from '@/screens/finance/money'
import { recordDiagnostic, type DiagnosticCreateBody, type DiagnosticKind } from './api'

type Values = Record<string, string>

interface TextField {
  kind: 'text' | 'textarea'
  name: string
  label: string
  required?: boolean
  max: number
}

interface NumberField {
  kind: 'number'
  name: string
  label: string
  required?: boolean
  /** Typed in riyals, sent as halalas. */
  sar?: boolean
  /** What the field holds before anyone types: a quantity is one, a price is
   *  nothing, and nothing pretends to be a number. */
  fallback?: string
}

interface ChoiceField {
  kind: 'choice'
  name: string
  label: string
  options: readonly { value: string; label: string }[]
  fallback?: string
  /** The empty choice is offered as "not recorded". */
  optional?: boolean
  required?: boolean
}

type FormField = TextField | NumberField | ChoiceField

interface KindForm {
  /** The button that opens the form. */
  add: string
  /** The toast once the server has the record. */
  added: string
  fields: readonly FormField[]
  schema: { safeParse(input: unknown): { success: boolean } }
}

const DESKS = [
  { value: 'technician', label: 'Technician' },
  { value: 'frontdesk', label: 'Front desk' },
  { value: 'advisor', label: 'Service advisor' },
  { value: 'parts', label: 'Parts' },
  { value: 'supervisor', label: 'Supervisor' },
] as const

const FORMS: Record<DiagnosticKind, KindForm> = {
  stages: {
    add: 'Add stage',
    added: 'Stage added.',
    schema: diagnosticStageCreateBody,
    fields: [
      { kind: 'choice', name: 'role', label: 'Desk', options: DESKS, fallback: 'technician' },
      { kind: 'text', name: 'label', label: 'Stage', required: true, max: 160 },
      { kind: 'text', name: 'labelAr', label: 'Stage (Arabic)', max: 160 },
      { kind: 'text', name: 'ownerName', label: 'Owner', max: 200 },
      { kind: 'text', name: 'action', label: 'Action', max: 160 },
    ],
  },
  findings: {
    add: 'Add finding',
    added: 'Finding added.',
    schema: diagnosticFindingCreateBody,
    fields: [
      { kind: 'textarea', name: 'finding', label: 'Finding', required: true, max: 300 },
      { kind: 'text', name: 'findingAr', label: 'Finding (Arabic)', max: 300 },
      { kind: 'text', name: 'dtc', label: 'Fault code', max: 16 },
      { kind: 'text', name: 'system', label: 'System', max: 64 },
      {
        kind: 'choice',
        name: 'severity',
        label: 'Severity',
        options: [
          { value: 'critical', label: 'Critical' },
          { value: 'due', label: 'Due now' },
          { value: 'advisory', label: 'Advisory' },
        ],
        fallback: 'advisory',
      },
      {
        kind: 'choice',
        name: 'evidence',
        label: 'Evidence',
        optional: true,
        options: [
          { value: 'photo', label: 'Photo' },
          { value: 'freeze', label: 'Freeze frame' },
          { value: 'reading', label: 'Reading' },
        ],
      },
    ],
  },
  parts: {
    add: 'Add part',
    added: 'Part added.',
    schema: diagnosticPartCreateBody,
    fields: [
      { kind: 'text', name: 'partSku', label: 'Part number', required: true, max: 64 },
      { kind: 'text', name: 'description', label: 'Part', required: true, max: 300 },
      { kind: 'text', name: 'descriptionAr', label: 'Part (Arabic)', max: 300 },
      { kind: 'number', name: 'qty', label: 'Qty', required: true, fallback: '1' },
      { kind: 'number', name: 'price', label: 'Unit price (SAR)', sar: true, fallback: '' },
      {
        kind: 'choice',
        name: 'stock',
        label: 'Stock',
        options: [
          { value: 'in', label: 'In stock' },
          { value: 'order', label: 'On order' },
        ],
        fallback: 'in',
      },
      { kind: 'text', name: 'eta', label: 'Lead time', max: 32 },
    ],
  },
  labour: {
    add: 'Add labour',
    added: 'Labour line added.',
    schema: diagnosticLabourCreateBody,
    fields: [
      { kind: 'text', name: 'task', label: 'Task', required: true, max: 300 },
      { kind: 'text', name: 'taskAr', label: 'Task (Arabic)', max: 300 },
      { kind: 'number', name: 'hours', label: 'Hours', required: true },
      { kind: 'number', name: 'rate', label: 'Rate (SAR per hour)', sar: true, fallback: '' },
    ],
  },
  copies: {
    add: 'Add copy',
    added: 'Copy added.',
    schema: diagnosticCopyCreateBody,
    fields: [
      { kind: 'text', name: 'recipient', label: 'Sent to', required: true, max: 120 },
      { kind: 'text', name: 'recipientAr', label: 'Sent to (Arabic)', max: 120 },
      {
        kind: 'choice',
        name: 'state',
        label: 'Status',
        options: [
          { value: 'saved', label: 'Saved' },
          { value: 'sent', label: 'Sent' },
        ],
        fallback: 'saved',
      },
    ],
  },
}

const initialValues = (fields: readonly FormField[]): Values =>
  Object.fromEntries(fields.map((field) => [field.name, 'fallback' in field ? (field.fallback ?? '') : '']))

/** The body the route takes: text trimmed and blanks left out, numbers as
 *  numbers, riyals as halalas. A field nobody filled in is not sent at all,
 *  so the route's own defaults apply rather than a zero typed by the screen. */
function bodyOf(fields: readonly FormField[], values: Values): Record<string, unknown> {
  const body: Record<string, unknown> = {}
  for (const field of fields) {
    const raw = (values[field.name] ?? '').trim()
    if (raw === '') continue
    if (field.kind === 'number') {
      const number = Number(raw)
      if (!Number.isFinite(number)) continue
      body[field.name] = field.sar ? toHalalas(number) : number
    } else {
      body[field.name] = raw
    }
  }
  /* The two money fields are named for what the person types; the route
   * names them for what is stored. */
  if ('price' in body) body.priceHalalas = body.price
  if ('rate' in body) body.rateHalalas = body.rate
  delete body.price
  delete body.rate
  return body
}

function Field({ id, label, required, children }: { id: string; label: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {/* The mark sits beside the label, not inside it, so the control is named
       *  by the field alone ("Finding", not "Finding *") for a screen reader. */}
      <div className="flex items-baseline gap-1">
        <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {label}
        </label>
        {required ? <span aria-hidden="true">*</span> : null}
      </div>
      {children}
    </div>
  )
}

export function DiagnosticRecordForm({
  kind,
  jobRef,
  onSaved,
}: {
  kind: DiagnosticKind
  /** The job card the record is about — the one the URL names. */
  jobRef: string
  /** The report refetches its rows for this kind once a record is saved. */
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const id = useId()
  const form = FORMS[kind]
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<Values>(() => initialValues(form.fields))
  const [busy, setBusy] = useState(false)
  const body = bodyOf(form.fields, values)
  const valid = form.schema.safeParse(body).success

  const set = (name: string) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [name]: event.target.value }))

  async function save() {
    setBusy(true)
    try {
      /* The body has just passed the contract's schema for this kind, which is
       * what the cast states: it is that kind's body, validated here. */
      await recordDiagnostic(jobRef, kind, body as DiagnosticCreateBody)
      toast.show({ title: t(form.added) })
      setValues(initialValues(form.fields))
      setOpen(false)
      onSaved()
    } catch (cause) {
      toast.show({
        title: t('Could not add the record.'),
        description: cause instanceof RepositoryError && cause.message ? cause.message : t('Nothing was saved. Try again.'),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  function control(field: FormField): ReactNode {
    const props = { id: `${id}-${field.name}`, disabled: busy, value: values[field.name] ?? '', onChange: set(field.name) }
    switch (field.kind) {
      case 'text':
        return <Input {...props} maxLength={field.max} required={field.required} />
      case 'textarea':
        return <Textarea {...props} rows={2} maxLength={field.max} required={field.required} />
      case 'number':
        return (
          <Input
            {...props}
            type="number"
            inputMode={field.sar || field.name === 'hours' ? 'decimal' : 'numeric'}
            min={0}
            step={field.sar ? '0.01' : '0.25'}
            required={field.required}
          />
        )
      case 'choice':
        return (
          <Select {...props}>
            {field.optional ? <option value="">{t('Not recorded')}</option> : null}
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </Select>
        )
    }
  }

  /* Two pieces, as direct children of the section's header row: the button
   * sits at its right edge, and the open form takes the whole next line
   * (`basis-full`), so a long form never squeezes the title beside it. */
  return (
    <>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <Icon name={open ? 'X' : 'Plus'} size={14} aria-hidden />
        {t(open ? 'Close' : form.add)}
      </Button>
      {open ? (
        <div className="flex w-full basis-full flex-col gap-3 rounded-xl border border-border bg-inset p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {form.fields.map((field) => (
              <Field key={field.name} id={`${id}-${field.name}`} label={t(field.label)} required={field.required}>
                {control(field)}
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!valid || busy} onClick={() => void save()}>
              {t('Save')}
            </Button>
            {!valid ? <p className="m-0 text-[11.5px] text-muted">{t('Fill in what is marked to save.')}</p> : null}
          </div>
        </div>
      ) : null}
    </>
  )
}
