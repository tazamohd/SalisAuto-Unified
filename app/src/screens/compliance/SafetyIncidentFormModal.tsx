import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { SafetyIncidentRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { useRefreshReports } from './shared'
import { refusalText } from '@/lib/refusal-text'

export const SEVERITY_OPTIONS = [
  { value: 'near_miss', label: 'Near Miss' },
  { value: 'minor', label: 'Minor' },
  { value: 'serious', label: 'Serious' },
  { value: 'critical', label: 'Critical' },
] as const

const INJURY_OPTIONS = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
] as const

/** Local wall-clock parts of an ISO instant, for putting it back in the form. */
function localParts(iso: string | undefined): { date: string; time: string } {
  if (!iso) return { date: '', time: '' }
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  }
}

/** When it happened is recorded — a report is often filed after the fact — as
 *  a local date and time, sent as an instant. The branch is the reporter's own
 *  and who reported it is the signed-in user; neither is a field. The status is
 *  not a field either: an incident is reported, and every later state is a
 *  lifecycle move the server checks. */
const incidentForm = z
  .object({
    date: z.string(),
    time: z.string(),
    location: z.string(),
    severity: z.string(),
    injury: z.string(),
    description: z.string(),
    immediateAction: z.string(),
    rootCause: z.string(),
    correctiveActions: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date.trim())) {
      ctx.addIssue({ code: 'custom', path: ['date'], message: 'Enter the date it happened' })
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time.trim())) {
      ctx.addIssue({ code: 'custom', path: ['time'], message: 'Enter the time as HH:MM, e.g. 14:30' })
    }
    if (!v.description.trim()) {
      ctx.addIssue({ code: 'custom', path: ['description'], message: 'Describe what happened' })
    }
  })
  .transform((v) => ({
    occurredAt: new Date(`${v.date.trim()}T${v.time.trim()}:00`).toISOString(),
    location: v.location.trim(),
    severity: v.severity || 'minor',
    injury: v.injury === 'yes',
    description: v.description.trim(),
    immediateAction: v.immediateAction.trim(),
    rootCause: v.rootCause.trim(),
    correctiveActions: v.correctiveActions.trim(),
  }))

type FormValues = z.input<typeof incidentForm>
type Parsed = z.output<typeof incidentForm>

function toBody(values: Parsed, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    occurredAt: values.occurredAt,
    severity: values.severity,
    injury: values.injury,
    description: values.description,
  }
  for (const key of ['location', 'immediateAction'] as const) {
    if (values[key] || editing) body[key] = values[key]
  }
  if (editing) {
    body.rootCause = values.rootCause
    body.correctiveActions = values.correctiveActions
  }
  return body
}

export function SafetyIncidentFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: SafetyIncidentRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('safetyIncidents')
  const update = useUpdate('safetyIncidents')
  const editing = Boolean(existingRecord)
  const when = localParts(existingRecord?.occurredAt)

  const form = useZodForm({
    schema: incidentForm,
    initial: {
      date: when.date,
      time: when.time,
      location: existingRecord?.location ?? '',
      severity: existingRecord?.severity ?? 'minor',
      injury: existingRecord?.injury ? 'yes' : 'no',
      description: existingRecord?.description ?? '',
      immediateAction: existingRecord?.immediateAction ?? '',
      rootCause: existingRecord?.rootCause ?? '',
      correctiveActions: existingRecord?.correctiveActions ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      const body = toBody(values, editing)
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<SafetyIncidentRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<SafetyIncidentRow>({ ...body, status: 'reported' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Incident updated' : 'Incident reported'), description: values.description.slice(0, 80) })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'AlertTriangle'}
      title={t(editing ? 'Edit Incident' : 'Report Incident')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Report Incident')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="date" label="Date" kind="date" required />
        <Field name="time" label="Time" required placeholder="14:30" hint={t('24-hour clock, local time.')} />
        <Field name="location" label="Location" placeholder={t('Bay 3')} />
        <Field name="severity" label="Severity" kind="select" options={SEVERITY_OPTIONS} />
        <Field name="injury" label="Anyone Injured" kind="select" options={INJURY_OPTIONS} />
        <Field name="description" label="What Happened" kind="textarea" required />
        <Field name="immediateAction" label="Immediate Action" kind="textarea" />
        {editing ? (
          <>
            <Field name="rootCause" label="Root Cause" kind="textarea" />
            <Field name="correctiveActions" label="Corrective Actions" kind="textarea" hint={t('Required before the incident moves to actions.')} />
          </>
        ) : null}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Report Incident')}
        </button>
      </Form>
    </Modal>
  )
}
