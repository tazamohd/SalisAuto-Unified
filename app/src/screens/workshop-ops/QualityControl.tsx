import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import type { QcDecisionRow } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { Code, OPS_KEY, OpsPage, Pill, When, duration, localMonth } from './shared'

/** Quality Control (BLK-013 wave 2, pack AC, feature-map 045). Was the kit's
 *  all-zero tiles.
 *
 *  Read from the job cards' own transition trail, the audit record the QC
 *  gate writes (`GET /workshop/qc/summary`): a move out of the QC stage is a
 *  decision — into delivery is a pass, back to repair is a rework. "Right
 *  first time" is the share of jobs whose *first* QC decision in the month
 *  was a pass; "repair to sign-off" runs from a job's first move into repair
 *  to its pass. The month is the user's own calendar month. The QC gate
 *  itself — passing or sending back one job — stays on the Workshop QC screen,
 *  where the segregation-of-duties check runs. */

export function QualityControl() {
  const { t } = usePreferences()
  const period = localMonth()
  const summary = useQuery({
    queryKey: [OPS_KEY, 'qc-summary', period.from],
    queryFn: () => workshopOps!.qcSummary(period),
    enabled: workshopOps !== null,
  })

  const columns: Column<QcDecisionRow>[] = [
    { header: 'Job Card', cell: (r) => r.jobCode, code: true },
    { header: 'Vehicle', cell: (r) => r.vehicle },
    { header: 'Technician', cell: (r) => r.technician ?? <span className="text-muted">{t('Not assigned')}</span> },
    { header: 'Inspector', cell: (r) => r.inspector ?? r.inspectorRole ?? <span className="text-muted">—</span> },
    {
      header: 'Result',
      cell: (r) => (r.result === 'pass' ? <Pill tone="blue">{t('Passed')}</Pill> : <Pill tone="orange">{t('Returned to repair')}</Pill>),
    },
    { header: 'When', cell: (r) => <When value={r.at} /> },
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="ShieldCheck" title="Quality Control" subtitle="QC outcomes across jobs, technicians and branches">
        <LiveOnlyNotice endpoint="workshop/qc/summary" />
      </OpsPage>
    )
  }

  const data = summary.data
  return (
    <OpsPage icon="ShieldCheck" title="Quality Control" subtitle="QC outcomes across jobs, technicians and branches">
      {summary.isError ? (
        <Card className="p-6">
          <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Checks This Month', value: data.checks, caption: `${data.awaitingQc} ${t('awaiting QC now')}`, highlight: true },
                {
                  label: 'Passed First Time',
                  value: data.firstTimePassPct === null ? '—' : `${data.firstTimePassPct}%`,
                  caption: data.firstTimePassPct === null ? 'No first checks this month' : 'Right first time',
                  tone: 'info',
                },
                { label: 'Returned to Repair', value: data.reworks, caption: 'Failed QC', tone: 'warning' },
                {
                  label: 'Avg Turnaround',
                  value: duration(data.averageRepairToSignOffMinutes),
                  caption: 'Repair to sign-off',
                },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('Every figure is read from the job cards’ recorded stage moves this calendar month: a move from quality check to delivery is a pass, a move back to repair is a rework.')}{' '}
            <Link to="/workshop-qc" className="font-semibold text-salis-blue underline">
              {t('Pass or return a job on Workshop QC')}
            </Link>
          </SourceNote>
          <DataTable
            caption="Recent checks"
            columns={columns}
            rows={data?.recent ?? []}
            loading={summary.isLoading}
            rowKey={(r, i) => `${r.jobId}-${r.at ?? i}`}
            mobileCard={(r) => (
              <>
                <MobileCardHeader
                  title={r.vehicle}
                  trailing={r.result === 'pass' ? <Pill tone="blue">{t('Passed')}</Pill> : <Pill tone="orange">{t('Returned to repair')}</Pill>}
                />
                <MobileCardRow label={t('Job Card')}>
                  <Code>{r.jobCode}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('When')}>
                  <When value={r.at} />
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="ShieldCheck" title={t('No quality checks recorded yet')} />}
          />
        </>
      )}
    </OpsPage>
  )
}
