import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, useUpdate } from '@/data/useCollection'
import {
  RepositoryError,
  isLive,
  towingApi,
  type TowProviderRow,
  type TowRequestRow,
  type TowRequestStatus,
  type TowTruckRow,
  type TowingSummary,
} from '@/data/repository'
import { EndpointLabel, OpsNote, sarFromHalalas } from '../workshop/ops-notes'
import { TowActions, TowRequestForm, TowStatusBadge, type TowRequestInput } from '../workshop/towing-shared'

/** Towing Services (BLK-013) — recovery jobs and the partner tow operators who
 *  run them. Showed an honest `GapCard` naming a `towingServices` collection
 *  that did not exist; it now reads and writes `towProviders`, `towTrucks` and
 *  `towRequests` (`drizzle/0043`), with totals from `GET /towing/summary`.
 *
 *  The operator side of the same requests Towing Assistance dispatches: who
 *  the partners are, which trucks they run, and what each recovery cost, in
 *  halalas on the wire and SAR on screen. "Delayed" is an open request past
 *  the ETA a dispatcher recorded — a request with no ETA is never counted
 *  late. Writes need the API; a fixture build lists and explains. */

const TRUCK_KIND: Record<TowTruckRow['kind'], string> = {
  flatbed: 'Flatbed',
  wheel_lift: 'Wheel lift',
  heavy_duty: 'Heavy duty',
}

const TRUCK_STATUS: Record<TowTruckRow['status'], string> = {
  available: 'Available',
  busy: 'Busy',
  out_of_service: 'Out of service',
}

export function TowingServices() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canCreate = isLive && can('jobcards', 'c')
  const canEdit = isLive && can('jobcards', 'e')

  const providers = useCollection('towProviders')
  const trucks = useCollection('towTrucks')
  const requests = useCollection('towRequests')
  const createProvider = useCreate('towProviders')
  const createTruck = useCreate('towTrucks')
  const createRequest = useCreate('towRequests')
  const updateRequest = useUpdate('towRequests')
  const summary = useQuery<TowingSummary>({
    queryKey: ['towing', 'summary'],
    queryFn: () => towingApi!.summary(),
    enabled: towingApi !== null,
  })

  const [providerName, setProviderName] = useState('')
  const [providerPhone, setProviderPhone] = useState('')
  const [truckProvider, setTruckProvider] = useState('')
  const [truckPlate, setTruckPlate] = useState('')
  const [truckKind, setTruckKind] = useState<TowTruckRow['kind']>('flatbed')

  const fail = (title: string) => (cause: unknown) =>
    toast.show({
      title: t(title),
      description: cause instanceof RepositoryError ? cause.message : String(cause),
      error: true,
    })

  const refreshSummary = () => void client.invalidateQueries({ queryKey: ['towing'] })

  const addProvider = () => {
    if (!providerName.trim()) return
    createProvider.mutate(
      { input: { name: providerName.trim(), ...(providerPhone.trim() ? { phone: providerPhone.trim() } : {}) } },
      {
        onSuccess: () => {
          setProviderName('')
          setProviderPhone('')
        },
        onError: fail('Could not add the provider'),
      },
    )
  }

  const addTruck = () => {
    if (!truckProvider || !truckPlate.trim()) return
    createTruck.mutate(
      { input: { providerId: truckProvider, plate: truckPlate.trim(), kind: truckKind } },
      { onSuccess: () => setTruckPlate(''), onError: fail('Could not add the truck') },
    )
  }

  const onCreate = async (input: TowRequestInput) => {
    await createRequest.mutateAsync({ input: input as Partial<TowRequestRow> })
    refreshSummary()
  }

  const onMove = (row: TowRequestRow, status: TowRequestStatus, providerId?: string) => {
    if (!row._id) return
    updateRequest.mutate(
      { id: row._id, patch: { status, ...(providerId ? { providerId } : {}) } },
      { onSuccess: refreshSummary, onError: fail('Could not update the tow request') },
    )
  }

  const providerRows = providers.data ?? []
  const nameOf = (id: string | null) => providerRows.find((p) => p._id === id)?.name ?? null

  const kpis = summary.data
    ? [
        { label: t('Active Requests'), value: String(summary.data.active), icon: 'Truck' },
        { label: t('Completed'), value: String(summary.data.completedThisMonth), icon: 'CheckCircle' },
        { label: t('Delayed'), value: String(summary.data.delayed), icon: 'Clock' },
        { label: t('Fees This Month'), value: sarFromHalalas(summary.data.feesThisMonthHalalas), icon: 'Wallet' },
      ]
    : []

  const providerColumns: Column<TowProviderRow>[] = [
    { header: 'Operator', cell: (p) => p.name },
    { header: 'Phone', cell: (p) => p.phone || '—', code: true },
    { header: 'Trucks', cell: (p) => String((trucks.data ?? []).filter((tr) => tr.providerId === p._id).length), className: 'text-end' },
    { header: 'Status', cell: (p) => t(p.status === 'active' ? 'Active' : 'Inactive') },
  ]

  const truckColumns: Column<TowTruckRow>[] = [
    { header: 'Plate', cell: (tr) => tr.plate, code: true },
    { header: 'Operator', cell: (tr) => nameOf(tr.providerId) ?? '—' },
    { header: 'Type', cell: (tr) => t(TRUCK_KIND[tr.kind]) },
    { header: 'Status', cell: (tr) => t(TRUCK_STATUS[tr.status]) },
  ]

  const requestColumns: Column<TowRequestRow>[] = [
    { header: 'Reference', cell: (r) => r.code, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicleLabel || '—' },
    { header: 'Pickup', cell: (r) => r.pickupLocation },
    { header: 'Operator', cell: (r) => nameOf(r.providerId) ?? <span className="text-muted">{t('Unassigned')}</span> },
    { header: 'Fee', cell: (r) => (r.feeHalalas === null ? <span className="text-muted">{t('Not recorded')}</span> : sarFromHalalas(r.feeHalalas)), code: true },
    { header: 'Status', cell: (r) => <TowStatusBadge status={r.status} /> },
    ...(canEdit ? [{ header: 'Actions', cell: (r: TowRequestRow) => <TowActions row={r} providers={providerRows} onMove={onMove} /> }] : []),
  ]

  const listOf = <T,>(
    query: { isError: boolean; isLoading: boolean; error: Error | null; refetch: () => unknown; data?: readonly T[] },
    empty: { icon: string; title: string; description: string },
    render: (rows: readonly T[]) => JSX.Element,
  ) =>
    query.isError ? (
      <Card className="p-6">
        <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
      </Card>
    ) : query.isLoading ? (
      <Loading />
    ) : (query.data ?? []).length === 0 ? (
      <Card className="p-4">
        <EmptyState icon={empty.icon} title={t(empty.title)} description={t(empty.description)} />
      </Card>
    ) : (
      render(query.data ?? [])
    )

  const body = (
    <>
      {towingApi === null ? (
        <OpsNote title="Towing totals are computed by the server">
          {t('Active, completed, delayed and fee totals cover every request, which needs the API this build does not have:')}{' '}
          <EndpointLabel path="GET /towing/summary" />{' '}
          {t('New requests cannot be recorded without it either.')}
        </OpsNote>
      ) : null}
      {summary.isError ? (
        <Card className="p-6">
          <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
        </Card>
      ) : null}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
      ) : null}

      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Tow operators')}</h2>
      {canCreate ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <Input value={providerName} onChange={(e) => setProviderName(e.target.value)} placeholder={t('Operator name')} aria-label={t('Operator name')} />
          <Input value={providerPhone} onChange={(e) => setProviderPhone(e.target.value)} placeholder={t('Phone')} aria-label={t('Phone')} dir="ltr" />
          <Button size="sm" disabled={!providerName.trim()} onClick={addProvider}>
            <Icon name="Plus" size={15} />
            {t('Add operator')}
          </Button>
        </Card>
      ) : null}
      {listOf(providers, { icon: 'Building2', title: 'No tow operators yet', description: 'Partner operators appear here once they are added.' }, (rows) => (
        <DataTable
          caption="Tow operators"
          columns={providerColumns}
          rows={rows}
          rowKey={(p, i) => p._id ?? `${p.name}-${i}`}
          mobileCard={(p) => (
            <>
              <MobileCardHeader title={p.name} />
              <MobileCardRow label={t('Phone')} value={p.phone || '—'} />
              <MobileCardRow label={t('Status')} value={t(p.status === 'active' ? 'Active' : 'Inactive')} />
            </>
          )}
        />
      ))}

      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Trucks')}</h2>
      {canCreate && providerRows.length > 0 ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <Select value={truckProvider} onChange={(e) => setTruckProvider(e.target.value)} aria-label={t('Operator')}>
            <option value="">{t('Choose an operator')}</option>
            {providerRows.map((p) => (
              <option key={p._id ?? p.name} value={p._id ?? ''}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input value={truckPlate} onChange={(e) => setTruckPlate(e.target.value)} placeholder={t('Plate')} aria-label={t('Plate')} dir="ltr" />
          <Select value={truckKind} onChange={(e) => setTruckKind(e.target.value as TowTruckRow['kind'])} aria-label={t('Type')}>
            {(Object.keys(TRUCK_KIND) as TowTruckRow['kind'][]).map((kind) => (
              <option key={kind} value={kind}>
                {t(TRUCK_KIND[kind])}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={!truckProvider || !truckPlate.trim()} onClick={addTruck}>
            <Icon name="Plus" size={15} />
            {t('Add truck')}
          </Button>
        </Card>
      ) : null}
      {listOf(trucks, { icon: 'Truck', title: 'No trucks yet', description: 'Trucks appear here once an operator adds them.' }, (rows) => (
        <DataTable
          caption="Trucks"
          columns={truckColumns}
          rows={rows}
          rowKey={(tr, i) => tr._id ?? `${tr.plate}-${i}`}
          mobileCard={(tr) => (
            <>
              <MobileCardHeader title={tr.plate} code />
              <MobileCardRow label={t('Operator')} value={nameOf(tr.providerId) ?? '—'} />
              <MobileCardRow label={t('Status')} value={t(TRUCK_STATUS[tr.status])} />
            </>
          )}
        />
      ))}

      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Tow Requests')}</h2>
      {canCreate ? <TowRequestForm providers={providerRows} onCreate={onCreate} /> : null}
      {listOf(requests, { icon: 'Truck', title: 'No tow requests', description: 'Tow requests appear here once they are recorded.' }, (rows) => (
        <DataTable
          caption="Tow requests"
          columns={requestColumns}
          rows={rows}
          rowKey={(r, i) => r._id ?? `${r.code}-${i}`}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.code} code trailing={<TowStatusBadge status={r.status} />} />
              <MobileCardRow label={t('Pickup')} value={r.pickupLocation} />
              <MobileCardRow label={t('Fee')} value={r.feeHalalas === null ? t('Not recorded') : sarFromHalalas(r.feeHalalas)} />
              {canEdit ? <TowActions row={r} providers={providerRows} onMove={onMove} /> : null}
            </>
          )}
        />
      ))}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Truck" title={t('Towing Services')} subtitle={t('Recovery jobs and partner tow operators')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Truck" title={t('Towing Services')} subtitle={t('Recovery jobs and partner tow operators')} />
      {body}
    </div>
  )
}
