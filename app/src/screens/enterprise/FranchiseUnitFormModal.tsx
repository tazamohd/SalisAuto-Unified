import { z } from 'zod'
import { franchiseUnitCreate, franchiseUnitUpdate } from '@contract'
import { typedHalalas } from '@/screens/finance/money'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useCreate, useDelete, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'

type Unit = RowOf<'franchiseUnits'>

export const FRANCHISE_STATUS_OPTIONS = [
  { value: 'prospect', label: 'Prospect' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'terminated', label: 'Terminated' },
] as const

/** "7.5" (percent) → 750 basis points; anything that is not a plain number is
 *  left NaN for the contract to refuse. */
function percentToBps(value: string): number {
  const trimmed = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return Number.NaN
  return Math.round(Number(trimmed) * 100)
}

function sarToHalalasOrNaN(value: string): number | undefined {
  if (!value.trim()) return undefined
  return typedHalalas(value) ?? Number.NaN
}

const baseShape = z.object({
  unitBranchId: z.string(),
  franchiseeName: z.string(),
  franchiseeContact: z.string(),
  agreementStart: z.string(),
  agreementEnd: z.string(),
  royaltyPercent: z.string(),
  feeSar: z.string().refine((text) => !text.trim() || typedHalalas(text) !== null, {
    message: 'Enter an amount such as 450 or 450.00, or leave it empty.',
  }),
  status: z.string(),
  notes: z.string(),
})

const toBody = (values: z.infer<typeof baseShape>) => {
  const contact = values.franchiseeContact.trim()
  const notes = values.notes.trim()
  const fee = sarToHalalasOrNaN(values.feeSar)
  return {
    franchiseeName: values.franchiseeName.trim(),
    agreementStart: values.agreementStart,
    royaltyRateBps: percentToBps(values.royaltyPercent),
    status: values.status || 'prospect',
    ...(values.agreementEnd ? { agreementEnd: values.agreementEnd } : {}),
    ...(fee !== undefined ? { feeHalalas: fee } : {}),
    ...(contact ? { franchiseeContact: contact } : {}),
    ...(notes ? { notes } : {}),
  }
}

const createForm = baseShape
  .transform((values) => ({ unitBranchId: values.unitBranchId, ...toBody(values) }))
  .pipe(franchiseUnitCreate as unknown as z.ZodType<z.output<typeof franchiseUnitCreate>, any>)
const updateForm = baseShape.transform((values) => toBody(values)).pipe(franchiseUnitUpdate as unknown as z.ZodType<z.output<typeof franchiseUnitUpdate>, any>)

/** Record or edit a franchise unit. The unit is picked from the org's own
 *  branches — never typed — and is fixed once recorded. The royalty rate is
 *  entered as a percentage and sent as integer basis points; the fee is SAR
 *  sent as integer halalas. */
export function FranchiseUnitFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: Unit
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('franchiseUnits')
  const update = useUpdate('franchiseUnits')
  const remove = useDelete('franchiseUnits')
  const { data: branches = [] } = useCollection('branches', { pageSize: MAX_PAGE_SIZE })
  const editing = Boolean(existingRecord)

  const branchOptions = branches
    .map((b) => ({ value: rowId(b) ?? '', label: b.name }))
    .filter((o) => o.value)

  const form = useZodForm({
    schema: (editing ? updateForm : createForm) as typeof createForm,
    initial: {
      unitBranchId: existingRecord?.branchId ?? '',
      franchiseeName: existingRecord?.franchiseeName ?? '',
      franchiseeContact: existingRecord?.franchiseeContact ?? '',
      agreementStart: existingRecord?.agreementStart ?? '',
      agreementEnd: existingRecord?.agreementEnd ?? '',
      royaltyPercent: existingRecord ? String(existingRecord.royaltyRateBps / 100) : '',
      feeSar: existingRecord ? String(existingRecord.feeHalalas / 100) : '',
      status: existingRecord?.status ?? 'prospect',
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(values) {
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          const { unitBranchId: _fixed, ...patch } = values as Record<string, unknown>
          await update.mutateAsync({ id, patch: asPatch<Unit>(patch) })
        } else {
          await create.mutateAsync({ input: asPatch<Unit>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: (editing ? t('Franchise unit updated') : t('Franchise unit recorded')), description: values.franchiseeName })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(existingRecord)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete franchise unit?'),
      description: existingRecord?.franchiseeName ?? '',
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({ title: t('Delete failed'), description: cause instanceof RepositoryError ? cause.message : String(cause), error: true })
      return
    }
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Building2'}
      title={(editing ? t('Edit franchise unit') : t('New franchise unit'))}
      dismissible={!busy}
      footer={
        <>
          {editing && rowId(existingRecord) ? (
            <Button variant="subtle" size="lg" onClick={() => void handleDelete()} disabled={busy} className={DESTRUCTIVE_BUTTON}>
              <Icon name="Trash2" size={14} />
              {t('Delete')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : (editing ? t('Save Changes') : t('Record unit'))}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        {editing ? null : (
          <Field name="unitBranchId" label={t('Branch')} kind="select" options={[{ value: '', label: t('Choose a branch') }, ...branchOptions]} required />
        )}
        <Field name="franchiseeName" label={t('Franchisee')} required />
        <Field name="franchiseeContact" label={t('Franchisee contact')} />
        <Field name="agreementStart" label={t('Agreement start')} kind="date" required />
        <Field name="agreementEnd" label={t('Agreement end')} kind="date" />
        <Field name="royaltyPercent" label={t('Royalty rate (%)')} hint={t('Applied to the branch’s issued invoices, net of discount and VAT.')} required />
        <Field name="feeSar" label={t('Franchise fee (SAR)')} />
        <Field name="status" label="Status" kind="select" options={FRANCHISE_STATUS_OPTIONS} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {(editing ? t('Save Changes') : t('Record unit'))}
        </button>
      </Form>
    </Modal>
  )
}
