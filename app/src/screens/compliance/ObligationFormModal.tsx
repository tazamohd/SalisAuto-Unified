import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { ComplianceObligationRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { useRefreshReports } from './shared'
import { refusalText } from '@/lib/refusal-text'

const CATEGORY_OPTIONS = [
  { value: 'licence', label: 'Licence' },
  { value: 'permit', label: 'Permit' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'filing', label: 'Filing' },
  { value: 'certification', label: 'Certification' },
  { value: 'other', label: 'Other' },
] as const

/** The obligation form. It never carries a status: a new obligation is open,
 *  and every later state is a lifecycle move on the register, checked by the
 *  server against `COMPLIANCE_OBLIGATION_TRANSITIONS`. */
const obligationForm = z
  .object({
    title: z.string(),
    regulator: z.string(),
    reference: z.string(),
    category: z.string(),
    ownerName: z.string(),
    dueDate: z.string(),
    evidenceNote: z.string(),
    notes: z.string(),
  })
  .transform((v) => ({
    title: v.title.trim(),
    regulator: v.regulator.trim(),
    reference: v.reference.trim(),
    category: v.category || 'other',
    ownerName: v.ownerName.trim(),
    dueDate: v.dueDate.trim(),
    evidenceNote: v.evidenceNote.trim(),
    notes: v.notes.trim(),
  }))
  .pipe(
    z.object({
      title: z.string().min(1, 'Enter a title').max(200),
      regulator: z.string().min(1, 'Enter the regulator or standard').max(120),
      reference: z.string().max(120),
      category: z.enum(['licence', 'permit', 'inspection', 'filing', 'certification', 'other']),
      ownerName: z.string().max(200),
      dueDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Use YYYY-MM-DD'),
      evidenceNote: z.string().max(2000),
      notes: z.string().max(2000),
    }),
  )

type FormValues = z.input<typeof obligationForm>
type Parsed = z.output<typeof obligationForm>

/** Empty strings become absent on create and `null`/cleared on edit, so an
 *  emptied due date is removed rather than stored as `""`. */
function toBody(values: Parsed, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: values.title,
    regulator: values.regulator,
    category: values.category,
  }
  for (const key of ['reference', 'ownerName', 'evidenceNote', 'notes'] as const) {
    if (values[key] || editing) body[key] = values[key]
  }
  if (values.dueDate) body.dueDate = values.dueDate
  else if (editing) body.dueDate = null
  return body
}

export function ObligationFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: ComplianceObligationRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('complianceObligations')
  const update = useUpdate('complianceObligations')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: obligationForm,
    initial: {
      title: existingRecord?.title ?? '',
      regulator: existingRecord?.regulator ?? '',
      reference: existingRecord?.reference ?? '',
      category: existingRecord?.category ?? 'other',
      ownerName: existingRecord?.ownerName ?? '',
      dueDate: existingRecord?.dueDate ?? '',
      evidenceNote: existingRecord?.evidenceNote ?? '',
      notes: existingRecord?.notes ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      const body = toBody(values, editing)
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<ComplianceObligationRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<ComplianceObligationRow>({ ...body, status: 'open' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Obligation updated' : 'Obligation recorded'), description: values.title })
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
      icon={editing ? 'Pencil' : 'ShieldCheck'}
      title={t(editing ? 'Edit Obligation' : 'New Obligation')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Record Obligation')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="title" label="Obligation" required placeholder={t('Civil Defense safety certificate')} />
        <Field name="regulator" label="Regulator or Standard" required placeholder={t('Civil Defense')} />
        <Field name="reference" label="Reference" hint={t('Permit number, clause or article, if there is one.')} />
        <Field name="category" label="Category" kind="select" options={CATEGORY_OPTIONS} />
        <Field name="ownerName" label="Owner" hint={t('The person accountable for it.')} />
        <Field name="dueDate" label="Due Date" kind="date" hint={t('Leave empty for a standing duty with no date; it is never overdue.')} />
        <Field name="evidenceNote" label="Evidence" kind="textarea" hint={t('What shows it is met — a certificate number, where the evidence is kept.')} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Record Obligation')}
        </button>
      </Form>
    </Modal>
  )
}
