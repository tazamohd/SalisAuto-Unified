import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import type { HubDevice } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { Code, NotRecorded, OPS_KEY, OpsPage, Pill, When, localDay } from './shared'

/** Diagnostics & OBD Hub (BLK-013 wave 2, pack AC, feature-map 037). Was the
 *  kit's all-zero tiles.
 *
 *  The OBD device register, each device's uncleared trouble codes and last
 *  reading, and the OBD bridge's configured state — all from
 *  `GET /diagnostics/hub`. Nothing here scans: a re-scan is a command to the
 *  external bridge, which answers 503 while it is not configured, and lives
 *  on OBD Diagnostics beside the device. A device's status is the one last
 *  recorded on it, not a live heartbeat, and the screen says so; an "active
 *  session" count would need the bridge and is not shown. */

export function DiagnosticsObdHub() {
  const { t } = usePreferences()
  const today = localDay()
  const hub = useQuery({
    queryKey: [OPS_KEY, 'diagnostics-hub', today.from],
    queryFn: () => workshopOps!.diagnosticsHub(today),
    enabled: workshopOps !== null,
  })

  const columns: Column<HubDevice>[] = [
    { header: 'Device', cell: (d) => d.code, code: true },
    { header: 'Bay', cell: (d) => d.bay ?? <span className="text-muted">—</span> },
    {
      header: 'Vehicle',
      cell: (d) =>
        d.vehicle ? (
          <span className="flex flex-col">
            <span>{d.vehicle}</span>
            {d.plate ? <Code>{d.plate}</Code> : null}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    { header: 'Last Recorded Status', cell: (d) => <Pill tone="neutral">{d.status}</Pill> },
    {
      header: 'Fault Codes',
      cell: (d) =>
        d.openCodes > 0 ? (
          <Pill tone="orange">
            <span dir="ltr">{d.openCodes}</span> {t('open')}
          </Pill>
        ) : (
          <Pill tone="blue">{t('None open')}</Pill>
        ),
    },
    { header: 'Last Reading', cell: (d) => <When value={d.lastReadAt} /> },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="Cpu" title="Diagnostics & OBD Hub" subtitle="Connected diagnostic tools and recorded fault codes">
        <LiveOnlyNotice endpoint="diagnostics/hub" />
      </OpsPage>
    )
  }
  const data = hub.data
  return (
    <OpsPage icon="Cpu" title="Diagnostics & OBD Hub" subtitle="Connected diagnostic tools and recorded fault codes">
      {hub.isError ? (
        <Card className="p-6">
          <ErrorState description={hub.error?.message} onRetry={() => void hub.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <>
              <StatRow
                stats={[
                  { label: 'Devices', value: data.totals.devices, caption: 'In the register', highlight: true },
                  { label: 'Open Fault Codes', value: data.totals.openCodes, caption: 'Uncleared readings', tone: 'warning' },
                  { label: 'Devices With Codes', value: data.totals.devicesWithOpenCodes, caption: 'Need attention', tone: 'info' },
                  {
                    label: 'Readings Today',
                    value: data.totals.readingsInPeriod,
                    caption: data.totals.mockReadingsInPeriod > 0 ? `${data.totals.mockReadingsInPeriod} ${t('from the mock bridge')}` : 'Recorded',
                  },
                ]}
              />
              <div className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
                <span className="flex flex-shrink-0 rounded-lg bg-tint-orange p-2 text-salis-orange">
                  <Icon name="Plug" size={16} />
                </span>
                <div className="min-w-0">
                  <p className="m-0 font-semibold text-heading">
                    {data.bridge.configured ? t('OBD bridge configured') : t('OBD bridge not configured')}
                  </p>
                  <p className="m-0 mt-0.5 text-muted">
                    {data.bridge.configured
                      ? t('Re-scans and clearing codes are sent to the connected bridge.')
                      : t('Re-scans and clearing codes are refused until the bridge is deployed, so no reading here came from a live scan today unless it says so. Requires:')}{' '}
                    {!data.bridge.configured ? (
                      <span dir="ltr" className="font-mono text-[11.5px]">
                        {data.bridge.requires.join(', ')}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
            </>
          ) : null}
          <SourceNote>
            {t('Devices and their readings are the records OBD Diagnostics keeps. A status is the one last recorded on the device, not a live connection check.')}{' '}
            <Link to="/obddiagnostics" className="font-semibold text-salis-blue underline">
              {t('Open OBD Diagnostics')}
            </Link>
          </SourceNote>
          <DataTable
            caption="Connected devices"
            columns={columns}
            rows={data?.devices ?? []}
            loading={hub.isLoading}
            rowKey={(d) => d.id}
            mobileCard={(d) => (
              <>
                <MobileCardHeader title={d.code} trailing={<Pill tone="neutral">{d.status}</Pill>} />
                <MobileCardRow label={t('Vehicle')} value={d.vehicle ?? '—'} />
                <MobileCardRow label={t('Fault Codes')} value={String(d.openCodes)} />
              </>
            )}
            empty={<EmptyState icon="Cpu" title={t('No diagnostic devices connected')} />}
          />
          <NotRecorded>{t('Live session counts need the bridge and are not recorded, so they are not shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}
