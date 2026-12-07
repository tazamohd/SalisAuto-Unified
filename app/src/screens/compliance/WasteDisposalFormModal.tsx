import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { WasteDisposalRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { halalasToSarInput, sarInputToHalalas, useRefreshReports } from './shared'
import { refusalText } from '@/lib/refusal-text'

export const WASTE_TYPE_OPTIONS = [
  { value: 'used_oil', label: 'Used Oil' },
  { value: 'oil_filters', label: 'Oil Filters' },
  { value: 'batteries', label: 'Batteries' },
  { value: 'tyres', label: 'Tyres' },
  { value: 'coolant', label: 'Coolant' },
  { value: 'brake_fluid', label: 'Brake Fluid' },
  { value: 'solvents', label: 'Solvents' },
  { value: 'scrap_metal', label: 'Scrap Metal' },
  { value: 'other', label: 'Other' },
] as const

export const UNIT_OPTIONS = [
  { value: 'litre', label: 'Litres' },
  { value: 'kg', label: 'Kilograms' },
  { value: 'piece', label: 'Pieces' },
] as const

const METHOD_OPTIONS = [
  { value: 'recycled', label: 'Recycled' },
  { value: 'recovered', label: 'Recovered' },
  { value: 'treated', label: 'Treated' },
  { value: 'incinerated', label: 'Incinerated' },
  { value: 'landfill', label: 'Landfill' },
] as const

/** No status and no confirmation date here: a consignment starts pending
 *  collection, and the server only lets it become `collected` once a
 *  collection date is recorded and `confirmed` once the manifest is. The cost
 *  is entered in SAR and sent as integer halalas. */
const wasteForm = z
  .object({
    wasteType: z.string(),
    quantity: z.string(),
    unit: z.string(),
    method: z.string(),
    carrierName: z.string(),
    carrierLicence: z.string(),
    manifestRef: z.string(),
    collectedOn: z.string(),
    cost: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!/^\d+$/.test(v.quantity.trim()) || Number(v.quantity) < 1) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Enter a whole number of at least 1' })
    }
    if (v.cost.trim() && sarInputToHalalas(v.cost) === null) {
      ctx.addIssue({ code: 'custom', path: ['cost'], message: 'Enter an amount in SAR, e.g. 350.00' })
    }
    if (!v.carrierName.trim()) ctx.addIssue({ code: 'custom', path: ['carrierName'], message: 'Name the carrier' })
    if (v.collectedOn.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(v.collectedOn.trim())) {
      ctx.addIssue({ code: 'custom', path: ['collectedOn'], message: 'Use YYYY-MM-DD' })
    }
  })
  .transform((v) => ({
    wasteType: v.wasteType || 'used_oil',
    quantity: Number(v.quantity.trim()),
    unit: v.unit || 'litre',
    method: v.method || 'recycled',
    carrierName: v.carrierName.trim(),
    carrierLicence: v.carrierLicence.trim(),
    manifestRef: v.manifestRef.trim(),
    collectedOn: v.collectedOn.trim(),
    costHalalas: v.cost.trim() ? (sarInputToHalalas(v.cost) ?? 0) : 0,
    notes: v.notes.trim(),
  }))

type FormValues = z.input<typeof wasteForm>
type Parsed = z.output<typeof wasteForm>

function toBody(values: Parsed, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    wasteType: values.wasteType,
    quantity: values.quantity,
    unit: values.unit,
    method: values.method,
    carrierName: values.carrierName,
    costHalalas: values.costHalalas,
  }
  for (const key of ['carrierLicence', 'manifestRef', 'notes'] as const) {
    if (values[key] || editing) body[key] = values[key]
  }
  if (values.collectedOn) body.collectedOn = values.collectedOn
  return body
}

export function WasteDisposalFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: WasteDisposalRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('wasteDisposals')
  const update = useUpdate('wasteDisposals')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: wasteForm,
    initial: {
      wasteType: existingRecord?.wasteType ?? 'used_oil',
      quantity: existingRecord ? String(existingRecord.quantity) : '',
      unit: existingRecord?.unit ?? 'litre',
      method: existingRecord?.method ?? 'recycled',
      carrierName: existingRecord?.carrierName ?? '',
      carrierLicence: existingRecord?.carrierLicence ?? '',
      manifestRef: existingRecord?.manifestRef ?? '',
      collectedOn: existingRecord?.collectedOn ?? '',
      cost: halalasToSarInput(existingRecord?.costHalalas),
      notes: existingRecord?.notes ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      const body = toBody(values, editing)
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<WasteDisposalRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<WasteDisposalRow>({ ...body, status: 'pending_collection' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Disposal record updated' : 'Disposal record added'), description: values.carrierName })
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
      icon={editing ? 'Pencil' : 'Leaf'}
      title={t(editing ? 'Edit Disposal Record' : 'Add Disposal Record')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Disposal Record')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="wasteType" label="Waste Type" kind="select" options={WASTE_TYPE_OPTIONS} />
        <Field name="quantity" label="Quantity" required placeholder="400" />
        <Field name="unit" label="Unit" kind="select" options={UNIT_OPTIONS} />
        <Field name="method" label="Disposal Method" kind="select" options={METHOD_OPTIONS} />
        <Field name="carrierName" label="Carrier" required placeholder={t('Licensed waste carrier')} />
        <Field name="carrierLicence" label="Carrier Licence" />
        <Field name="manifestRef" label="Manifest Reference" hint={t('Required before the disposal can be confirmed.')} />
        <Field name="collectedOn" label="Collected On" kind="date" hint={t('Required before it can be marked collected.')} />
        <Field name="cost" label="Disposal Cost" kind="currency" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Add Disposal Record')}
        </button>
      </Form>
    </Modal>
  )
}
