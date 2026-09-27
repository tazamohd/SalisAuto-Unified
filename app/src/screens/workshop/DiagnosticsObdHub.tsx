import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { diagnosticsHubApi, type DiagnosticsHubSummary, type ObdReadingRow } from '@/data/repository'
import { EndpointLabel, OpsNote, shortDateTime } from './ops-notes'

/** Diagnostics & OBD Hub (BLK-013). Was a zero-stat page promising "connected
 *  diagnostic tools and live fault codes".
 *
 *  It now sits on the OBD bridge that already exists (`integrations/obd.ts`,
 *  `routes/obd.ts`) and adds no table: the devices are `obdDevices`, the
 *  recorded readings are `obdReadings`, and `GET /diagnostics/hub-summary`
 *  counts both over the whole tenant and echoes the bridge's own status.
 *
 *  **The bridge is unconfigured by default, and the screen leads with that.**
 *  No live device is connected in any environment this has run in, so nothing
 *  here is labelled "online" or "live": a device's `status` is the last value a
 *  seed or a command wrote, not a heartbeat, and the endpoint's `onlineTracked`
 *  is false. Readings the mock bridge produced are counted and flagged apart
 *  from live ones, so a dev-environment mock scan can never read as a real
 *  one. Commands (re-scan, clear codes) stay on the OBD Diagnostics screen,
 *  which already refuses them with the bridge's 503. */

type Device = RowOf<'obdDevices'>

export function DiagnosticsObdHub() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const devices = useCollection('obdDevices')
  const readings = useCollection('obdReadings')
  const summary = useQuery<DiagnosticsHubSummary>({
    queryKey: ['diagnostics', 'hub-summary'],
    queryFn: () => diagnosticsHubApi!.summary(),
    enabled: diagnosticsHubApi !== null,
  })

  const bridge = summary.data?.bridge
  const bridgeNote =
    diagnosticsHubApi === null ? (
      <OpsNote title="Hub totals are computed by the server" icon="PlugZap">
        {t('Device and reading totals, and the bridge status, need the API this build does not have:')}{' '}
        <EndpointLabel path="GET /diagnostics/hub-summary" />
      </OpsNote>
    ) : bridge && !bridge.configured ? (
      <OpsNote title={bridge.transport === 'mock' ? 'OBD bridge: mock transport' : 'OBD bridge: not configured'} icon="PlugZap">
        {t(
          'No live scan tool is connected in this deployment. Device commands refuse until a bridge is deployed, and any reading marked mock came from the test transport, not a vehicle. Needed:',
        )}{' '}
        <EndpointLabel path={bridge.requires.join(', ')} />
      </OpsNote>
    ) : null

  const kpis = summary.data
    ? [
        { label: t('Devices'), value: String(summary.data.devices), icon: 'Cpu' },
        { label: t('Open Fault Codes'), value: String(summary.data.openCodes), icon: 'AlertTriangle' },
        { label: t('Live Readings'), value: String(summary.data.liveReadings), icon: 'Activity' },
        { label: t('Mock Readings'), value: String(summary.data.mockReadings), icon: 'Radio' },
      ]
    : []

  const deviceColumns: Column<Device>[] = [
    { header: 'Device', cell: (d) => d.id, code: true },
    { header: 'Bay', cell: (d) => d.bay || '—' },
    { header: 'Vehicle', cell: (d) => d.vehicle || '—' },
    { header: 'Plate', cell: (d) => d.plate || '—', code: true },
    { header: 'Last recorded status', cell: (d) => t(d.status) },
    { header: 'Fault Codes', cell: (d) => String(d.dtc), className: 'text-end' },
  ]

  const readingColumns: Column<ObdReadingRow>[] = [
    { header: 'Code', cell: (r) => r.dtc, code: true },
    { header: 'Device', cell: (r) => r.deviceCode || '—', code: true },
    { header: 'Severity', cell: (r) => (r.severity ? t(r.severity) : '—') },
    { header: 'State', cell: (r) => t(r.cleared ? 'Cleared' : 'Open') },
    {
      header: 'Source',
      cell: (r) =>
        r.mock ? (
          <Badge background="var(--tint-orange)" color="var(--salis-orange)">
            {t('Mock')}
          </Badge>
        ) : (
          t(r.source)
        ),
    },
    { header: 'Read', cell: (r) => shortDateTime(r.at, language) },
  ]

  const deviceTable = devices.isError ? (
    <Card className="p-6">
      <ErrorState description={devices.error?.message} onRetry={() => void devices.refetch()} />
    </Card>
  ) : devices.isLoading ? (
    <Loading />
  ) : (devices.data ?? []).length === 0 ? (
    <Card className="p-4">
      <EmptyState icon="Cpu" title={t('No diagnostic devices registered')} description={t('Devices appear here once they are registered.')} />
    </Card>
  ) : (
    <DataTable
      caption="Registered devices"
      columns={deviceColumns}
      rows={devices.data ?? []}
      rowKey={(d, index) => d._id ?? `${d.id}-${index}`}
      mobileCard={(d) => (
        <>
          <MobileCardHeader title={d.id} code trailing={<span className="font-mono text-xs text-muted">{d.dtc}</span>} />
          <MobileCardRow label={t('Vehicle')} value={d.vehicle || '—'} />
          <MobileCardRow label={t('Last recorded status')} value={t(d.status)} />
        </>
      )}
    />
  )

  const readingTable = readings.isError ? (
    <Card className="p-6">
      <ErrorState description={readings.error?.message} onRetry={() => void readings.refetch()} />
    </Card>
  ) : readings.isLoading ? (
    <Loading />
  ) : (readings.data ?? []).length === 0 ? (
    <Card className="p-4">
      <EmptyState icon="Activity" title={t('No readings recorded yet')} description={t('A reading is recorded when a scan command runs through the bridge.')} />
    </Card>
  ) : (
    <DataTable
      caption="Recorded readings"
      columns={readingColumns}
      rows={readings.data ?? []}
      rowKey={(r, index) => r._id ?? `${r.dtc}-${index}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.dtc} code trailing={r.mock ? <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Mock')}</Badge> : undefined} />
          <MobileCardRow label={t('Severity')} value={r.severity ? t(r.severity) : '—'} />
          <MobileCardRow label={t('State')} value={t(r.cleared ? 'Cleared' : 'Open')} />
        </>
      )}
    />
  )

  const summaryError = summary.isError ? (
    <Card className="p-6">
      <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
    </Card>
  ) : null

  const body = (
    <>
      {bridgeNote}
      {summaryError}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
      ) : null}
      {summary.data ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Online status is not shown: with no live bridge, nothing observes a device being connected. The status below is the last one recorded.')}
        </p>
      ) : null}
      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Registered devices')}</h2>
      {deviceTable}
      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Recorded readings')}</h2>
      {readingTable}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Cpu" title={t('Diagnostics & OBD Hub')} subtitle={t('Registered scan tools and recorded fault codes')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Cpu" title={t('Diagnostics & OBD Hub')} subtitle={t('Registered scan tools and recorded fault codes')} />
      {body}
    </div>
  )
}
