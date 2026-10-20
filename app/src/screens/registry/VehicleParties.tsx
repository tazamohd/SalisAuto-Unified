import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { isVehiclePartyCurrent, vehiclePartyCreate, vehiclePartyUpdate } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { DESTRUCTIVE_BUTTON, Modal, useModal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm, type FieldOption } from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import {
  isLive,
  responsiblePayerApi,
  type ResponsiblePayer,
  type VehiclePartyKind,
  type VehiclePartyRole,
  type VehiclePartyRow,
} from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useCreate, useDelete, useUpdate } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { TintBadge } from './badges'
import { rowId, serverFieldError } from './writes'

/** Vehicle party roles (V5-05).
 *
 *  The driver is not necessarily the owner and the owner is not necessarily
 *  the payer. A vehicle lists every party that stands in a relation to it —
 *  one row per role per party — and the roles are independent: one customer
 *  may be owner, driver and beneficiary of the same car at once.
 *
 *  Three pieces live here because they share the vocabulary:
 *
 *  - `VehiclePartiesSection` — the list on Vehicle 360, with add / edit.
 *  - `VehiclePartyModal` — the add / edit form.
 *  - `ResponsiblePayerCard` — who pays, as the job card and invoice screens
 *    read it from `GET /jobs|invoices/:id/responsible-payer`.
 *
 *  Recording a role needs the server: it resolves the chosen party under the
 *  tenant and copies the party's name. On a build with no API the section
 *  lists nothing and says why, rather than writing a row that names nobody. */

/** English source strings — translated at render. */
export const ROLE_LABELS: Readonly<Record<VehiclePartyRole, string>> = {
  legal_owner: 'Legal owner',
  registered_operator: 'Registered operator',
  authorized_driver: 'Authorized driver',
  company: 'Company',
  responsible_payer: 'Responsible payer',
  beneficiary: 'Beneficiary',
  approval_authority: 'Approval authority',
  warranty_provider: 'Warranty provider',
  insurance_provider: 'Insurance provider',
}

export const KIND_LABELS: Readonly<Record<VehiclePartyKind, string>> = {
  customer: 'Customer',
  fleet: 'Fleet account',
  insurance_provider: 'Insurer',
  supplier: 'Supplier',
  driver: 'Driver',
}

const PAYER_SOURCE_LABELS: Readonly<Record<NonNullable<ResponsiblePayer['payer']>['source'], string>> = {
  responsible_payer: 'Recorded as the responsible payer',
  legal_owner: 'No payer recorded — the legal owner pays',
  vehicle_customer: 'No role recorded — the vehicle’s customer pays',
}

/** Which collection a party kind is picked from, and the module a role must
 *  be able to view to search it. A kind the role cannot search is not offered,
 *  rather than offered and answered with a refusal. */
const KIND_SOURCES = {
  customer: { collection: 'customers', module: 'customers' },
  fleet: { collection: 'fleets', module: 'customers' },
  insurance_provider: { collection: 'insuranceProviders', module: 'insurance' },
  supplier: { collection: 'suppliers', module: 'procurement' },
  driver: { collection: 'drivers', module: 'vehicles' },
} as const satisfies Record<VehiclePartyKind, { collection: string; module: string }>

const ROLE_ORDER = Object.keys(ROLE_LABELS) as VehiclePartyRole[]

/** Today as `YYYY-MM-DD` (UTC) — the server's convention for "today". */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function windowLabel(row: Pick<VehiclePartyRow, 'startsOn' | 'endsOn'>, t: (s: string) => string): string | null {
  if (!row.startsOn && !row.endsOn) return null
  return `${row.startsOn ?? t('not recorded')} → ${row.endsOn ?? t('open')}`
}

/* ───────────────────────────────────────────────────────── the list section */

export function VehiclePartiesSection({ vehicleId }: { vehicleId: string | undefined }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [editing, setEditing] = useState<VehiclePartyRow | 'new' | null>(null)
  const parties = useCollection(
    'vehicleParties',
    vehicleId ? { filter: { vehicleId }, pageSize: MAX_PAGE_SIZE } : undefined,
    { enabled: Boolean(vehicleId) && isLive },
  )
  const today = todayIso()

  const rows = useMemo(
    () =>
      [...(parties.data ?? [])].sort(
        (a, b) =>
          Number(isVehiclePartyCurrent(b, today)) - Number(isVehiclePartyCurrent(a, today)) ||
          ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role),
      ),
    [parties.data, today],
  )

  const canAdd = isLive && Boolean(vehicleId) && can('vehicles', 'c')
  const canEdit = isLive && can('vehicles', 'e')

  let body: React.ReactNode
  if (!isLive) {
    body = (
      <p className="text-[13px] text-muted">
        {t('Vehicle roles are recorded by the server, which checks each party. Set VITE_API_URL to see and edit them.')}
      </p>
    )
  } else if (parties.isLoading) {
    body = <Loading label="Loading roles..." />
  } else if (parties.isError) {
    body = (
      <ErrorState
        title={t("Couldn't load the vehicle roles")}
        description={parties.error?.message}
        onRetry={() => void parties.refetch()}
      />
    )
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        icon="Users"
        title={t('No roles recorded')}
        description={t('Record who owns, operates, drives and pays for this vehicle. Until then the vehicle’s customer is billed.')}
      />
    )
  } else {
    body = (
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((row) => {
          const current = isVehiclePartyCurrent(row, today)
          const window = windowLabel(row, t)
          return (
            <li key={row._id ?? `${row.role}-${row.partyId}`} className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
              <span className="flex rounded bg-tint-blue p-2 text-salis-blue">
                <Icon name={row.role === 'responsible_payer' ? 'Wallet' : row.role === 'authorized_driver' ? 'Car' : 'User'} size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-heading">{row.partyName}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {t(ROLE_LABELS[row.role])} · {t(KIND_LABELS[row.partyKind])}
                  {window ? (
                    <>
                      {' · '}
                      <span dir="ltr" className="font-mono">
                        {window}
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
              <TintBadge tint={current ? 'blue' : 'slate'} label={current ? 'Current' : row.isActive ? 'Outside its dates' : 'Inactive'} />
              {canEdit ? (
                <Button
                  variant="subtle"
                  size="sm"
                  aria-label={t('Edit role')}
                  title={t('Edit role')}
                  onClick={() => setEditing(row)}
                >
                  <Icon name="Pencil" size={13} />
                </Button>
              ) : null}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        {canAdd ? (
          <div className="flex justify-end">
            <Button variant="subtle" size="sm" onClick={() => setEditing('new')}>
              <Icon name="Plus" size={13} />
              {t('Add role')}
            </Button>
          </div>
        ) : null}
        {body}
      </div>
      {editing && vehicleId ? (
        <VehiclePartyModal
          open
          onClose={() => setEditing(null)}
          vehicleId={vehicleId}
          party={editing === 'new' ? undefined : editing}
        />
      ) : null}
    </>
  )
}

/* ──────────────────────────────────────────────────────────────── the form */

interface PartyChoice {
  value: string
  name: string
  hint?: string
}

const ACTIVE_OPTIONS: readonly FieldOption[] = [
  { value: 'yes', label: 'Active' },
  { value: 'no', label: 'Inactive' },
]

const formShape = z.object({
  role: z.string().min(1, 'Choose a role'),
  partyKind: z.string().min(1, 'Choose a party type'),
  partyId: z.string().min(1, 'Choose the party'),
  startsOn: z.string(),
  endsOn: z.string(),
  active: z.string(),
  notes: z.string(),
})

type FormValues = z.input<typeof formShape>

/** The form's strings become the contract's body: an empty date is "not
 *  recorded" (null), never today. */
function toBody(values: z.output<typeof formShape>, vehicleId: string) {
  return {
    vehicleId,
    role: values.role,
    partyKind: values.partyKind,
    partyId: values.partyId,
    startsOn: values.startsOn || null,
    endsOn: values.endsOn || null,
    isActive: values.active !== 'no',
    notes: values.notes.trim() || null,
  }
}

export function VehiclePartyModal({
  open,
  onClose,
  vehicleId,
  party,
}: {
  open: boolean
  onClose: () => void
  vehicleId: string
  /** Absent to add, present to edit. */
  party?: VehiclePartyRow
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('vehicleParties')
  const update = useUpdate('vehicleParties')
  const remove = useDelete('vehicleParties')
  const editing = Boolean(party)

  const kindOptions: FieldOption[] = (Object.keys(KIND_SOURCES) as VehiclePartyKind[])
    .filter((kind) => can(KIND_SOURCES[kind].module, 'v') || party?.partyKind === kind)
    .map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))

  const schema = useMemo(
    () =>
      formShape
        .transform((values) => toBody(values, vehicleId))
        .pipe(editing ? vehiclePartyUpdate : vehiclePartyCreate),
    [editing, vehicleId],
  )

  const form = useZodForm({
    schema,
    initial: {
      role: party?.role ?? '',
      partyKind: party?.partyKind ?? (kindOptions[0]?.value ?? ''),
      partyId: party?.partyId ?? '',
      startsOn: party?.startsOn ?? '',
      endsOn: party?.endsOn ?? '',
      active: party && !party.isActive ? 'no' : 'yes',
      notes: party?.notes ?? '',
    } satisfies FormValues,
    async onSubmit(values) {
      try {
        if (party) {
          const id = rowId(party)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: values as unknown as Partial<VehiclePartyRow> })
        } else {
          await create.mutateAsync({ input: values as unknown as Partial<VehiclePartyRow> })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: t(editing ? 'Role updated' : 'Role added') })
      onClose()
    },
  })

  const kind = (typeof form.values.partyKind === 'string' ? form.values.partyKind : '') as VehiclePartyKind | ''
  const [term, setTerm] = useState('')
  const search = useServerSearch(kind ? KIND_SOURCES[kind].collection : 'customers', term)

  /* A party id belongs to one register. Switching the type keeps the old id
   * only as a stale choice the server would answer with "Party not found", so
   * the choice and the search are cleared with it. */
  const { setValue } = form
  const previousKind = useRef(kind)
  useEffect(() => {
    if (previousKind.current === kind) return
    previousKind.current = kind
    setValue('partyId', '')
    setTerm('')
  }, [kind, setValue])

  /** Every party this form has offered, so the chosen one still shows its name
   *  after the search that found it moves on. The edited row's party is in it
   *  from the start. */
  const known = useRef(new Map<string, PartyChoice>())
  if (party && !known.current.has(party.partyId)) {
    known.current.set(party.partyId, { value: party.partyId, name: party.partyName })
  }
  const results: PartyChoice[] = kind
    ? search.rows.flatMap((row) => {
        const id = rowId(row)
        const record = row as { name?: string; phone?: string | null; code?: string }
        if (!id || !record.name) return []
        return [{ value: id, name: record.name, hint: record.phone ?? record.code }]
      })
    : []
  for (const choice of results) known.current.set(choice.value, choice)
  const chosenId = typeof form.values.partyId === 'string' ? form.values.partyId : ''
  const chosen = chosenId ? known.current.get(chosenId) : undefined
  const choices = chosen && !results.some((c) => c.value === chosen.value) ? [chosen, ...results] : results

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const handleDelete = async () => {
    const id = rowId(party)
    if (!id) return
    const agreed = await confirm({
      title: t('Remove this role?'),
      description: party?.partyName ?? '',
      icon: 'Trash2',
      confirmLabel: t('Remove'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
    } catch (cause) {
      toast.show({
        title: t('Remove failed'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return
    }
    toast.show({ title: t('Role removed'), description: party?.partyName ?? '' })
    onClose()
  }

  const busy = form.pending || remove.isPending

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Users'}
      title={t(editing ? 'Edit vehicle role' : 'Add vehicle role')}
      dismissible={!busy}
      footer={
        <>
          {editing && can('vehicles', 'd') ? (
            <Button variant="subtle" size="lg" onClick={() => void handleDelete()} disabled={busy} className={DESTRUCTIVE_BUTTON}>
              <Icon name="Trash2" size={14} />
              {t('Remove')}
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={busy}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add role')}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="role"
          label="Role"
          kind="select"
          required
          options={ROLE_ORDER.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
        />
        <Field name="partyKind" label="Party type" kind="select" required options={kindOptions} />
        <Field
          name="partyId"
          label="Party"
          kind="searchselect"
          required
          options={choices.map((choice) => ({ value: choice.value, label: choice.name, hint: choice.hint }))}
          onSearch={setTerm}
          searching={search.searching}
          placeholder={t('Search by name')}
          hint="The name is copied from the party’s own record."
        />
        <Field name="startsOn" label="From" kind="date" hint="Optional. Leave empty if not known." />
        <Field name="endsOn" label="Until" kind="date" hint="Optional. Leave empty while the role holds." />
        <Field name="active" label="Status" kind="select" required options={ACTIVE_OPTIONS} />
        <Field name="notes" label="Notes" kind="textarea" rows={2} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={busy}>
          {t(editing ? 'Save Changes' : 'Add role')}
        </button>
      </Form>
    </Modal>
  )
}

/* ───────────────────────────────────────────────── who pays, on a record */

/** Who pays for this job card or invoice, read from the vehicle's roles.
 *
 *  It does not change who the invoice is addressed to — the buyer on an
 *  invoice is part of the tax document and is set by the person raising it.
 *  When the payer differs from the customer on the record, the card says so,
 *  so the difference is seen before the invoice is issued. */
export function ResponsiblePayerCard({
  kind,
  record,
  billedTo,
}: {
  kind: 'jobs' | 'invoices'
  /** The record's ULID or business code. */
  record: string | undefined
  /** The customer name on the record, to flag a difference. */
  billedTo?: string
}) {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['responsible-payer', kind, record],
    queryFn: () => responsiblePayerApi!.forRecord(kind, record as string),
    enabled: responsiblePayerApi !== null && Boolean(record),
  })

  let value: React.ReactNode
  let sub: React.ReactNode
  if (responsiblePayerApi === null) {
    value = '—'
    sub = t('Needs the API')
  } else if (query.isLoading) {
    value = '…'
    sub = t('Loading...')
  } else if (query.isError) {
    value = '—'
    sub = query.error instanceof Error ? query.error.message : t("Couldn't load the responsible payer")
  } else if (!query.data?.payer) {
    value = '—'
    sub = t(query.data?.vehicleId ? 'The vehicle names nobody who pays' : 'No vehicle on this record')
  } else {
    const payer = query.data.payer
    value = payer.partyName
    sub = (
      <>
        {t(KIND_LABELS[payer.partyKind])} · {t(PAYER_SOURCE_LABELS[payer.source])}
        {billedTo && billedTo !== payer.partyName ? (
          <span className="mt-1 flex items-center gap-1 text-salis-orange-ink">
            <Icon name="AlertTriangle" size={12} />
            {t('Differs from the customer on this record')}
          </span>
        ) : null}
      </>
    )
  }

  return (
    <Card className="p-4">
      <p className="font-action text-[11px] font-medium text-muted">{t('Responsible payer')}</p>
      <p className="mt-1 text-sm font-semibold text-heading">{value}</p>
      <div className="mt-0.5 text-[11px] text-muted">{sub}</div>
    </Card>
  )
}
