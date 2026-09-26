import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { mobilityReports } from '@/data/repository'
import type { VehicleHealthRow } from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { IsoDate, MOBILITY_REPORT, MobilityTotalsNote, NotTrackedNote, Pill } from './shared'

/** Vehicle Health Monitoring (BLK-013 wave 2, pack AD).
 *
 *  Was an empty feature-kit page promising "continuous health scoring from
 *  connected vehicle data". Nothing records a health score and no vehicle is
 *  connected continuously, so this shows what *is* recorded, per vehicle, side
 *  by side — from `GET /vehicle-health`, derived on the server over every
 *  vehicle:
 *
 *  - the findings on its most recent inspected job card, by severity;
 *  - uncleared diagnostic trouble codes read by a scan device recorded
 *    against the vehicle's plate or VIN (mock readings excluded);
 *  - fitted tires below the organization's tread thresholds (D-122/D-123);
 *  - its service history: job cards, open ones, the last one.
 *
 *  A vehicle is "flagged" when any one of those needs attention — an urgent
 *  or unsafe finding, an active code, a tire below the legal minimum — and
 *  the screen says which. No score is computed or averaged. */

export function VehicleHealthMonitoring() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const health = useQuery({
    queryKey: [MOBILITY_REPORT, 'health'],
    queryFn: () => mobilityReports!.vehicleHealth(),
    enabled: mobilityReports !== null,
  })

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const all = health.data?.rows ?? []
    if (!needle) return all
    return all.filter((r) => [r.plate, r.makeModel, r.ownerName].some((v) => (v ?? '').toLowerCase().includes(needle)))
  }, [health.data, query])

  const data = health.data
  const stats: Stat[] | null = data
    ? [
        { label: 'Vehicles', value: data.counts.vehicles, caption: 'On record', highlight: true },
        { label: 'Needs Attention', value: data.counts.flagged, caption: 'At least one recorded signal', tone: 'warning' },
        {
          label: 'Urgent Findings',
          value: data.counts.withUrgentFindings ?? '—',
          caption: 'Urgent or unsafe on the latest inspection',
          tone: 'warning',
        },
        { label: 'Active Fault Codes', value: data.counts.withActiveDtc ?? '—', caption: 'Uncleared, from a scan device', tone: 'info' },
      ]
    : null

  const inspectionCell = (r: VehicleHealthRow) => {
    const i = r.latestInspection
    if (!i) return <span className="text-muted">{t(r.jobs === null ? 'Withheld' : 'Never inspected')}</span>
    const serious = i.counts.urgent + i.counts.unsafe
    return (
      <span className="flex flex-col gap-1">
        <span className="flex flex-wrap items-center gap-1.5">
          {serious > 0 ? (
            <Pill tone="orange">
              {serious} {t('urgent or unsafe')}
            </Pill>
          ) : null}
          {i.counts.attention > 0 ? (
            <Pill tone="bright">
              {i.counts.attention} {t('need attention')}
            </Pill>
          ) : null}
          {serious === 0 && i.counts.attention === 0 ? <Pill tone="blue">{t('No urgent findings')}</Pill> : null}
        </span>
        <span dir="ltr" className="font-mono text-[12px] text-muted">
          {i.jobCardCode} · {i.recordedAt.slice(0, 10)}
        </span>
      </span>
    )
  }

  const columns: Column<VehicleHealthRow>[] = [
    {
      header: 'Vehicle',
      cell: (r) => (
        <span className="flex flex-col">
          <span>{r.makeModel}</span>
          <span dir="ltr" className="font-mono text-[12px] text-muted">
            {r.plate}
          </span>
        </span>
      ),
    },
    { header: 'Owner', cell: (r) => r.ownerName || <span className="text-muted">—</span> },
    { header: 'Latest Inspection', cell: inspectionCell },
    {
      header: 'Fault Codes',
      cell: (r) =>
        r.dtc === null ? (
          <span className="text-muted">{t('Withheld')}</span>
        ) : r.dtc.activeCodes.length > 0 ? (
          <span dir="ltr" className="font-mono text-[12.5px]">
            {r.dtc.activeCodes.join(', ')}
          </span>
        ) : (
          <span className="text-muted">{t(r.dtc.devices > 0 ? 'None active' : 'No device on record')}</span>
        ),
    },
    {
      header: 'Tires',
      cell: (r) =>
        r.tires === null ? (
          <span className="text-muted">{t('Not tracked')}</span>
        ) : (
          <span className="flex flex-wrap items-center gap-1.5">
            {r.tires.belowLegal ? (
              <Pill tone="orange">
                {r.tires.belowLegal} {t('below legal tread')}
              </Pill>
            ) : null}
            {r.tires.replaceSoon ? (
              <Pill tone="bright">
                {r.tires.replaceSoon} {t('replace soon')}
              </Pill>
            ) : null}
            {!r.tires.belowLegal && !r.tires.replaceSoon ? (
              <span className="text-muted">
                {r.tires.fitted} {t('fitted')}
                {r.tires.belowLegal === null ? ` · ${t('thresholds not configured')}` : ''}
              </span>
            ) : null}
          </span>
        ),
    },
    {
      header: 'Service History',
      cell: (r) =>
        r.jobs === null ? (
          <span className="text-muted">{t('Withheld')}</span>
        ) : (
          <span className="flex flex-col">
            <span>
              {r.jobs.total} {t('job cards')}
              {r.jobs.open > 0 ? ` · ${r.jobs.open} ${t('open')}` : ''}
            </span>
            <span className="text-[12px] text-muted">
              <IsoDate value={r.jobs.lastAt} />
            </span>
          </span>
        ),
    },
    {
      header: 'Status',
      cell: (r) => <Pill tone={r.flagged ? 'orange' : 'blue'}>{t(r.flagged ? 'Needs Attention' : 'No Flagged Signal')}</Pill>,
    },
  ]

  if (health.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={health.error?.message} onRetry={() => void health.refetch()} />
      </Card>
    )
  }

  const notes = (
    <>
      <NotTrackedNote>
        {t('No health score is computed. Each vehicle shows its recorded signals: the latest inspection findings, uncleared fault codes, tire tread against the configured thresholds, and its service history.')}
      </NotTrackedNote>
      <NotTrackedNote>
        {t('Fault codes are stored against the scan device, so a code is shown for a vehicle only when the device is recorded against its plate or VIN. Mock readings are excluded.')}
      </NotTrackedNote>
      {data && !data.workshopSignals ? (
        <NotTrackedNote>{t('Inspection, fault-code and service signals need job-card access, which this role does not hold; they are withheld, not zero.')}</NotTrackedNote>
      ) : null}
      {data && data.counts.vehicles > data.limit ? (
        <NotTrackedNote>
          {t('Showing the first')} {data.limit} {t('vehicles, flagged first; the figures above count every vehicle.')}
        </NotTrackedNote>
      ) : null}
    </>
  )

  const body =
    mobilityReports === null ? (
      <MobilityTotalsNote endpoint="vehicle-health" />
    ) : (
      <>
        {stats ? <StatRow stats={stats} /> : null}
        {notes}
        <div className="max-w-sm">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Plate, vehicle or owner')}
            aria-label={t('Search vehicles')}
            inputSize="sm"
          />
        </div>
        <DataTable
          caption="Vehicle health signals"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.vehicleId}
          loading={health.isLoading}
          mobileCard={(r) => (
            <>
              <MobileCardHeader
                title={r.makeModel}
                trailing={<Pill tone={r.flagged ? 'orange' : 'blue'}>{t(r.flagged ? 'Needs Attention' : 'No Flagged Signal')}</Pill>}
              />
              <MobileCardRow label={t('Plate')} value={r.plate} />
              <MobileCardRow label={t('Latest Inspection')}>{inspectionCell(r)}</MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="HeartPulse" title={t('No vehicles on record')} />}
        />
      </>
    )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="HeartPulse" title={t('Vehicle Health Monitoring')} subtitle={t('Recorded inspection, fault-code, tire and service signals per vehicle')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="HeartPulse" title={t('Vehicle Health Monitoring')} subtitle={t('Recorded inspection, fault-code, tire and service signals per vehicle')} />
      {body}
    </div>
  )
}
