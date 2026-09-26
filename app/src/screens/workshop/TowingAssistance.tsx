import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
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
  type TowRequestRow,
  type TowRequestStatus,
  type TowingSummary,
} from '@/data/repository'
import { EndpointLabel, OpsNote, shortDateTime } from './ops-notes'
import { TowActions, TowRequestForm, TowStatusBadge, type TowRequestInput } from './towing-shared'

/** Towing Assistance (BLK-013) — roadside recovery requests and their
 *  dispatch. Showed an honest `GapCard` naming a `towingAssistance` collection
 *  that did not exist; it now reads and writes the real `towRequests`
 *  collection (`drizzle/0042`), with the totals from `GET /towing/summary`.
 *
 *  The lifecycle is the server's: `WRITERS.towRequests` assigns the code,
 *  refuses a skipped or backward step with a 422, and stamps the dispatched /
 *  arrived / delivered / cancelled clocks itself, so "average response" —
 *  request to arrival — is measured, never typed. It is shown as not measured
 *  until a request has arrived. The ETA is only what a dispatcher recorded;
 *  there is no live truck tracking. Writes need the API, so a fixture build
 *  shows the rows it has and says why it cannot add any. */
export function TowingAssistance() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canCreate = isLive && can('jobcards', 'c')
  const canEdit = isLive && can('jobcards', 'e')

  const requests = useCollection('towRequests')
  const providers = useCollection('towProviders')
  const create = useCreate('towRequests')
  const update = useUpdate('towRequests')
  const summary = useQuery<TowingSummary>({
    queryKey: ['towing', 'summary'],
    queryFn: () => towingApi!.summary(),
    enabled: towingApi !== null,
  })

  const refreshSummary = () => void client.invalidateQueries({ queryKey: ['towing'] })

  const onCreate = async (input: TowRequestInput) => {
    await create.mutateAsync({ input: input as Partial<TowRequestRow> })
    refreshSummary()
  }

  const onMove = (row: TowRequestRow, status: TowRequestStatus, providerId?: string) => {
    if (!row._id) return
    update.mutate(
      { id: row._id, patch: { status, ...(providerId ? { providerId } : {}) } },
      {
        onSuccess: refreshSummary,
        onError: (cause) =>
          toast.show({
            title: t('Could not update the tow request'),
            description: cause instanceof RepositoryError ? cause.message : String(cause),
            error: true,
          }),
      },
    )
  }

  const providerRows = providers.data ?? []
  const providerName = (id: string | null) => providerRows.find((p) => p._id === id)?.name ?? null

  const kpis = summary.data
    ? [
        { label: t('Active Requests'), value: String(summary.data.active), icon: 'Truck' },
        { label: t('Dispatched'), value: String(summary.data.dispatched), icon: 'Navigation' },
        { label: t('Completed Today'), value: String(summary.data.completedToday), icon: 'CheckCircle' },
        {
          label: t('Avg Response'),
          value: summary.data.avgResponseMinutes === null ? t('Not measured yet') : `${summary.data.avgResponseMinutes} ${t('min')}`,
          icon: 'Timer',
        },
      ]
    : []

  const columns: Column<TowRequestRow>[] = [
    { header: 'Reference', cell: (r) => r.code, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicleLabel || '—' },
    { header: 'Pickup Location', cell: (r) => r.pickupLocation },
    { header: 'Operator', cell: (r) => providerName(r.providerId) ?? <span className="text-muted">{t('Unassigned')}</span> },
    { header: 'ETA', cell: (r) => shortDateTime(r.etaAt, language) },
    { header: 'Status', cell: (r) => <TowStatusBadge status={r.status} /> },
    ...(canEdit ? [{ header: 'Actions', cell: (r: TowRequestRow) => <TowActions row={r} providers={providerRows} onMove={onMove} /> }] : []),
  ]

  const rows = requests.data ?? []
  const table = requests.isError ? (
    <Card className="p-6">
      <ErrorState description={requests.error?.message} onRetry={() => void requests.refetch()} />
    </Card>
  ) : requests.isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState icon="Truck" title={t('No towing requests')} description={t('Tow requests appear here once they are recorded.')} />
    </Card>
  ) : (
    <DataTable
      caption="Tow requests"
      columns={columns}
      rows={rows}
      rowKey={(r, index) => r._id ?? `${r.code}-${index}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.code} code trailing={<TowStatusBadge status={r.status} />} />
          <MobileCardRow label={t('Pickup Location')} value={r.pickupLocation} />
          <MobileCardRow label={t('Operator')} value={providerName(r.providerId) ?? t('Unassigned')} />
          {canEdit ? <TowActions row={r} providers={providerRows} onMove={onMove} /> : null}
        </>
      )}
    />
  )

  const body = (
    <>
      {towingApi === null ? (
        <OpsNote title="Towing totals are computed by the server">
          {t('Active, completed and response-time figures cover every request, which needs the API this build does not have:')}{' '}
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
      {summary.data ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Response time runs from the request to the recorded arrival, over requests that have arrived. ETAs are what the dispatcher entered; trucks are not tracked live.')}
        </p>
      ) : null}
      {canCreate ? <TowRequestForm providers={providerRows} onCreate={onCreate} /> : null}
      {table}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Truck" title={t('Towing Assistance')} subtitle={t('Roadside recovery requests and dispatch')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Truck" title={t('Towing Assistance')} subtitle={t('Roadside recovery requests and dispatch')} />
      {body}
    </div>
  )
}
