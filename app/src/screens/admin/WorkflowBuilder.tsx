import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import type { WorkflowBuilderRow } from '@/data/repository'

/** Workflow Builder — the visual workflow designer.
 *
 *  Reads the `workflowBuilder` register through the repository seam: one row
 *  per defined workflow, with its status and run count as the API holds them.
 *  An empty register renders the honest empty state, not the four hardcoded
 *  fixture cards this screen carried under BLK-004. The register is read-only
 *  through the generic router (like `branches` before 0053): definitions are
 *  authored by a future designer flow, never through this screen.
 *
 *  Replaces the honest gap state: the collection it named now exists
 *  (`server/drizzle/0081`, `workflow_builder`). */
export function WorkflowBuilder() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const workflows = useCollection('workflowBuilder')
  const rows = workflows.data ?? []

  const columns: Column<WorkflowBuilderRow>[] = [
    { header: 'Title', cell: (r) => r.title },
    { header: 'Status', cell: (r) => r.status ?? 'draft' },
    { header: 'Runs', cell: (r) => String(r.runCount ?? 0) },
    { header: 'Description', cell: (r) => r.description ?? '' },
  ]

  let body
  if (workflows.isLoading) {
    body = <Loading label={t('Loading workflows…')} />
  } else if (workflows.isError) {
    body = (
      <ErrorState
        title={t('Could not load workflows')}
        description={workflows.error?.message ?? ''}
        onRetry={() => void workflows.refetch()}
      />
    )
  } else {
    body = (
      <DataTable
        caption="Workflows"
        columns={columns}
        rows={[...rows]}
        rowKey={(r, i) => r._id ?? String(i)}
        empty={
          <EmptyState
            icon="GitBranch"
            title={t('No workflows defined yet')}
            description={t('Workflows appear here once one is defined.')}
          />
        }
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.title} trailing={<span className="text-xs text-muted">{t(r.status ?? 'draft')}</span>} />
            <MobileCardRow label={t('Runs')} value={String(r.runCount ?? 0)} />
            <MobileCardRow label={t('Description')} value={r.description ?? ''} />
          </>
        )}
      />
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
      {body}
    </div>
  )
}
