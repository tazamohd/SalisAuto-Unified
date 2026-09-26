import { useMemo, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { z } from 'zod'
import { TOW_REQUEST_TRANSITIONS } from '@contract'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { mobilityReports } from '@/data/repository'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import type { TowRequestRow, TowRequestStatus, TowingSummary } from '@/data/mobility-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import {
  MOBILITY_REPORT,
  MobilityTotalsNote,
  NotTrackedNote,
  Pill,
  Stamp,
  StatusMoves,
  useRefreshMobility,
  type Tone,
} from '../mobility/shared'

/** The tow-request register shared by Towing Assistance and Towing Services
 *  (BLK-013 wave 2, pack AD): one `towRequests` collection
 *  (`/towing/requests`), gated on `appointments`, because a tow is how a car
 *  arrives for work. A request moves `requested → dispatched → en_route →
 *  delivered`, or is cancelled before delivery, by buttons that offer only
 *  the moves `TOW_REQUEST_TRANSITIONS` allows; dispatching needs an operator
 *  from the directory. Every move is dated by the server.
 *
 *  **Nothing here is estimated.** No ETA, no live position and no price is
 *  recorded, so "delayed" and tracking are not shown, and the only timing
 *  figure — request to delivery — is measured from recorded status changes by
 *  `GET /towing/summary`. */

export const TOW_TONE: Record<TowRequestStatus, Tone> = {
  requested: 'orange',
  dispatched: 'bright',
  en_route: 'navy',
  delivered: 'blue',
  cancelled: 'neutral',
}
export const TOW_LABEL: Record<TowRequestStatus, string> = {
  requested: 'Requested',
  dispatched: 'Dispatched',
  en_route: 'En Route',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}
const TOW_MOVES: Partial<Record<TowRequestStatus, string>> = {
  en_route: 'Mark En Route',
  delivered: 'Mark Delivered',
  cancelled: 'Cancel Request',
}

function rethrow(cause: unknown): never {
  const attributed = serverFieldError(cause)
  if (attributed) throw attributed
  throw cause instanceof RepositoryError ? new Error(cause.message) : cause
}

/** The query key each towing screen reads `GET /towing/summary` under, so a
 *  write on either refreshes both. */
export const TOWING_SUMMARY_KEY = [MOBILITY_REPORT, 'towing'] as const

/** The request list both screens read, sorted newest first. */
export const TOW_REQUEST_QUERY = { pageSize: 200, sort: 'createdAt:desc' } as const

/** Minutes as `1h 05m` / `42m`. */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}

/** The headline figures, or the note naming the endpoint on a build without
 *  one. `variant` picks the design's four tiles for each screen. */
export function TowingFigures({
  variant,
  summary,
}: {
  variant: 'assistance' | 'services'
  summary: UseQueryResult<TowingSummary, Error>
}) {
  const { t } = usePreferences()
  if (mobilityReports === null) return <MobilityTotalsNote endpoint="towing/summary" />
  if (summary.isError) return <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
  const s: TowingSummary | undefined = summary.data
  if (!s) return null
  const avg =
    s.avgRequestToDeliveredMinutes === null
      ? { value: '—', caption: 'No deliveries this month' }
      : { value: formatMinutes(s.avgRequestToDeliveredMinutes), caption: 'Request to delivery, this month' }
  const stats: Stat[] =
    variant === 'assistance'
      ? [
          { label: 'Active Requests', value: s.counts.active, caption: 'In progress', highlight: true },
          { label: 'Dispatched', value: s.counts.dispatched + s.counts.enRoute, caption: `${s.counts.enRoute} ${t('en route')}`, tone: 'info' },
          { label: 'Completed Today', value: s.counts.deliveredToday, caption: 'Delivered' },
          { label: 'Avg Response', ...avg },
        ]
      : [
          { label: 'Active Requests', value: s.counts.active, caption: 'In progress', highlight: true },
          { label: 'Completed', value: s.counts.deliveredThisMonth, caption: 'This month', tone: 'info' },
          { label: 'Cancelled', value: s.counts.cancelledThisMonth, caption: 'This month', tone: 'warning' },
          { label: 'Avg Response', ...avg },
        ]
  return (
    <>
      <StatRow stats={stats} />
      <NotTrackedNote>
        {t('No ETA, live position or price is recorded for a tow, so delays and tracking are not shown. Timings come from recorded status changes.')}
      </NotTrackedNote>
    </>
  )
}

/** The request list with its lifecycle buttons. */
export function TowRequestsTable({ requests }: { requests: UseQueryResult<readonly TowRequestRow[], RepositoryError> }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [query, setQuery] = useState('')
  const [dispatching, setDispatching] = useState<TowRequestRow | null>(null)
  const mayEdit = can('appointments', 'e')

  const needle = query.trim().toLowerCase()
  const rows = useMemo(() => {
    const all = requests.data ?? []
    if (!needle) return all
    return all.filter((r) =>
      [r.code, r.customerName, r.vehicleLabel, r.plate, r.pickupLocation, r.providerName].some((v) =>
        (v ?? '').toLowerCase().includes(needle),
      ),
    )
  }, [requests.data, needle])

  if (requests.isError) {
    return <ErrorState description={requests.error?.message} onRetry={() => void requests.refetch()} />
  }

  const columns: Column<TowRequestRow>[] = [
    { header: 'Reference', cell: (r) => r.code, code: true },
    {
      header: 'Customer',
      cell: (r) => (
        <span className="flex flex-col">
          <span>{r.customerName}</span>
          {r.contactPhone ? (
            <span dir="ltr" className="text-[12px] text-muted">
              {r.contactPhone}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      header: 'Vehicle',
      cell: (r) => (
        <span className="flex flex-col">
          <span>{r.vehicleLabel}</span>
          {r.plate ? (
            <span dir="ltr" className="font-mono text-[12px] text-muted">
              {r.plate}
            </span>
          ) : null}
        </span>
      ),
    },
    { header: 'Pickup Location', cell: (r) => r.pickupLocation },
    { header: 'Destination', cell: (r) => r.destinationBranchName },
    {
      header: 'Operator',
      cell: (r) =>
        r.providerName ? (
          <span className="flex flex-col">
            <span>{r.providerName}</span>
            {r.providerRef ? (
              <span dir="ltr" className="font-mono text-[12px] text-muted">
                {r.providerRef}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    { header: 'Requested', cell: (r) => <Stamp value={r.requestedAt ?? r._createdAt} /> },
    { header: 'Status', cell: (r) => <Pill tone={TOW_TONE[r.status]}>{t(TOW_LABEL[r.status])}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: TowRequestRow) => (
              <div className="flex flex-wrap items-center gap-2">
                {r.status === 'requested' ? (
                  <Button size="sm" variant="subtle" onClick={() => setDispatching(r)} aria-label={`${t('Dispatch')}: ${r.code}`}>
                    <Icon name="Truck" size={13} />
                    {t('Dispatch')}
                  </Button>
                ) : null}
                <StatusMoves
                  collection="towRequests"
                  row={r}
                  status={r.status}
                  table={TOW_REQUEST_TRANSITIONS}
                  labels={TOW_MOVES}
                  rowLabel={r.code}
                  skip={['dispatched']}
                />
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      {dispatching ? <DispatchModal open onClose={() => setDispatching(null)} request={dispatching} /> : null}
      <div className="max-w-sm">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Reference, customer, vehicle or location')}
          aria-label={t('Search tow requests')}
          inputSize="sm"
        />
      </div>
      <DataTable
        caption="Tow requests"
        columns={columns}
        rows={rows}
        rowKey={(r, index) => rowId(r) ?? `${r.code}-${index}`}
        loading={requests.isLoading}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.customerName} trailing={<Pill tone={TOW_TONE[r.status]}>{t(TOW_LABEL[r.status])}</Pill>} />
            <MobileCardRow label={t('Reference')} value={r.code} />
            <MobileCardRow label={t('Pickup Location')} value={r.pickupLocation} />
            <MobileCardRow label={t('Operator')} value={r.providerName ?? '—'} />
          </>
        )}
        empty={
          <EmptyState
            icon="Truck"
            title={t((requests.data ?? []).length === 0 ? 'No towing requests' : 'No requests match the search')}
          />
        }
      />
    </>
  )
}

/* ------------------------------------------------------------ new request */

const requestForm = z
  .object({
    customerId: z.string(),
    contactName: z.string(),
    contactPhone: z.string(),
    vehicleId: z.string(),
    vehicleLabel: z.string(),
    plate: z.string(),
    pickupLocation: z.string(),
    destinationBranchId: z.string(),
    providerId: z.string(),
    providerRef: z.string(),
    notes: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.customerId && !v.contactName.trim()) {
      ctx.addIssue({ code: 'custom', path: ['contactName'], message: 'Name the caller, or choose the customer' })
    }
    if (!v.vehicleId && !v.vehicleLabel.trim()) {
      ctx.addIssue({ code: 'custom', path: ['vehicleLabel'], message: 'Describe the vehicle, or choose it' })
    }
    if (!v.pickupLocation.trim()) ctx.addIssue({ code: 'custom', path: ['pickupLocation'], message: 'Describe where the vehicle is' })
    if (!v.destinationBranchId) ctx.addIssue({ code: 'custom', path: ['destinationBranchId'], message: 'Choose the branch' })
  })

export function TowRequestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const create = useCreate('towRequests')
  const customers = useCollection('customers', { pageSize: 200, sort: 'name:asc' })
  const vehicles = useCollection('vehicles', { pageSize: 200 })
  const branches = useCollection('branches', { pageSize: 200 })
  const providers = useCollection('towProviders', { pageSize: 200, filter: { active: true } })

  const form = useZodForm({
    schema: requestForm,
    initial: {
      customerId: '',
      contactName: '',
      contactPhone: '',
      vehicleId: '',
      vehicleLabel: '',
      plate: '',
      pickupLocation: '',
      destinationBranchId: '',
      providerId: '',
      providerRef: '',
      notes: '',
    },
    async onSubmit(v) {
      const body: Record<string, unknown> = {
        pickupLocation: v.pickupLocation.trim(),
        destinationBranchId: v.destinationBranchId,
      }
      if (v.customerId) body.customerId = v.customerId
      else body.contactName = v.contactName.trim()
      if (v.contactPhone.trim()) body.contactPhone = v.contactPhone.trim()
      if (v.vehicleId) body.vehicleId = v.vehicleId
      else {
        body.vehicleLabel = v.vehicleLabel.trim()
        if (v.plate.trim()) body.plate = v.plate.trim()
      }
      if (v.providerId) body.providerId = v.providerId
      if (v.providerRef.trim()) body.providerRef = v.providerRef.trim()
      if (v.notes.trim()) body.notes = v.notes.trim()
      /* Names ride along for a demo build's session-local row; the server
       * reads each from its own row (customer, vehicle, branch, operator). */
      const customer = (customers.data ?? []).find((r) => rowId(r) === v.customerId)
      const vehicle = (vehicles.data ?? []).find((r) => rowId(r) === v.vehicleId)
      const branch = (branches.data ?? []).find((r) => rowId(r) === v.destinationBranchId)
      const provider = (providers.data ?? []).find((r) => rowId(r) === v.providerId)
      const display = {
        customerName: customer?.name ?? v.contactName.trim(),
        ...(vehicle ? { vehicleLabel: vehicle.make, plate: vehicle.plate } : {}),
        destinationBranchName: branch?.name ?? '',
        ...(provider ? { providerName: provider.name } : {}),
      }
      try {
        await create.mutateAsync({ input: asPatch<TowRequestRow>({ ...body, ...display, status: 'requested' }) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t('Tow request recorded') })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  const chosenCustomer = String(form.values.customerId ?? '')
  const customerOptions = (customers.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.name} · ${r.phone}` }))
    .filter((o) => o.value)
  const vehicleOptions = (vehicles.data ?? [])
    .filter((r) => !chosenCustomer || !r.customerId || r.customerId === chosenCustomer)
    .map((r) => ({ value: rowId(r) ?? '', label: `${r.plate} · ${r.make}` }))
    .filter((o) => o.value)
  const branchOptions = (branches.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: r.name }))
    .filter((o) => o.value)
  const providerOptions = (providers.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: r.name }))
    .filter((o) => o.value)

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="Truck"
      title={t('New Tow Request')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Record Request')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="customerId" label="Customer" kind="select" options={customerOptions} placeholder="Not on file" />
        {chosenCustomer ? null : <Field name="contactName" label="Caller Name" />}
        <Field name="contactPhone" label="Contact Phone" />
        <Field name="vehicleId" label="Vehicle" kind="select" options={vehicleOptions} placeholder="Not on file" />
        {form.values.vehicleId ? null : (
          <>
            <Field name="vehicleLabel" label="Vehicle Description" placeholder={t('White Toyota Camry')} />
            <Field name="plate" label="Plate" />
          </>
        )}
        <Field
          name="pickupLocation"
          label="Pickup Location"
          kind="textarea"
          required
          hint={t('As the caller describes it — a road, an exit, a landmark. No GPS position is recorded.')}
        />
        <Field name="destinationBranchId" label="Destination Branch" kind="select" required options={branchOptions} />
        <Field name="providerId" label="Tow Operator" kind="select" options={providerOptions} placeholder="Choose later" />
        <Field name="providerRef" label="Operator Reference" />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Record Request')}
        </button>
      </Form>
    </Modal>
  )
}

/* --------------------------------------------------------------- dispatch */

const dispatchForm = z
  .object({ providerId: z.string(), providerRef: z.string() })
  .superRefine((v, ctx) => {
    if (!v.providerId) ctx.addIssue({ code: 'custom', path: ['providerId'], message: 'Choose the tow operator' })
  })

function DispatchModal({ open, onClose, request }: { open: boolean; onClose: () => void; request: TowRequestRow }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshMobility()
  const update = useUpdate('towRequests')
  const providers = useCollection('towProviders', { pageSize: 200, filter: { active: true } })
  const providerOptions = (providers.data ?? [])
    .map((r) => ({ value: rowId(r) ?? '', label: r.phone ? `${r.name} · ${r.phone}` : r.name }))
    .filter((o) => o.value)

  const form = useZodForm({
    schema: dispatchForm,
    initial: { providerId: request.providerId ?? '', providerRef: request.providerRef ?? '' },
    async onSubmit(v) {
      const id = rowId(request)
      if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
      const patch: Record<string, unknown> = { status: 'dispatched', providerId: v.providerId }
      if (v.providerRef.trim()) patch.providerRef = v.providerRef.trim()
      try {
        await update.mutateAsync({ id, patch: asPatch<TowRequestRow>(patch) })
      } catch (cause) {
        rethrow(cause)
      }
      await refresh()
      toast.show({ title: t('Tow dispatched'), description: request.code })
      onClose()
    },
  })

  return (
    <Modal
      open={open}
      onClose={() => (form.pending ? undefined : onClose())}
      variant="crud"
      icon="Truck"
      title={`${t('Dispatch')} · ${request.code}`}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Dispatch')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="providerId"
          label="Tow Operator"
          kind="select"
          required
          options={providerOptions}
          hint={t('Only active operators from the directory are listed.')}
        />
        <Field name="providerRef" label="Operator Reference" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Dispatch')}
        </button>
      </Form>
    </Modal>
  )
}
