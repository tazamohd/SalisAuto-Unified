import { useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { vehiclePartyCreate, VEHICLE_PARTY_ROLES } from '@contract'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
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
import { RepositoryError, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { usePreferences } from '@/providers/PreferencesProvider'
import { asPatch, rowId, serverFieldError } from './writes'
import { ROLE_LABELS } from './vehicle-party-roles'
import { refusalText } from '@/lib/refusal-text'

/** Add / Edit a vehicle party role (V5-05).
 *
 *  A role (owner, driver, payer, …) given to a party — modelled here for a
 *  `customers` party, which is every role a workshop records against a car.
 *  Validated by `vehiclePartyCreate` from `packages/contract`, so the role set
 *  and the date rule are the server's, written once. The party picker is the
 *  same server-searched customer picker the vehicle's owner field uses, so a
 *  choice resolves to the id and name the row stores. */
type VehicleParty = RowOf<'vehicleParties'>
type Customer = RowOf<'customers'>
interface Party {
  value: string
  name: string
  id?: string
}

const ROLE_OPTIONS: readonly FieldOption[] = VEHICLE_PARTY_ROLES.map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}))

const ACTIVE_OPTIONS: readonly FieldOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'ended', label: 'Ended' },
]

function partyForm(vehicleId: string, partyOf: (ref: string) => Party | undefined) {
  return z
    .object({
      role: z.string(),
      partyRef: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      active: z.string(),
    })
    .transform((values) => {
      const party = values.partyRef ? partyOf(values.partyRef) : undefined
      return {
        vehicleId,
        role: values.role,
        partyType: 'customer' as const,
        partyId: party?.id ?? '',
        ...(party?.name ? { partyName: party.name } : {}),
        ...(values.startDate ? { startDate: values.startDate } : {}),
        ...(values.endDate ? { endDate: values.endDate } : {}),
        active: values.active !== 'ended',
      }
    })
    .pipe(vehiclePartyCreate as unknown as z.ZodType<z.output<typeof vehiclePartyCreate>, any>)
}

type PartyFormValues = z.input<ReturnType<typeof partyForm>>

export function VehiclePartyFormModal({
  open,
  onClose,
  vehicleId,
  vehiclePlate,
  /** Absent to add, present to edit. */
  party,
}: {
  open: boolean
  onClose: () => void
  vehicleId: string
  vehiclePlate: string
  party?: VehicleParty
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const create = useCreate('vehicleParties')
  const update = useUpdate('vehicleParties')
  const editing = Boolean(party)

  const [partyTerm, setPartyTerm] = useState('')
  const { rows: customers, searching } = useServerSearch('customers', partyTerm)

  const results = useMemo(
    () =>
      customers.map((customer: Customer): Party => {
        const id = rowId(customer)
        return { value: id ?? customer.name, name: customer.name, id }
      }),
    [customers],
  )

  /* Every party this form has offered, so a choice still resolves to its id and
   * name at submit. The row's current party is seeded in, or an edit would open
   * with an empty picker and quietly drop the party on save. */
  const known = useRef(new Map<string, Party>())
  if (party && party.partyId && !known.current.has(party.partyId)) {
    known.current.set(party.partyId, {
      value: party.partyId,
      name: party.partyName ?? party.partyId,
      id: party.partyId,
    })
  }
  for (const p of results) known.current.set(p.value, p)

  const schema = useMemo(() => partyForm(vehicleId, (ref) => known.current.get(ref)), [vehicleId])

  const form = useZodForm({
    schema,
    initial: {
      role: party?.role ?? 'authorized_driver',
      partyRef: party?.partyId ?? '',
      startDate: party?.startDate ?? '',
      endDate: party?.endDate ?? '',
      active: party && !party.active ? 'ended' : 'active',
    } satisfies PartyFormValues,
    async onSubmit(values) {
      try {
        if (party) {
          const id = rowId(party)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<VehicleParty>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<VehicleParty>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(refusalText(cause, t, rtl)) : cause
      }
      toast.show({
        title: t(editing ? 'Role updated' : 'Role added'),
        description: vehiclePlate,
      })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  const partyRef = typeof form.values.partyRef === 'string' ? form.values.partyRef : ''
  const chosen = partyRef ? known.current.get(partyRef) : undefined
  const parties = chosen && !results.some((p) => p.value === chosen.value) ? [chosen, ...results] : results

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const busy = form.pending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'UserPlus'}
      title={t(editing ? 'Edit role' : 'Add role')}
      dismissible={!busy}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? (
              t('Saving...')
            ) : (
              <Bilingual inline en={editing ? 'Save Changes' : 'Add role'} subClassName="text-current opacity-80" />
            )}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field name="role" label="Role" kind="select" options={ROLE_OPTIONS} required />
        <Field
          name="partyRef"
          label="Party"
          kind="searchselect"
          options={parties.map((p) => ({ value: p.value, label: p.name }))}
          onSearch={setPartyTerm}
          searching={searching}
          placeholder={t('Search customers')}
          required
        />
        <Field name="startDate" label="Start date" kind="date" hint="Optional. When the role began." />
        <Field name="endDate" label="End date" kind="date" hint="Optional. When the role ended." />
        <Field name="active" label="Status" kind="select" options={ACTIVE_OPTIONS} required />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add role')}
        </button>
      </Form>
    </Modal>
  )
}
