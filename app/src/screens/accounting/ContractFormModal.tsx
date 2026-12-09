import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import type { ContractRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { halalasToSarInput, sarInputToHalalas, useRefreshReports } from '../compliance/shared'
import { refusalText } from '@/lib/refusal-text'

export const CONTRACT_TYPE_OPTIONS = [
  { value: 'service_agreement', label: 'Service Agreement' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'supply', label: 'Supply' },
  { value: 'lease', label: 'Lease' },
  { value: 'rental', label: 'Rental' },
  { value: 'consulting', label: 'Consulting' },
  { value: 'other', label: 'Other' },
] as const

const COUNTERPARTY_OPTIONS = [
  { value: 'customer', label: 'Customer' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'other', label: 'Other' },
] as const

const YES_NO = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
] as const

/** A contract starts as a draft; signing it (active) and ending it are
 *  lifecycle moves on the register, checked by the server against
 *  `CONTRACT_TRANSITIONS`. A customer or supplier counterparty is picked from
 *  this organization's own records and its name is read from there by the
 *  server; only an "other" counterparty is typed. Who the counterparty is is
 *  fixed once the contract exists. The value is entered in SAR and sent as
 *  integer halalas; the notice period is this contract's own term, and it is
 *  what makes the contract "expiring" as its end approaches. */
const contractForm = z
  .object({
    title: z.string(),
    counterpartyType: z.string(),
    customerId: z.string(),
    supplierId: z.string(),
    counterpartyName: z.string(),
    contractType: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    value: z.string(),
    autoRenew: z.string(),
    noticeDays: z.string(),
    renewalTerms: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.title.trim()) ctx.addIssue({ code: 'custom', path: ['title'], message: 'Enter a title' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.startDate.trim())) {
      ctx.addIssue({ code: 'custom', path: ['startDate'], message: 'Enter the start date' })
    }
    if (v.endDate.trim() && v.endDate.trim() < v.startDate.trim()) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'A contract cannot end before it starts' })
    }
    if (v.value.trim() && sarInputToHalalas(v.value) === null) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter an amount in SAR, e.g. 18400.00' })
    }
    const notice = v.noticeDays.trim()
    if (notice && (!/^\d+$/.test(notice) || Number(notice) > 3650)) {
      ctx.addIssue({ code: 'custom', path: ['noticeDays'], message: 'Enter whole days' })
    }
  })
  .transform((v) => ({
    title: v.title.trim(),
    counterpartyType: (v.counterpartyType || 'other') as 'customer' | 'supplier' | 'other',
    customerId: v.customerId,
    supplierId: v.supplierId,
    counterpartyName: v.counterpartyName.trim(),
    contractType: v.contractType || 'service_agreement',
    startDate: v.startDate.trim(),
    endDate: v.endDate.trim(),
    valueHalalas: v.value.trim() ? (sarInputToHalalas(v.value) ?? 0) : 0,
    autoRenew: v.autoRenew === 'yes',
    noticeDays: v.noticeDays.trim() ? Number(v.noticeDays.trim()) : null,
    renewalTerms: v.renewalTerms.trim(),
    notes: v.notes.trim(),
  }))

type FormValues = z.input<typeof contractForm>

export function ContractFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: ContractRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('contracts')
  const update = useUpdate('contracts')
  const editing = Boolean(existingRecord)
  /* The first 200 of each, by name: a picker, not a directory. */
  const customers = useCollection('customers', { pageSize: 200, sort: 'name' })
  const suppliers = useCollection('suppliers', { pageSize: 200, sort: 'name' })

  const form = useZodForm({
    schema: contractForm,
    initial: {
      title: existingRecord?.title ?? '',
      counterpartyType: existingRecord?.counterpartyType ?? 'customer',
      customerId: existingRecord?.customerId ?? '',
      supplierId: existingRecord?.supplierId ?? '',
      counterpartyName: existingRecord?.counterpartyName ?? '',
      contractType: existingRecord?.contractType ?? 'service_agreement',
      startDate: existingRecord?.startDate ?? '',
      endDate: existingRecord?.endDate ?? '',
      value: halalasToSarInput(existingRecord?.valueHalalas),
      autoRenew: existingRecord?.autoRenew ? 'yes' : 'no',
      noticeDays: existingRecord?.noticeDays != null ? String(existingRecord.noticeDays) : '',
      renewalTerms: existingRecord?.renewalTerms ?? '',
      notes: existingRecord?.notes ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      const body: Record<string, unknown> = {
        title: values.title,
        contractType: values.contractType,
        startDate: values.startDate,
        valueHalalas: values.valueHalalas,
        autoRenew: values.autoRenew,
      }
      for (const key of ['renewalTerms', 'notes'] as const) {
        if (values[key] || editing) body[key] = values[key]
      }
      if (values.endDate) body.endDate = values.endDate
      else if (editing) body.endDate = null
      if (values.noticeDays !== null) body.noticeDays = values.noticeDays
      else if (editing) body.noticeDays = null
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<ContractRow>(body) })
        } else {
          body.counterpartyType = values.counterpartyType
          if (values.counterpartyType === 'customer') {
            body.customerId = values.customerId
            body.counterpartyName = (customers.data ?? []).find((c) => rowId(c) === values.customerId)?.name ?? ''
          } else if (values.counterpartyType === 'supplier') {
            body.supplierId = values.supplierId
            body.counterpartyName = (suppliers.data ?? []).find((s) => rowId(s) === values.supplierId)?.name ?? ''
          } else {
            body.counterpartyName = values.counterpartyName
          }
          await create.mutateAsync({ input: asPatch<ContractRow>({ ...body, status: 'draft' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Contract updated' : 'Contract drafted'), description: values.title })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const kind = form.values.counterpartyType
  const customerOptions = (customers.data ?? [])
    .map((c) => ({ value: rowId(c) ?? '', label: c.name }))
    .filter((o) => o.value)
  const supplierOptions = (suppliers.data ?? [])
    .map((s) => ({ value: rowId(s) ?? '', label: s.name }))
    .filter((o) => o.value)

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'FileSignature'}
      title={t(editing ? 'Edit Contract' : 'New Contract')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Draft Contract')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="title" label="Contract" required placeholder={t('Annual maintenance agreement')} />
        {editing ? null : (
          <>
            <Field name="counterpartyType" label="Counterparty" kind="select" options={COUNTERPARTY_OPTIONS} />
            {kind === 'customer' ? (
              <Field name="customerId" label="Customer" kind="searchselect" options={customerOptions} required />
            ) : kind === 'supplier' ? (
              <Field name="supplierId" label="Supplier" kind="searchselect" options={supplierOptions} required />
            ) : (
              <Field name="counterpartyName" label="Counterparty Name" required />
            )}
          </>
        )}
        <Field name="contractType" label="Contract Type" kind="select" options={CONTRACT_TYPE_OPTIONS} />
        <Field name="startDate" label="Start Date" kind="date" required />
        <Field name="endDate" label="End Date" kind="date" hint={t('Leave empty for an open-ended agreement.')} />
        <Field name="value" label="Contract Value" kind="currency" />
        <Field name="noticeDays" label="Notice Period (days)" hint={t('The notice this contract requires before its end date. It is what marks the contract as expiring.')} />
        <Field name="autoRenew" label="Renews Automatically" kind="select" options={YES_NO} />
        <Field name="renewalTerms" label="Renewal Terms" kind="textarea" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Draft Contract')}
        </button>
      </Form>
    </Modal>
  )
}
