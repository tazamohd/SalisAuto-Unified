import { useState } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePagedCollection } from '@/data/useCollection'
import { useJobCardCode } from '@/data/useRecordLabel'
import type { QualityControlRow } from '@/data/repository'
import { Section } from '../workshop-ops/OpsKit'
import { opsApi } from '../workshop-ops/ops-api'
import { QualityControl as QualityControlSummary } from '../workshop-ops/QualityControl'

const PAGE_SIZE = 25

/** Quality Control.
 *
 *  Final inspection before vehicle delivery, read from the `qualityControl`
 *  register through the repository seam — one row per inspected job card, as
 *  the API holds it. An empty register renders the honest empty state, not
 *  an invented pass rate. The register is read-only through the generic
 *  router (like `branches` before 0053): inspections are recorded by a future
 *  QC flow, never through this screen.
 *
 *  Replaces the feature-kit rendering: the collection it names now exists
 *  (`server/drizzle/0080`, `quality_control`).
 *
 *  Purpose: Final inspection process before vehicle delivery. */
function QualityControlRegister({ showHeader = true }: { showHeader?: boolean }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const checks = usePagedCollection('qualityControl', { page, pageSize: PAGE_SIZE }, { keepPrevious: true })
  const rows = checks.data?.rows ?? []
  const jobCode = useJobCardCode()
  const statusLabel = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending': return t('Pending')
      case 'passed': return t('Passed')
      case 'failed': return t('Failed')
      default: return t(status)
    }
  }
  /** Pass/fail is only an answer once the inspection has happened. A pending row
   *  defaults `passed` to false, so reading the boolean alone reported every
   *  not-yet-inspected check as "Failed". Show the outcome only for a terminal
   *  status; pending (or any non-terminal state) renders a neutral dash. */
  const resultLabel = (r: QualityControlRow) => {
    const s = r.status.toLowerCase()
    if (s === 'passed' || s === 'failed') return t(r.passed ? 'Passed' : 'Failed')
    return '—'
  }

  /** Pending is not started (neutral), passed is finished (blue), failed needs
   *  attention (orange) — and the chip always carries the word. */
  const statusTone = (status: string): StatusTone => {
    const s = status.toLowerCase()
    return s === 'passed' ? 'done' : s === 'failed' ? 'attention' : 'neutral'
  }

  const columns: Column<QualityControlRow>[] = [
    {
      header: 'Job card',
      cell: (r) => <MonoId id={jobCode(r.jobCardId)} />,
    },
    {
      header: 'Status',
      cell: (r) => <StatusChip tone={statusTone(r.status)}>{statusLabel(r.status)}</StatusChip>,
    },
    { header: 'Result', cell: (r) => resultLabel(r) },
    { header: 'Notes', cell: (r) => r.notes ?? '' },
  ]

  let body
  if (checks.isLoading) {
    body = <Loading label={t('Loading quality checks…')} />
  } else if (checks.isError) {
    body = (
      <ErrorState
        title={t('Could not load quality checks')}
        description={checks.error?.message ?? ''}
        onRetry={() => void checks.refetch()}
      />
    )
  } else {
    body = (
      <DataTable
        caption="Quality checks"
        columns={columns}
        rows={[...rows]}
        rowKey={(r, i) => r._id ?? String(i)}
        pagination={
          checks.data && checks.data.page.total > checks.data.page.pageSize
            ? {
                page: checks.data.page.page,
                pageSize: checks.data.page.pageSize,
                total: checks.data.page.total,
                totalIsLowerBound: checks.data.page.totalIsLowerBound,
                onPageChange: setPage,
              }
            : undefined
        }
        empty={
          <EmptyState
            icon="ShieldCheck"
            title={t('No quality checks recorded yet')}
            description={t('Checks appear here once an inspection is recorded.')}
          />
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader
              title={jobCode(r.jobCardId)}
              code
              trailing={<span className="text-xs text-muted">{resultLabel(r)}</span>}
            />
            <MobileCardRow label={t('Status')}>
              <StatusChip tone={statusTone(r.status)}>{statusLabel(r.status)}</StatusChip>
            </MobileCardRow>
            <MobileCardRow label={t('Notes')} value={r.notes ?? ''} />
          </>
        )}
      />
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {showHeader ? <MobilePageHeader icon="ShieldCheck" title={t('Quality Control')} subtitle={t('Final inspection process')} /> : null}
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {showHeader ? <PageHeader title="Quality Control" titleEn="Quality Control" subtitle="Final inspection process" /> : null}
      {body}
    </div>
  )
}

export function QualityControl() {
  const { t } = usePreferences()
  if (opsApi === null) return <QualityControlRegister />

  return (
    <>
      <QualityControlSummary showRecentChecks={false} />
      <Section title={t('Inspection Register')}>
        <QualityControlRegister showHeader={false} />
      </Section>
    </>
  )
}
