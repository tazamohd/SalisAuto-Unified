import { MonoId } from '@/components/ui/MonoId'
import { StatusChip } from '@/components/ui/StatusChip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AbsentNote, OpsPage, Section, ServerTotalsNote, when } from './OpsKit'
import { opsApi, type QcCheck, type QcSummary } from './ops-api'
import { useQcSummary } from './useWorkshopOps'

/** Quality Control (F-045, MVP-15). Was a feature-kit screen whose four tiles
 *  were fixed at 0, 0%, 0 and 0h and whose table could never hold a row.
 *
 *  Every figure now comes from `GET /workshop/qc/summary`, which counts QC
 *  decisions (a move out of the `qc` stage) in one calendar month of the org's
 *  own time zone. A figure with nothing behind it is a dash with its reason, not
 *  a zero: 0% would read as "every job failed QC". On a build with no API there
 *  is no server to count, so the tiles are absent and the screen says so, as the
 *  other pack-AC screens do.
 *
 *  Turnaround is hand-over into QC to the decision — the time QC took, not the
 *  repair — and averages only decisions that have a recorded hand-over. */

/** Whole minutes → `1h 20m` / `45m`, in the reader's language and with
 *  Latin digits, like every other figure on the page. */
function duration(minutes: number, language: string): string {
  const locale = language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB'
  const unit = (value: number, name: 'hour' | 'minute') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'narrow' }).format(value)
  const whole = Math.round(minutes)
  const hours = Math.floor(whole / 60)
  const rest = whole % 60
  if (hours === 0) return unit(rest, 'minute')
  return rest === 0 ? unit(hours, 'hour') : `${unit(hours, 'hour')} ${unit(rest, 'minute')}`
}

export function QualityControl({ showRecentChecks = true }: { showRecentChecks?: boolean } = {}) {
  const { t, language } = usePreferences()
  const summary = useQcSummary()
  const data: QcSummary | undefined = summary.data

  const stats: Stat[] = data
    ? [
        { label: 'Checks This Month', value: data.checks, caption: 'Passed and returned', highlight: true, icon: 'ShieldCheck' },
        {
          label: 'Passed First Time',
          value: data.firstTimePassPercent === null ? '—' : `${data.firstTimePassPercent}%`,
          caption:
            data.firstTimePassPercent === null
              ? 'No job has had a first decision yet'
              : `${t('Right first time')}: ${data.passedFirstTime}/${data.firstDecisions}`,
          tone: 'info',
          icon: 'Target',
        },
        {
          label: 'Returned to Repair',
          value: data.returned,
          caption: 'Failed QC',
          tone: data.returned > 0 ? 'warning' : undefined,
          icon: 'RotateCcw',
        },
        {
          label: 'Avg Turnaround',
          value: data.avgTurnaroundMinutes === null ? '—' : duration(data.avgTurnaroundMinutes, language),
          caption: data.avgTurnaroundMinutes === null ? 'No hand-over recorded yet' : 'Hand-over to decision',
          icon: 'Clock',
        },
      ]
    : []

  const resultBadge = (row: QcCheck) =>
    /* Finished is solid blue, a return is attention — told apart by the word
     * as much as the fill (MASTER §2). */
    row.result === 'passed' ? (
      <StatusChip tone="done">{t('Passed')}</StatusChip>
    ) : (
      <StatusChip tone="attention">{t('Returned')}</StatusChip>
    )
  const unknown = <span className="text-muted">{t('Unknown')}</span>
  const unassigned = <span className="text-muted">{t('Unassigned')}</span>
  const turnaround = (row: QcCheck) =>
    row.turnaroundMinutes === null ? '—' : duration(row.turnaroundMinutes, language)

  const columns: Column<QcCheck>[] = [
    {
      header: 'Job Card',
      cell: (row) => <MonoId id={row.jobCode} to={`/job-card-detail?id=${encodeURIComponent(row.jobCode)}`} />,
    },
    { header: 'Vehicle', cell: (row) => row.vehicle },
    { header: 'Technician', cell: (row) => row.technician?.name ?? unassigned },
    { header: 'Inspector', cell: (row) => row.inspector?.name ?? unknown },
    { header: 'Result', cell: resultBadge },
    { header: 'Turnaround', cell: turnaround },
    { header: 'When', cell: (row) => when(row.decidedAt, language) },
  ]

  return (
    <OpsPage
      icon="ShieldCheck"
      title={t('Quality Control')}
      subtitle={t('QC outcomes across jobs, technicians and branches')}
    >
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/qc/summary" /> : null}
      {stats.length > 0 ? <StatRow stats={stats} /> : null}
      {!showRecentChecks && summary.isError ? (
        <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
      ) : null}
      {data ? (
        <AbsentNote>
          {`${t('Month')}: ${data.period.month} (${data.period.timeZone}). ${t('Awaiting QC now')}: ${data.awaitingQc}. `}
          {t('Turnaround runs from hand-over into QC to the decision, not from the repair.')}
        </AbsentNote>
      ) : null}

      {showRecentChecks ? (
        <Section title={t('Recent Checks')}>
          {summary.isError ? (
            <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
          ) : (
            <DataTable
              caption="Recent quality checks"
              columns={columns}
              rows={data?.recent ?? []}
              loading={summary.isLoading}
              rowKey={(row) => row.id}
              empty={
                opsApi === null ? (
                  <EmptyState
                    icon="ShieldCheck"
                    title={t('Quality checks are read from the server')}
                    description={t('This build has no API, so no check is shown or counted.')}
                  />
                ) : (
                  <EmptyState
                    icon="ShieldCheck"
                    title={t('No quality checks recorded yet')}
                    description={t('A check appears here when a job leaves the QC stage.')}
                  />
                )
              }
              mobileCard={(row) => (
                <>
                  <MobileCardHeader title={row.jobCode} code trailing={resultBadge(row)} />
                  <MobileCardRow label={t('Vehicle')} value={row.vehicle} />
                  <MobileCardRow label={t('Technician')} value={row.technician?.name ?? t('Unassigned')} />
                  <MobileCardRow label={t('Inspector')} value={row.inspector?.name ?? t('Unknown')} />
                  <MobileCardRow label={t('Turnaround')} value={turnaround(row)} />
                  <MobileCardRow label={t('When')} value={when(row.decidedAt, language)} />
                </>
              )}
            />
          )}
        </Section>
      ) : null}
    </OpsPage>
  )
}
