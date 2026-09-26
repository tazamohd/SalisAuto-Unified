import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import type { LoanerLoanRow, LoanerVehicleRow } from '@/data/mobility-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { todayIso, useRefreshMobility } from '../mobility/shared'

/** The Loaner Vehicles forms (BLK-013 wave 2, pack AD): a loaner, a
 *  reservation, and the two hand-overs. Every write goes through the generic
 *  collection seam; the server writes the code, the status, the names and the
 *  hand-over times, and refuses anything its transition table does not list. */

function rethrow(cause: unknown): never {
  const attributed = serverFieldError(cause)
  if (attributed) throw attributed
  throw cause instanceof RepositoryError ? new Error(cause.message) : cause
}

function useCloseGuard(form: { dirty: boolean; pending: boolean }, onClose: () => void) {
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  return async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }
}

/* ------------------------------------------------------------------ loaner */

const loanerForm = z
  .object({ plate: z.string(), makeModel: z.string(), vin: z.string(), color: z.string(), notes: z.string() })
  .superRefine((v, ctx) => {
    if (v.plate.trim().length < 3) ctx.addIssue({ code: 'custom', path: ['plate'], message: 'Enter the plate' })
    if (!v.makeModel.trim()) ctx.addIssue({ code: 'custom', path: ['makeModel'], message: 'Enter the make and model' })
    const vin = v.vin.replace(/[\s-]/g, '').toUpperCase()
    if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
      ctx.addIssue({ code: 'custom', path: ['vin'], message: 'A VIN is 17 letters and digits, without I, O or Q' })
    }
  })
  .transform((v) => ({
    plate: v.plate.trim(),
    makeModel: v.makeModel.trim(),
    vin: v.vin.replace(/[\s-]/g, '').toUpperCase(),
    color: v.color.trim(),
    notes: v.notes.trim(),
  }))

export function LoanerFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: LoanerVehicleRow
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('loanerVehicles')
  const update = useUpdate('loanerVehicles')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: loanerForm,
    initial: {
      plate: existingRecord?.plate ?? '',
      makeModel: existingRecord?.makeModel ?? '',
      vin: existingRecord?.vin ?? '',
      color: existingRecord?.color ?? '',
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(values) {
      const body: Record<string, unknown> = { plate: values.plate, makeModel: values.makeModel }
      for (const key of ['vin', 'color', 'notes'] as const) {
        if (values[key]) body[key] = values[key]
      }
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<LoanerVehicleRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<LoanerVehicleRow>({ ...body, status: 'active' }) })
        }
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t(editing ? 'Loaner updated' : 'Loaner added'), description: values.plate })
      onClose()
    },
  })
  const close = useCloseGuard(form, onClose)

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Car'}
      title={t(editing ? 'Edit Loaner' : 'Add Loaner')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Loaner')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="plate" label="Plate" required placeholder="RUH 1234" />
        <Field name="makeModel" label="Make & Model" required placeholder={t('Toyota Yaris 2024')} />
        <Field name="vin" label="VIN" />
        <Field name="color" label="Colour" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Add Loaner')}
        </button>
      </Form>
    </Modal>
  )
}

/* ------------------------------------------------------------- reservation */

const loanForm = z
  .object({
    loanerVehicleId: z.string(),
    customerId: z.string(),
    jobCardCode: z.string(),
    dueBackOn: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.loanerVehicleId) ctx.addIssue({ code: 'custom', path: ['loanerVehicleId'], message: 'Choose the loaner' })
    if (!v.customerId) ctx.addIssue({ code: 'custom', path: ['customerId'], message: 'Choose the customer' })
    const due = v.dueBackOn.trim()
    if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      ctx.addIssue({ code: 'custom', path: ['dueBackOn'], message: 'Enter a date' })
    } else if (due && due < todayIso()) {
      ctx.addIssue({ code: 'custom', path: ['dueBackOn'], message: 'A new loan cannot be due back in the past' })
    }
  })
  .transform((v) => ({
    loanerVehicleId: v.loanerVehicleId,
    customerId: v.customerId,
    jobCardCode: v.jobCardCode.trim(),
    dueBackOn: v.dueBackOn.trim(),
    notes: v.notes.trim(),
  }))

export function LoanFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('loanerLoans')
  const loaners = useCollection('loanerVehicles', { pageSize: 200, filter: { status: 'active' } })
  const customers = useCollection('customers', { pageSize: 200, sort: 'name:asc' })

  const loanerOptions = (loaners.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.plate} · ${r.makeModel}` }))
    .filter((o) => o.value)
  const customerOptions = (customers.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.name} · ${r.phone}` }))
    .filter((o) => o.value)

  const form = useZodForm({
    schema: loanForm,
    initial: { loanerVehicleId: '', customerId: '', jobCardCode: '', dueBackOn: '', notes: '' },
    async onSubmit(values) {
      const body: Record<string, unknown> = { loanerVehicleId: values.loanerVehicleId, customerId: values.customerId }
      if (values.jobCardCode) body.jobCardCode = values.jobCardCode
      if (values.dueBackOn) body.dueBackOn = values.dueBackOn
      if (values.notes) body.notes = values.notes
      /* The plate and the name ride along for a demo build's session-local
       * row; the server ignores them and reads both from their own rows. */
      const loaner = (loaners.data ?? []).find((r) => rowId(r) === values.loanerVehicleId)
      const customer = (customers.data ?? []).find((r) => rowId(r) === values.customerId)
      const display = { loanerPlate: loaner?.plate ?? '', customerName: customer?.name ?? '' }
      try {
        await create.mutateAsync({ input: asPatch<LoanerLoanRow>({ ...body, ...display, status: 'reserved' }) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t('Loaner reserved') })
      onClose()
    },
  })
  const close = useCloseGuard(form, onClose)

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="KeyRound"
      title={t('Reserve Loaner')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Reserve Loaner')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="loanerVehicleId"
          label="Loaner"
          kind="select"
          required
          options={loanerOptions}
          hint={t('Only loaners in service are listed. One already reserved or out is refused.')}
        />
        <Field name="customerId" label="Customer" kind="select" required options={customerOptions} />
        <Field name="jobCardCode" label="Job Card" hint={t("The job card the customer's own car is on, by its code.")} />
        <Field name="dueBackOn" label="Due Back" kind="date" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Reserve Loaner')}
        </button>
      </Form>
    </Modal>
  )
}

/* --------------------------------------------------------------- hand-over */

export const FUEL_OPTIONS = [
  { value: '0', label: 'Empty' },
  { value: '1', label: '1/8' },
  { value: '2', label: '1/4' },
  { value: '3', label: '3/8' },
  { value: '4', label: 'Half' },
  { value: '5', label: '5/8' },
  { value: '6', label: '3/4' },
  { value: '7', label: '7/8' },
  { value: '8', label: 'Full' },
] as const

const handoverForm = z
  .object({ odometerKm: z.string(), fuelEighths: z.string() })
  .superRefine((v, ctx) => {
    const km = v.odometerKm.trim()
    if (!/^\d{1,8}$/.test(km)) ctx.addIssue({ code: 'custom', path: ['odometerKm'], message: 'Enter the odometer in whole kilometres' })
    if (!/^[0-8]$/.test(v.fuelEighths)) ctx.addIssue({ code: 'custom', path: ['fuelEighths'], message: 'Choose the fuel level' })
  })
  .transform((v) => ({ odometerKm: Number(v.odometerKm.trim()), fuelEighths: Number(v.fuelEighths) }))

/** Records the odometer and the fuel gauge at a hand-over, with the move they
 *  belong to (`out` or `returned`). The time and who recorded it are the
 *  server's. */
export function HandoverModal({
  open,
  onClose,
  loan,
  mode,
}: {
  open: boolean
  onClose: () => void
  loan: LoanerLoanRow
  mode: 'out' | 'returned'
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const update = useUpdate('loanerLoans')
  const out = mode === 'out'
  const title = out ? 'Hand Over Loaner' : 'Record Return'

  const form = useZodForm({
    schema: handoverForm,
    initial: { odometerKm: '', fuelEighths: '' },
    async onSubmit(values) {
      const id = rowId(loan)
      if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
      const patch = out
        ? { status: 'out', outOdometerKm: values.odometerKm, outFuelEighths: values.fuelEighths }
        : { status: 'returned', returnOdometerKm: values.odometerKm, returnFuelEighths: values.fuelEighths }
      try {
        await update.mutateAsync({ id, patch: asPatch<LoanerLoanRow>(patch) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t(out ? 'Loaner handed over' : 'Loaner returned'), description: loan.loanerPlate })
      onClose()
    },
  })
  const close = useCloseGuard(form, onClose)

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={out ? 'KeyRound' : 'Undo2'}
      title={`${t(title)} · ${loan.loanerPlate}`}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(title)}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <p className="mb-3 text-[13px] text-muted">
        {t(
          out
            ? 'Read the odometer and the fuel gauge before the customer drives away. The time and your name are recorded with it.'
            : 'Read the odometer and the fuel gauge as the loaner comes back. It cannot read less than at hand-over.',
        )}
      </p>
      {!out && loan.outOdometerKm != null ? (
        <p className="mb-3 text-[13px] text-body">
          {t('At hand-over')}:{' '}
          <span dir="ltr" className="font-mono">
            {loan.outOdometerKm} km · {loan.outFuelEighths ?? '—'}/8
          </span>
        </p>
      ) : null}
      <Form form={form}>
        <FormErrorSummary />
        <Field name="odometerKm" label="Odometer (km)" required />
        <Field name="fuelEighths" label="Fuel Level" kind="select" required options={FUEL_OPTIONS} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(title)}
        </button>
      </Form>
    </Modal>
  )
}
