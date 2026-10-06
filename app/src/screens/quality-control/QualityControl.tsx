import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import type { QualityControlRow } from '@/data/repository'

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
export function QualityControl() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const checks = useCollection('qualityControl')
  const rows = checks.data ?? []
  const passed = rows.filter((row) => row.passed).length

  const columns: Column<QualityControlRow>[] = [
    {
      header: 'Job card',
      cell: (r) => (
        <span dir="ltr" translate="no" className="font-mono text-body">
          {r.jobCardId}
        </span>
      ),
    },
    { header: 'Status', cell: (r) => r.status },
    { header: 'Result', cell: (r) => (r.passed ? 'Passed' : 'Failed') },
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
              title={r.jobCardId}
              code
              trailing={<span className="text-xs text-muted">{r.passed ? t('Passed') : t('Failed')}</span>}
            />
            <MobileCardRow label={t('Status')} value={r.status} />
            <MobileCardRow label={t('Notes')} value={r.notes ?? ''} />
          </>
        )}
      />
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ShieldCheck" title={t('Quality Control')} subtitle={t('Final inspection process')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ShieldCheck" title={t('Quality Control')} subtitle={t('Final inspection process')} />
      {passed > 0 ? (
        <p className="text-[11px] text-muted">
          {t('Passed')}: {passed}/{rows.length}
        </p>
      ) : null}
      {body}
    </div>
  )
}
