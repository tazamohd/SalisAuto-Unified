import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { NonconformityRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { useRefreshReports } from './shared'
import { refusalText } from '@/lib/refusal-text'

const SEVERITY_OPTIONS = [
  { value: 'minor', label: 'Minor' },
  { value: 'major', label: 'Major' },
  { value: 'critical', label: 'Critical' },
] as const

const SOURCE_OPTIONS = [
  { value: 'qc_inspection', label: 'QC Inspection' },
  { value: 'internal_audit', label: 'Internal Audit' },
  { value: 'customer_complaint', label: 'Customer Complaint' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'other', label: 'Other' },
] as const

/** No status here: a nonconformity is raised, and every later state is a CAPA
 *  move on the register, checked by the server against
 *  `NONCONFORMITY_TRANSITIONS`. The root cause and the corrective action are
 *  recorded here, because the server will not move a record into `action`
 *  without the action, nor into `verified` without the cause. */
const ncForm = z
  .object({
    title: z.string(),
    description: z.string(),
    severity: z.string(),
    source: z.string(),
    jobCardCode: z.string(),
    rootCause: z.string(),
    correctiveAction: z.string(),
    actionDueDate: z.string(),
  })
  .transform((v) => ({
    title: v.title.trim(),
    description: v.description.trim(),
    severity: v.severity || 'minor',
    source: v.source || 'other',
    jobCardCode: v.jobCardCode.trim().toUpperCase(),
    rootCause: v.rootCause.trim(),
    correctiveAction: v.correctiveAction.trim(),
    actionDueDate: v.actionDueDate.trim(),
  }))
  .pipe(
    z.object({
      title: z.string().min(1, 'Describe the nonconformity').max(200),
      description: z.string().max(4000),
      severity: z.enum(['minor', 'major', 'critical']),
      source: z.enum(['qc_inspection', 'internal_audit', 'customer_complaint', 'supplier', 'other']),
      jobCardCode: z.string().max(32),
      rootCause: z.string().max(4000),
      correctiveAction: z.string().max(4000),
      actionDueDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Use YYYY-MM-DD'),
    }),
  )

type FormValues = z.input<typeof ncForm>
type Parsed = z.output<typeof ncForm>

function toBody(values: Parsed, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: values.title,
    severity: values.severity,
    source: values.source,
  }
  for (const key of ['description', 'rootCause', 'correctiveAction'] as const) {
    if (values[key] || editing) body[key] = values[key]
  }
  if (values.jobCardCode) body.jobCardCode = values.jobCardCode
  else if (editing) body.jobCardCode = null
  if (values.actionDueDate) body.actionDueDate = values.actionDueDate
  else if (editing) body.actionDueDate = null
  return body
}

export function NonconformityFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: NonconformityRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('qualityNonconformities')
  const update = useUpdate('qualityNonconformities')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: ncForm,
    initial: {
      title: existingRecord?.title ?? '',
      description: existingRecord?.description ?? '',
      severity: existingRecord?.severity ?? 'minor',
      source: existingRecord?.source ?? 'qc_inspection',
      jobCardCode: existingRecord?.jobCardCode ?? '',
      rootCause: existingRecord?.rootCause ?? '',
      correctiveAction: existingRecord?.correctiveAction ?? '',
      actionDueDate: existingRecord?.actionDueDate ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      const body = toBody(values, editing)
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<NonconformityRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<NonconformityRow>({ ...body, status: 'raised' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Nonconformity updated' : 'Nonconformity raised'), description: values.title })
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
      icon={editing ? 'Pencil' : 'Award'}
      title={t(editing ? 'Edit Nonconformity' : 'Report Non-Conformance')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Raise Nonconformity')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="title" label="Nonconformity" required placeholder={t('Incorrect torque on wheel nuts')} />
        <Field name="severity" label="Severity" kind="select" options={SEVERITY_OPTIONS} />
        <Field name="source" label="Found By" kind="select" options={SOURCE_OPTIONS} />
        <Field name="jobCardCode" label="Job Card" hint={t('The job card code it was found on, if any. It must be one of your job cards.')} />
        <Field name="description" label="Description" kind="textarea" />
        <Field name="rootCause" label="Root Cause" kind="textarea" hint={t('Required before the action can be verified.')} />
        <Field name="correctiveAction" label="Corrective Action" kind="textarea" hint={t('Required before the record moves to action.')} />
        <Field name="actionDueDate" label="Action Due Date" kind="date" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Raise Nonconformity')}
        </button>
      </Form>
    </Modal>
  )
}
