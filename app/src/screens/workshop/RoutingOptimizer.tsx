import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { towingApi, type RoutePlan, type RoutePlanStop } from '@/data/repository'
import { EndpointLabel, OpsNote } from './ops-notes'
import { TOW_STATUS_LABEL } from './towing-shared'

/** Routing Optimizer (BLK-013). Was a zero-stat page with "Distance Saved
 *  0 km versus manual" and a "Late Risk" count.
 *
 *  It now orders the real open tow pickups — requests not yet reached that
 *  carry coordinates — with `optimiseRoute` from `@salis/contract`, run by
 *  `GET /towing/route-plan`: great-circle distances on integer micro-degrees,
 *  an exhaustive search for small plans and nearest-neighbour plus 2-opt above
 *  that, with ties broken by request id, so the same requests always give the
 *  same route. No maps service is called.
 *
 *  **Straight-line, not road distance** — the screen says so beside the total.
 *  "Distance saved versus manual" is not shown: there is no recorded manual
 *  route to compare against. "Late risk" is not shown either: there are no
 *  service windows to be late for. Requests without coordinates are listed by
 *  name rather than silently left out. */

function km(metres: number): string {
  return `${(metres / 1000).toFixed(1)} km`
}

export function RoutingOptimizer() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [startId, setStartId] = useState('')

  const plan = useQuery<RoutePlan>({
    queryKey: ['towing', 'route-plan', startId],
    queryFn: () => towingApi!.routePlan(startId || undefined),
    enabled: towingApi !== null,
  })

  const cumulative = (index: number, stops: readonly RoutePlanStop[]) =>
    stops.slice(0, index + 1).reduce((sum, s) => sum + s.legMetres, 0)

  let content
  if (towingApi === null) {
    content = (
      <OpsNote title="Routes are planned by the server" icon="Route">
        {t('The plan is computed over every open tow request, which needs the API this build does not have:')}{' '}
        <EndpointLabel path="GET /towing/route-plan" />
      </OpsNote>
    )
  } else if (plan.isError) {
    content = (
      <Card className="p-6">
        <ErrorState description={plan.error?.message} onRetry={() => void plan.refetch()} />
      </Card>
    )
  } else if (plan.isLoading || !plan.data) {
    content = <Loading />
  } else {
    const data = plan.data
    const columns: Column<RoutePlanStop>[] = [
      { header: 'Stop', cell: (s) => String(data.stops.indexOf(s) + 1), className: 'text-end' },
      { header: 'Reference', cell: (s) => s.code, code: true },
      { header: 'Pickup', cell: (s) => s.pickupLocation },
      { header: 'Vehicle', cell: (s) => s.vehicleLabel || '—' },
      { header: 'Status', cell: (s) => t(TOW_STATUS_LABEL[s.status as keyof typeof TOW_STATUS_LABEL] ?? s.status) },
      { header: 'Leg', cell: (s) => km(s.legMetres), code: true },
      { header: 'Cumulative', cell: (s) => km(cumulative(data.stops.indexOf(s), data.stops)), code: true },
    ]
    content = (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <KpiCard label={t('Stops')} value={String(data.stops.length)} icon="MapPin" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Straight-line total')} value={km(data.totalMetres)} icon="Ruler" bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
          <KpiCard label={t('Without coordinates')} value={String(data.withoutCoordinates.length)} icon="CircleDot" bg="var(--tint-orange)" fg="var(--salis-orange)" />
        </div>
        <OpsNote title="Distances are straight-line, not road distance" icon="Ruler">
          {t(
            'Each leg is the great-circle distance between two pickups; no road network or traffic is known here, so the drive will be longer. The same open requests always produce the same order.',
          )}{' '}
          {data.method === 'exact'
            ? t('With this few stops every ordering was compared, so this is the shortest straight-line route.')
            : data.method === 'heuristic'
              ? t('With this many stops the order is found by nearest-neighbour and 2-opt improvement — short, but not proven shortest.')
              : null}
        </OpsNote>
        {data.stops.length > 1 ? (
          <div className="max-w-sm">
            <Select value={startId} onChange={(e) => setStartId(e.target.value)} aria-label={t('Start the route at')}>
              <option value="">{t('Any start (shortest overall)')}</option>
              {data.stops.map((s) => (
                <option key={s.requestId} value={s.requestId}>
                  {s.code} · {s.pickupLocation}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        {data.stops.length === 0 ? (
          <Card className="p-4">
            <EmptyState icon="Route" title={t('No pickups to route')} description={t('Open tow requests with pickup coordinates appear here in route order.')} />
          </Card>
        ) : (
          <DataTable
            caption="Optimised pickup order"
            columns={columns}
            rows={data.stops}
            rowKey={(s) => s.requestId}
            mobileCard={(s) => (
              <>
                <MobileCardHeader title={`${data.stops.indexOf(s) + 1}. ${s.code}`} code trailing={<span dir="ltr" className="font-mono text-xs text-muted">{km(s.legMetres)}</span>} />
                <MobileCardRow label={t('Pickup')} value={s.pickupLocation} />
                <MobileCardRow label={t('Cumulative')} value={km(cumulative(data.stops.indexOf(s), data.stops))} />
              </>
            )}
          />
        )}
        {data.withoutCoordinates.length > 0 ? (
          <Card className="p-4">
            <p className="m-0 text-[13px] font-semibold text-heading">{t('Not routed: no pickup coordinates')}</p>
            <ul className="mt-2 flex flex-col gap-1 text-[13px] text-body">
              {data.withoutCoordinates.map((w) => (
                <li key={w.requestId}>
                  <span dir="ltr" className="font-mono text-xs text-muted">
                    {w.code}
                  </span>{' '}
                  {w.pickupLocation}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        {data.truncated ? (
          <p className="m-0 text-[12px] text-muted">
            {t('Only the oldest')} {data.maxStops} {t('open pickups are routed; the rest wait for the next plan.')}
          </p>
        ) : null}
      </>
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Route" title={t('Routing Optimizer')} subtitle={t('Shortest straight-line order for open tow pickups')} />
        {content}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Route" title={t('Routing Optimizer')} subtitle={t('Shortest straight-line order for open tow pickups')} />
      {content}
    </div>
  )
}
