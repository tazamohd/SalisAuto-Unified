// Design: project/workshop-flow/VehicleProfile.dc.html
import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  useUnsavedChangesGuard,
  useZodForm,
  type FieldOption,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { transferVehicleOwner } from '@/data/vehicle-profile'
import { todayIso } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { NoWritesNotice, refuseDemoWrite, repositoryMessage, rowId, serverFieldError } from './writes'

/** «نقل الملكية · Transfer owner»: pick who has the car now and from which day.
 *  One save on the server moves the car, ends the previous owner's role that
 *  day and starts the new one; past job cards and invoices stay as they are. */
const transferForm = z.object({
  customerId: z.string().min(1, 'Choose the new owner.'),
  date: z.string().min(1, 'Pick the day the car changed hands.'),
})

export function TransferOwnerModal({
  onClose,
  vehicleId,
  plate,
  ownerId,
  ownerName,
}: {
  onClose: () => void
  vehicleId: string | undefined
  plate: string
  ownerId: string
  ownerName: string
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [term, setTerm] = useState('')
  const { rows, searching } = useServerSearch('customers', term)
  const matches = useMemo(
    () =>
      rows
        .map((row): FieldOption => ({ value: rowId(row) ?? row.name, label: row.name, hint: row.phone }))
        .filter((option) => option.value !== ownerId),
    [rows, ownerId],
  )
  /* The choice keeps its name after the search that found it is replaced. */
  const known = useRef(new Map<string, FieldOption>())
  for (const option of matches) known.current.set(option.value, option)

  const form = useZodForm({
    schema: transferForm,
    initial: { customerId: '', date: todayIso() },
    async onSubmit(values) {
      refuseDemoWrite(t)
      if (!vehicleId) throw new Error(t('This record has no id, so it cannot be saved.'))
      try {
        await transferVehicleOwner(vehicleId, values)
      } catch (cause) {
        const wording = repositoryMessage(cause, t, rtl)
        throw serverFieldError(cause, wording) ?? new Error(wording ?? String(cause))
      }
      for (const key of ['vehicles', 'vehicleParties', 'customers'] as const) {
        void client.invalidateQueries({ queryKey: queryKeys.all(key) })
      }
      toast.show({ title: t('Owner changed'), description: known.current.get(values.customerId)?.label ?? plate })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (!form.pending && (await confirmDiscard())) onClose()
  }
  const chosen = known.current.get(String(form.values.customerId ?? ''))
  const options = chosen && !matches.some((option) => option.value === chosen.value) ? [chosen, ...matches] : matches

  return (
    <Modal
      open
      onClose={() => void close()}
      variant="crud"
      icon="UserPlus"
      title={t('Transfer owner')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Transfer owner')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <p className="m-0 text-sm text-body">
          <span dir="ltr" className="font-mono font-semibold text-heading">
            {plate}
          </span>
          {ownerName ? ` · ${t('Current owner')}: ${ownerName}` : null}
        </p>
        <p className="m-0 text-[13px] text-muted">
          {t('The car moves to the new owner. Past job cards and invoices stay with the previous one.')}
        </p>
        <FormErrorSummary />
        <Field
          name="customerId"
          label="New owner"
          kind="searchselect"
          options={options}
          onSearch={setTerm}
          searching={searching}
          placeholder={t('Search customers')}
          hint="Someone new? Add them under Customers first."
          required
        />
        <Field name="date" label="Transfer date" kind="date" required />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Transfer owner')}
        </button>
      </Form>
    </Modal>
  )
}
