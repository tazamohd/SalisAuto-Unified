import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  vehicleHealthApi,
  type VehicleHealthBand,
  type VehicleHealthOverview,
  type VehicleHealthRow,
} from '@/data/repository'
import { EndpointLabel, OpsNote } from './ops-notes'

/** Vehicle Health Monitoring (BLK-013). Was a zero-stat page promising
 *  "continuous health scoring from connected vehicle data" and an average
 *  health percentage.
 *
 *  There is no continuous feed and no scoring model. What this system records
 *  about a vehicle's condition is its inspection findings and any OBD trouble
 *  codes a scan left uncleared, so `GET /vehicle-health` derives one **band**
 *  per vehicle from those — the worst signal present, by a rule stated on the
 *  screen (`vehicleHealthBandOf` in `@salis/contract`). A vehicle with neither
 *  is **unknown**, never "healthy".
 *
 *  Named as not measured, not zeroed: whether a service is due (no service
 *  interval exists in the schema — days since the last service are shown as a
 *  fact), continuous telemetry, and any percentage score. The band counts are
 *  the server's, over every vehicle; the list is the worst first. */

const BAND_STYLE: Record<VehicleHealthBand, { bg: string; fg: string; label: string }> = {
  critical: { bg: 'var(--salis-orange)', fg: 'white', label: 'Critical' },
  attention: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange)', label: 'Attention' },
  watch: { bg: 'var(--tint-bright)', fg: 'var(--salis-blue-bright)', label: 'Watch' },
  good: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)', label: 'Good' },
  unknown: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)', label: 'Not measured' },
}

function BandBadge({ band }: { band: VehicleHealthBand }) {
  const { t } = usePreferences()
  const style = BAND_STYLE[band]
  return (
    <Badge background={style.bg} color={style.fg} strong={band === 'critical'}>
      {t(style.label)}
    </Badge>
  )
}

export function VehicleHealthMonitoring() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const overview = useQuery<VehicleHealthOverview>({
    queryKey: ['vehicle-health'],
    queryFn: () => vehicleHealthApi!.overview(),
    enabled: vehicleHealthApi !== null,
  })

  const rows = useMemo(() => {
    const all = overview.data?.rows ?? []
    const needle = query.trim().toLowerCase()
    if (!needle) return all
    return all.filter((r) => [r.plate, r.makeModel].some((v) => v.toLowerCase().includes(needle)))
  }, [overview.data, query])

  const columns: Column<VehicleHealthRow>[] = [
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Vehicle', cell: (r) => r.makeModel },
    { header: 'Health', cell: (r) => <BandBadge band={r.band} /> },
    {
      header: 'Inspection',
      cell: (r) =>
        r.findings === 0 ? (
          <span className="text-muted">{t('Not inspected')}</span>
        ) : (
          <span>
            {r.flaggedFindings}/{r.findings} {t('flagged')}
            {r.inspectedJobCode ? (
              <span dir="ltr" className="ms-1 font-mono text-xs text-muted">
                {r.inspectedJobCode}
              </span>
            ) : null}
          </span>
        ),
    },
    { header: 'Open fault codes', cell: (r) => String(r.openDtcs), className: 'text-end' },
    {
      header: 'Days since service',
      cell: (r) => (r.daysSinceService === null ? <span className="text-muted">{t('No service recorded')}</span> : String(r.daysSinceService)),
      className: 'text-end',
    },
  ]

  const rule = (
    <OpsNote title="How the band is derived">
      {t(
        'The worst recorded signal wins: an urgent or unsafe inspection finding, or an uncleared high-severity fault code, is critical; an attention finding or any other uncleared fault code needs attention; a monitor finding is watch; an inspected vehicle with every point OK and no open code is good. Only the most recent inspection counts. A vehicle with no inspection and no scan is not measured — never counted as healthy.',
      )}
    </OpsNote>
  )

  const notMeasured = (
    <OpsNote title="Not measured here" icon="Gauge">
      {t(
        'Whether a service is due: no service interval is recorded anywhere, so days since the last service are shown as a fact, not a verdict. Continuous telemetry: fault codes come from point-in-time scans. A percentage score: averaging bands would invent a precision the inputs do not have.',
      )}
    </OpsNote>
  )

  let content
  if (vehicleHealthApi === null) {
    content = (
      <OpsNote title="Vehicle health is computed by the server">
        {t('It reads inspection findings and OBD readings across every vehicle, which needs the API this build does not have:')}{' '}
        <EndpointLabel path="GET /vehicle-health" />
      </OpsNote>
    )
  } else if (overview.isError) {
    content = (
      <Card className="p-6">
        <ErrorState description={overview.error?.message} onRetry={() => void overview.refetch()} />
      </Card>
    )
  } else if (overview.isLoading || !overview.data) {
    content = <Loading />
  } else {
    const data = overview.data
    const kpis = [
      { label: t('Vehicles'), value: String(data.vehicles), icon: 'Car' },
      { label: t('Critical'), value: String(data.byBand.critical), icon: 'AlertTriangle' },
      { label: t('Needs Attention'), value: String(data.byBand.attention + data.byBand.watch), icon: 'Wrench' },
      { label: t('Not measured'), value: String(data.byBand.unknown), icon: 'CircleDot' },
    ]
    content = (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
        {rule}
        {notMeasured}
        <div className="max-w-sm">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search vehicles')}
            aria-label={t('Search vehicles')}
          />
        </div>
        {data.vehicles === 0 ? (
          <Card className="p-4">
            <EmptyState icon="HeartPulse" title={t('No vehicles yet')} description={t('Vehicles appear here once they are registered.')} />
          </Card>
        ) : (
          <DataTable
            caption="Vehicle health"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.vehicleId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.plate} code trailing={<BandBadge band={r.band} />} />
                <MobileCardRow label={t('Vehicle')} value={r.makeModel} />
                <MobileCardRow label={t('Open fault codes')} value={String(r.openDtcs)} />
                <MobileCardRow
                  label={t('Days since service')}
                  value={r.daysSinceService === null ? t('No service recorded') : String(r.daysSinceService)}
                />
              </>
            )}
          />
        )}
        {data.truncated ? (
          <p className="m-0 text-[12px] text-muted">
            {t('The worst-first list stops at 200 vehicles; the counts above cover every vehicle.')}
          </p>
        ) : null}
      </>
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="HeartPulse" title={t('Vehicle Health Monitoring')} subtitle={t('Health from recorded inspections and fault codes')} />
        {content}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="HeartPulse" title={t('Vehicle Health Monitoring')} subtitle={t('Health from recorded inspections and fault codes')} />
      {content}
    </div>
  )
}
