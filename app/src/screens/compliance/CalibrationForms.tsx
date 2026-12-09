import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { CalibrationEquipmentRow, CalibrationRecordRow } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { todayIso, useRefreshReports } from './shared'
import { refusalText } from '@/lib/refusal-text'

export const CATEGORY_OPTIONS = [
  { value: 'torque_tool', label: 'Torque Tool' },
  { value: 'pressure_gauge', label: 'Pressure Gauge' },
  { value: 'measuring_instrument', label: 'Measuring Instrument' },
  { value: 'diagnostic_equipment', label: 'Diagnostic Equipment' },
  { value: 'lifting_equipment', label: 'Lifting Equipment' },
  { value: 'alignment_equipment', label: 'Alignment Equipment' },
  { value: 'emissions_analyser', label: 'Emissions Analyser' },
  { value: 'other', label: 'Other' },
] as const

const RESULT_OPTIONS = [
  { value: 'pass', label: 'Pass' },
  { value: 'adjusted', label: 'Adjusted, then passed' },
  { value: 'fail', label: 'Fail' },
] as const

/* ------------------------------------------------------------- equipment */

/** The calibration interval is what a person records for *this* tool — its
 *  manufacturer's or its lab's stated interval. Left empty, the tool's next
 *  due date is shown as unknown rather than assumed; there is no default. */
const equipmentForm = z
  .object({
    code: z.string(),
    name: z.string(),
    category: z.string(),
    serialNumber: z.string(),
    manufacturer: z.string(),
    location: z.string(),
    intervalDays: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.name.trim()) ctx.addIssue({ code: 'custom', path: ['name'], message: 'Name the equipment' })
    const days = v.intervalDays.trim()
    if (days && (!/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 3650)) {
      ctx.addIssue({ code: 'custom', path: ['intervalDays'], message: 'Enter whole days between 1 and 3650' })
    }
  })
  .transform((v) => ({
    code: v.code.trim(),
    name: v.name.trim(),
    category: v.category || 'other',
    serialNumber: v.serialNumber.trim(),
    manufacturer: v.manufacturer.trim(),
    location: v.location.trim(),
    intervalDays: v.intervalDays.trim() ? Number(v.intervalDays.trim()) : null,
    notes: v.notes.trim(),
  }))

type EquipmentValues = z.input<typeof equipmentForm>

export function EquipmentFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: CalibrationEquipmentRow
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('calibrationEquipment')
  const update = useUpdate('calibrationEquipment')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: equipmentForm,
    initial: {
      code: existingRecord?.code ?? '',
      name: existingRecord?.name ?? '',
      category: existingRecord?.category ?? 'torque_tool',
      serialNumber: existingRecord?.serialNumber ?? '',
      manufacturer: existingRecord?.manufacturer ?? '',
      location: existingRecord?.location ?? '',
      intervalDays: existingRecord?.intervalDays != null ? String(existingRecord.intervalDays) : '',
      notes: existingRecord?.notes ?? '',
    } satisfies EquipmentValues,
    async onSubmit(values) {
      const body: Record<string, unknown> = { name: values.name, category: values.category }
      for (const key of ['serialNumber', 'manufacturer', 'location', 'notes'] as const) {
        if (values[key] || editing) body[key] = values[key]
      }
      if (values.intervalDays !== null) body.intervalDays = values.intervalDays
      else if (editing) body.intervalDays = null
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<CalibrationEquipmentRow>(body) })
        } else {
          if (values.code) body.code = values.code
          await create.mutateAsync({ input: asPatch<CalibrationEquipmentRow>({ ...body, status: 'active' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t(editing ? 'Equipment updated' : 'Equipment added'), description: values.name })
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
      icon={editing ? 'Pencil' : 'Wrench'}
      title={t(editing ? 'Edit Equipment' : 'Add Equipment')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Equipment')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        {editing ? null : (
          <Field name="code" label="Asset Tag" hint={t('Leave empty and one is assigned.')} />
        )}
        <Field name="name" label="Equipment" required placeholder={t('Torque wrench 40–200 Nm')} />
        <Field name="category" label="Category" kind="select" options={CATEGORY_OPTIONS} />
        <Field name="serialNumber" label="Serial Number" />
        <Field name="manufacturer" label="Manufacturer" />
        <Field name="location" label="Location" />
        <Field
          name="intervalDays"
          label="Calibration Interval (days)"
          placeholder="365"
          hint={t('As the manufacturer or the calibration lab states it. Without it, the next due date cannot be worked out.')}
        />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Add Equipment')}
        </button>
      </Form>
    </Modal>
  )
}

/* ------------------------------------------------------ calibration record */

const recordForm = z
  .object({
    calibratedOn: z.string(),
    performedBy: z.string(),
    certificateRef: z.string(),
    result: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.calibratedOn.trim())) {
      ctx.addIssue({ code: 'custom', path: ['calibratedOn'], message: 'Enter the calibration date' })
    } else if (v.calibratedOn.trim() > todayIso()) {
      ctx.addIssue({ code: 'custom', path: ['calibratedOn'], message: 'A calibration date cannot be in the future' })
    }
    if (!v.performedBy.trim()) ctx.addIssue({ code: 'custom', path: ['performedBy'], message: 'Name the lab or person' })
  })
  .transform((v) => ({
    calibratedOn: v.calibratedOn.trim(),
    performedBy: v.performedBy.trim(),
    certificateRef: v.certificateRef.trim(),
    result: v.result || 'pass',
    notes: v.notes.trim(),
  }))

type RecordValues = z.input<typeof recordForm>

export function CalibrationRecordModal({
  open,
  onClose,
  equipment,
}: {
  open: boolean
  onClose: () => void
  equipment: { id: string; code: string; name: string }
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const refreshReports = useRefreshReports()
  const create = useCreate('calibrationRecords')

  const form = useZodForm({
    schema: recordForm,
    initial: { calibratedOn: '', performedBy: '', certificateRef: '', result: 'pass', notes: '' } satisfies RecordValues,
    async onSubmit(values) {
      const body: Record<string, unknown> = {
        equipmentId: equipment.id,
        calibratedOn: values.calibratedOn,
        performedBy: values.performedBy,
        result: values.result,
        ...(values.certificateRef ? { certificateRef: values.certificateRef } : {}),
        ...(values.notes ? { notes: values.notes } : {}),
      }
      try {
        await create.mutateAsync({
          input: asPatch<CalibrationRecordRow>({ ...body, equipmentCode: equipment.code }),
        })
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      await refreshReports()
      toast.show({ title: t('Calibration recorded'), description: equipment.name })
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
      icon="ClipboardCheck"
      title={`${t('Record Calibration')} · ${equipment.code}`}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save Calibration')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="calibratedOn" label="Calibrated On" kind="date" required />
        <Field name="performedBy" label="Calibrated By" required placeholder={t('Accredited lab or technician')} />
        <Field name="certificateRef" label="Certificate Number" />
        <Field name="result" label="Result" kind="select" options={RESULT_OPTIONS} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Save Calibration')}
        </button>
      </Form>
    </Modal>
  )
}
