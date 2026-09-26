import { useQuery } from '@tanstack/react-query'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import type { LiveJob } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { DecisionNote } from '../compliance/shared'
import { Code, NotRecorded, OPS_KEY, OpsPage, Pill, STAGE_LABEL, StagePill, duration } from './shared'

/** Live Service Tracking (BLK-013 wave 2, pack AC, feature-map 044). Was the
 *  kit's all-zero tiles.
 *
 *  Every open job card — check-in to ready-for-delivery — with the stage it is
 *  in and how long it has been there, from the job's own transition trail
 *  (`GET /workshop/live-tracking`). Refreshed every minute while open.
 *
 *  "Behind schedule" compares a booked job's booked end with now. A booking
 *  is a wall-clock time, so that comparison needs the workshop's time zone —
 *  the organization's decision D-051 (`hr.timeZone`, set on the technician
 *  time clock). Until it is set the screen says so and shows no such figure.
 *  How many customers are watching and how many updates were sent are not
 *  recorded anywhere, so they are not shown. */

const STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const

export function LiveServiceTracking() {
  const { t } = usePreferences()
  const live = useQuery({
    queryKey: [OPS_KEY, 'live-tracking'],
    queryFn: () => workshopOps!.liveTracking(),
    enabled: workshopOps !== null,
    refetchInterval: 60_000,
  })

  const columns: Column<LiveJob>[] = [
    { header: 'Job Card', cell: (j) => j.code, code: true },
    {
      header: 'Vehicle',
      cell: (j) => (
        <span className="flex flex-col">
          <span>{j.vehicle}</span>
          <span className="text-[12px] text-muted">{j.customer}</span>
        </span>
      ),
    },
    { header: 'Stage', cell: (j) => <StagePill stage={j.stage} /> },
    {
      header: 'In Stage',
      cell: (j) => <span dir="ltr">{duration(j.minutesInStage)}</span>,
    },
    { header: 'Elapsed', cell: (j) => <span dir="ltr">{duration(j.minutesOpen)}</span> },
    {
      header: 'Booking',
      cell: (j) =>
        j.booking ? (
          <span className="flex flex-col">
            <span dir="ltr">
              {j.booking.date} {j.booking.timeLabel}
            </span>
            {j.booking.bay ? <span className="text-[12px] text-muted">{j.booking.bay}</span> : null}
          </span>
        ) : (
          <span className="text-muted">{t('Walk-in')}</span>
        ),
    },
    {
      header: 'Schedule',
      cell: (j) =>
        j.behindSchedule === true ? (
          <Pill tone="orange">{t('Past booked end')}</Pill>
        ) : j.behindSchedule === false ? (
          <Pill tone="blue">{t('On time')}</Pill>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="Radio" title="Live Service Tracking" subtitle="Every open job and how long it has been in its stage">
        <LiveOnlyNotice endpoint="workshop/live-tracking" />
      </OpsPage>
    )
  }

  const data = live.data
  return (
    <OpsPage icon="Radio" title="Live Service Tracking" subtitle="Every open job and how long it has been in its stage">
      {live.isError ? (
        <Card className="p-6">
          <ErrorState description={live.error?.message} onRetry={() => void live.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Tracked Jobs', value: data.totals.open, caption: 'Open job cards', highlight: true },
                { label: 'In Repair', value: data.totals.byStage.repair ?? 0, caption: 'Being worked on', tone: 'info' },
                {
                  label: 'Behind Schedule',
                  value: data.totals.behindSchedule ?? '—',
                  caption: data.totals.behindSchedule === null ? 'Time zone not configured' : 'Past booked end',
                  tone: 'warning',
                },
                { label: 'Awaiting QC', value: data.totals.byStage.qc ?? 0, caption: 'Quality check' },
              ]}
            />
          ) : null}
          {data && !data.timeZone.configured ? (
            <DecisionNote decision={data.timeZone.decision}>
              {t('Bookings are wall-clock times, so whether a job is past its booked end needs the workshop’s time zone. It has not been set, so no job is marked behind schedule.')}
            </DecisionNote>
          ) : null}
          {data ? (
            <div className="flex flex-wrap gap-2">
              {STAGES.map((stage) => (
                <Pill key={stage} tone="neutral">
                  {t(STAGE_LABEL[stage] ?? stage)}: <span dir="ltr">{data.totals.byStage[stage] ?? 0}</span>
                </Pill>
              ))}
            </div>
          ) : null}
          <SourceNote>
            {t('Time in stage is measured from the job’s last recorded stage move, or from when it was opened. Refreshed every minute.')}
          </SourceNote>
          <DataTable
            caption="Live jobs"
            columns={columns}
            rows={data?.jobs ?? []}
            loading={live.isLoading}
            rowKey={(j) => j.id}
            mobileCard={(j) => (
              <>
                <MobileCardHeader title={j.vehicle} trailing={<StagePill stage={j.stage} />} />
                <MobileCardRow label={t('Job Card')}>
                  <Code>{j.code}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('In Stage')}>
                  <span dir="ltr">{duration(j.minutesInStage)}</span>
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Radio" title={t('No jobs currently in progress')} />}
          />
          {data?.truncated ? <NotRecorded>{t('Showing the 200 longest-open jobs; the counts above cover all of them.')}</NotRecorded> : null}
          <NotRecorded>{t('How many customers are watching and how many updates were sent are not recorded, so they are not shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}
