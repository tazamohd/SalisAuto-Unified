import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import type { EmergingTechnologyRow } from '@/data/repository'

/** Emerging Tech.
 *
 *  Reads the `emergingTechnologies` register through the repository seam, so
 *  the rows on screen are the API's, never fixtures. An empty register renders
 *  the honest empty state, not invented modules. The register is read-only
 *  through the generic router (like `branches` before 0053): rows are curated
 *  by a future administration flow, never through this screen.
 *
 *  Replaces the BLK-004 bucket-C gap state: the collection it names now
 *  exists (`server/drizzle/0078`, `emerging_technologies`). */
export function EmergingTechnologies() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const technologies = useCollection('emergingTechnologies')
  const rows = technologies.data ?? []

  const columns: Column<EmergingTechnologyRow>[] = [
    { header: 'Name', cell: (r) => r.name },
    { header: 'Category', cell: (r) => r.category ?? '' },
    { header: 'Status', cell: (r) => r.status ?? 'concept' },
    { header: 'Records', cell: (r) => String(r.recordCount ?? 0) },
  ]

  let body
  if (technologies.isLoading) {
    body = <Loading label={t('Loading technologies…')} />
  } else if (technologies.isError) {
    body = (
      <ErrorState
        title={t('Could not load technologies')}
        description={technologies.error?.message ?? ''}
        onRetry={() => void technologies.refetch()}
      />
    )
  } else {
    body = (
      <DataTable
        caption="Technologies"
        columns={columns}
        rows={[...rows]}
        rowKey={(r, i) => r._id ?? String(i)}
        empty={
          <EmptyState
            icon="Cpu"
            title={t('No technologies tracked yet')}
            description={t('Technologies appear here once they are registered.')}
          />
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.name} trailing={<span className="text-xs text-muted">{t(r.status ?? 'concept')}</span>} />
            <MobileCardRow label={t('Category')} value={r.category ?? ''} />
            <MobileCardRow label={t('Records')} value={String(r.recordCount ?? 0)} />
          </>
        )}
      />
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Cpu" title={t('Emerging Tech')} subtitle={t('Technology Overview')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Cpu" title={t('Emerging Tech')} subtitle={t('Technology Overview')} />
      {body}
    </div>
  )
}
