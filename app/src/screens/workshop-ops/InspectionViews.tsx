import { useQuery } from '@tanstack/react-query'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import type { ChecklistRow, VideoEstimateRow, WalkaroundRow } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Halalas, LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { Code, NotRecorded, OPS_KEY, OpsPage, Pill, When, localDay, type Tone } from './shared'

/** The three DVHC read views of pack AC (BLK-013 wave 2): Vehicle Checklist
 *  (feature-map 022), Digital Vehicle Walkaround (035) and Video Estimates
 *  (049). Each was the kit's all-zero tiles. Each reads what the digital
 *  vehicle health check already records — inspection findings, their photo
 *  and video evidence, and the estimates on the same job card — aggregated
 *  on the server. Recording a finding or a photo stays on Workshop
 *  Inspection, where the technician walks the car. */

/* =================================================== Vehicle Checklist */

/** One job card's inspection findings, read as its checklist: how many
 *  points were checked, how many passed, how many need work. A checklist is
 *  in progress while its job is still at check-in or inspection. */
export function VehicleChecklist() {
  const { t } = usePreferences()
  const today = localDay()
  const query = useQuery({
    queryKey: [OPS_KEY, 'checklists', today.from],
    queryFn: () => workshopOps!.checklists(today),
    enabled: workshopOps !== null,
  })

  const columns: Column<ChecklistRow>[] = [
    { header: 'Job Card', cell: (r) => r.jobCode, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicle },
    { header: 'Checked By', cell: (r) => r.checkedBy ?? <span className="text-muted">—</span> },
    {
      header: 'Points',
      cell: (r) => (
        <span dir="ltr">
          {r.ok + r.monitor}/{r.items}
        </span>
      ),
    },
    { header: 'Result', cell: (r) => <ChecklistResult row={r} /> },
    { header: 'When', cell: (r) => <When value={r.lastAt} /> },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="ClipboardCheck" title="Vehicle Checklist" subtitle="Standard condition checks recorded at intake">
        <LiveOnlyNotice endpoint="workshop/checklists" />
      </OpsPage>
    )
  }
  const data = query.data
  return (
    <OpsPage icon="ClipboardCheck" title="Vehicle Checklist" subtitle="Standard condition checks recorded at intake">
      {query.isError ? (
        <Card className="p-6">
          <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Checklists Today', value: data.totals.completedInPeriod, caption: 'Completed', highlight: true },
                { label: 'Passed', value: data.totals.passedInPeriod, caption: 'No findings needing work', tone: 'info' },
                { label: 'Failed Items', value: data.totals.withFailedItemsInPeriod, caption: 'Checklists needing work', tone: 'warning' },
                { label: 'In Progress', value: data.totals.inProgress, caption: 'Job still at inspection' },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('Each row is one job card’s recorded inspection points. A point marked attention, urgent or unsafe needs work; monitor counts as passed. Points are recorded on Workshop Inspection.')}
          </SourceNote>
          <DataTable
            caption="Completed checklists"
            columns={columns}
            rows={data?.rows ?? []}
            loading={query.isLoading}
            rowKey={(r) => r.jobId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.vehicle} trailing={<ChecklistResult row={r} />} />
                <MobileCardRow label={t('Job Card')}>
                  <Code>{r.jobCode}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('Points')}>
                  <span dir="ltr">
                    {r.ok + r.monitor}/{r.items}
                  </span>
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="ClipboardCheck" title={t('No checklists completed yet')} />}
          />
        </>
      )}
    </OpsPage>
  )
}

function ChecklistResult({ row }: { row: ChecklistRow }) {
  const { t } = usePreferences()
  if (row.state === 'in_progress') return <Pill tone="bright">{t('In Progress')}</Pill>
  return row.result === 'passed' ? (
    <Pill tone="blue">{t('Passed')}</Pill>
  ) : (
    <Pill tone="orange">
      <span dir="ltr">{row.failed}</span> {t('need work')}
    </Pill>
  )
}

/* ============================================ Digital Vehicle Walkaround */

/** The intake photo and video record each job card carries — its "before"
 *  evidence — with the damage its findings recorded. Whether it was shared
 *  with the customer, or reviewed, is not recorded, so neither is shown. */
export function DigitalVehicleWalkaround() {
  const { t } = usePreferences()
  const today = localDay()
  const query = useQuery({
    queryKey: [OPS_KEY, 'walkarounds', today.from],
    queryFn: () => workshopOps!.walkarounds(today),
    enabled: workshopOps !== null,
  })

  const columns: Column<WalkaroundRow>[] = [
    { header: 'Job Card', cell: (r) => r.jobCode, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicle },
    { header: 'Recorded By', cell: (r) => r.recordedBy ?? <span className="text-muted">—</span> },
    {
      header: 'Evidence',
      cell: (r) => (
        <span>
          <span dir="ltr">{r.photos}</span> {t('photos')} · <span dir="ltr">{r.videos}</span> {t('videos')}
        </span>
      ),
    },
    {
      header: 'Findings',
      cell: (r) =>
        r.damageFindings > 0 ? (
          <Pill tone="orange">
            <span dir="ltr">{r.damageFindings}</span> {t('noted')}
          </Pill>
        ) : (
          <Pill tone="blue">{t('None noted')}</Pill>
        ),
    },
    { header: 'When', cell: (r) => <When value={r.recordedAt} /> },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="Camera" title="Digital Vehicle Walkaround" subtitle="Photo and video record of vehicle condition at handover">
        <LiveOnlyNotice endpoint="workshop/walkarounds" />
      </OpsPage>
    )
  }
  const data = query.data
  return (
    <OpsPage icon="Camera" title="Digital Vehicle Walkaround" subtitle="Photo and video record of vehicle condition at handover">
      {query.isError ? (
        <Card className="p-6">
          <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Walkarounds Today', value: data.totals.inPeriod, caption: 'Recorded', highlight: true },
                { label: 'Damage Noted', value: data.totals.withDamage, caption: 'Vehicles with findings', tone: 'warning' },
                { label: 'All Walkarounds', value: data.totals.walkarounds, caption: 'On record', tone: 'info' },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('A walkaround is the intake photos and video attached to a job card’s inspection points. Damage noted counts that job’s points above OK.')}
          </SourceNote>
          <DataTable
            caption="Recent walkarounds"
            columns={columns}
            rows={data?.rows ?? []}
            loading={query.isLoading}
            rowKey={(r) => r.jobId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.vehicle} />
                <MobileCardRow label={t('Job Card')}>
                  <Code>{r.jobCode}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('Evidence')}>
                  <span dir="ltr">
                    {r.photos} / {r.videos}
                  </span>
                </MobileCardRow>
              </>
            )}
            empty={
              <EmptyState
                icon="Camera"
                title={t('No walkarounds recorded yet')}
                description={t('Walkarounds appear here as vehicles are received.')}
              />
            }
          />
          <NotRecorded>{t('Whether a walkaround was shared with the customer, or reviewed, is not recorded, so neither is shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}

/* ====================================================== Video Estimates */

const ESTIMATE_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Awaiting Response', tone: 'orange' },
  approved: { label: 'Approved', tone: 'blue' },
  rejected: { label: 'Declined', tone: 'navy' },
  expired: { label: 'Expired', tone: 'neutral' },
}

/** Estimates whose job card carries inspection video — the technician's
 *  recorded walkthrough — and where each stands. Whether the customer opened
 *  the video is not recorded, so "viewed" is not shown. */
export function VideoEstimates() {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: [OPS_KEY, 'video-estimates'],
    queryFn: () => workshopOps!.videoEstimates(),
    enabled: workshopOps !== null,
  })

  const status = (s: string) => ESTIMATE_STATUS[s] ?? { label: s, tone: 'neutral' as Tone }
  const columns: Column<VideoEstimateRow>[] = [
    { header: 'Estimate', cell: (r) => r.estimateCode, code: true },
    { header: 'Customer', cell: (r) => r.customer },
    { header: 'Vehicle', cell: (r) => r.vehicle },
    { header: 'Videos', cell: (r) => <span dir="ltr">{r.videos}</span> },
    { header: 'Total', cell: (r) => <Halalas value={r.totalHalalas} /> },
    { header: 'Status', cell: (r) => <Pill tone={status(r.status).tone}>{t(status(r.status).label)}</Pill> },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="Video" title="Video Estimates" subtitle="Estimates supported by a technician video walkthrough">
        <LiveOnlyNotice endpoint="workshop/video-estimates" />
      </OpsPage>
    )
  }
  const data = query.data
  return (
    <OpsPage icon="Video" title="Video Estimates" subtitle="Estimates supported by a technician video walkthrough">
      {query.isError ? (
        <Card className="p-6">
          <ErrorState description={query.error?.message} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Video Estimates', value: data.totals.estimates, caption: 'With a video walkthrough', highlight: true },
                { label: 'Approved', value: data.totals.approved, caption: 'By the customer', tone: 'info' },
                { label: 'Awaiting Response', value: data.totals.awaitingResponse, caption: 'Sent, no reply yet', tone: 'warning' },
                { label: 'Draft', value: data.totals.draft, caption: 'Not sent yet' },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('An estimate is listed when its job card carries at least one inspection video. Videos are recorded on Workshop Inspection.')}
          </SourceNote>
          <DataTable
            caption="Sent estimates"
            columns={columns}
            rows={data?.rows ?? []}
            loading={query.isLoading}
            rowKey={(r) => r.estimateId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.customer} trailing={<Pill tone={status(r.status).tone}>{t(status(r.status).label)}</Pill>} />
                <MobileCardRow label={t('Estimate')}>
                  <Code>{r.estimateCode}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('Total')}>
                  <Halalas value={r.totalHalalas} />
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Video" title={t('No video estimates sent yet')} />}
          />
          <NotRecorded>{t('Whether the customer watched the video is not recorded, so views are not shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}
