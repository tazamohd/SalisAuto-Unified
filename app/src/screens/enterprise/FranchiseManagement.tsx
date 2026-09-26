import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { enterpriseReports, type BranchRollup, type BranchRollupRow } from '@/data/repository'
import { Pill, formatHalalas } from '../compliance/shared'
import { AdminPage, LiveOnlyNotice, errorMessage } from '../admin/admin-shared'

/** Franchise Management (BLK-013 wave 2, pack AH).
 *
 *  Was an honest GAP (invented franchise groups, contracts, KPIs and revenue
 *  shares until BLK-004). The model has no franchise: no franchise group, no
 *  franchise agreement, no operator, no royalty or revenue-sharing rule — SALIS
 *  is one organization with branches, and a cross-organization rollup would
 *  cross the tenancy boundary. So none of that is shown, and the screen says
 *  so.
 *
 *  What the model does support is the network rollup a franchisor looks at
 *  first: each branch's recorded job cards (and open ones), issued invoices,
 *  invoiced and collected value, and customers — `GET /enterprise/branch-rollup`,
 *  grouped in SQL over the rows the caller may see (a branch manager sees
 *  their own branch), money in halalas. Totals come from the server. */
export function FranchiseManagement() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const query = useQuery<BranchRollup>({
    queryKey: ['enterprise', 'branch-rollup'],
    queryFn: () => enterpriseReports!.branchRollup(),
    enabled: enterpriseReports !== null,
  })

  let body
  if (enterpriseReports === null) {
    body = <LiveOnlyNotice icon="Building2" title={t('The branch rollup needs the live API')} source="GET /enterprise/branch-rollup" />
  } else if (query.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading the branch network…')} /></Card>
  } else if (query.error || !query.data) {
    body = <Card className="p-6"><ErrorState title={t('Could not read the branch network')} description={errorMessage(query.error)} onRetry={() => void query.refetch()} /></Card>
  } else if (query.data.branches.length === 0) {
    body = <Card className="p-6"><EmptyState icon="Building2" title={t('No branch activity recorded')} /></Card>
  } else {
    const { branches, totals } = query.data
    body = (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard label={t('Branches')} value={String(totals.branches)} icon="Building2" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Job cards')} value={String(totals.jobCards)} icon="Wrench" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Invoiced')} value={formatHalalas(totals.invoicedHalalas)} icon="Receipt" bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
          <KpiCard label={t('Collected')} value={formatHalalas(totals.collectedHalalas)} icon="Coins" bg="var(--tint-orange)" fg="var(--salis-orange)" mono />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {branches.map((row) => (
            <BranchCard key={row.branchId ?? 'org'} row={row} />
          ))}
        </div>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="Building2" title={t('Franchise Management')} subtitle={t('Branch network rollup')}>
      <p className="m-0 flex items-start gap-2 rounded-lg border border-border bg-inset px-4 py-3 text-[12.5px] text-muted">
        <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Franchise groups, franchise agreements and revenue sharing are not recorded in this system, so none is shown. The figures below are each branch’s own recorded activity.')}
      </p>
      {body}
    </AdminPage>
  )
}

function BranchCard({ row }: { row: BranchRollupRow }) {
  const { t } = usePreferences()
  const stats: [string, string][] = [
    [t('Job cards'), String(row.jobCards)],
    [t('Open job cards'), String(row.openJobCards)],
    [t('Issued invoices'), String(row.issuedInvoices)],
    [t('Customers'), String(row.customers)],
    [t('Invoiced'), formatHalalas(row.invoicedHalalas)],
    [t('Collected'), formatHalalas(row.collectedHalalas)],
  ]
  return (
    <Card className="flex flex-col gap-3 p-4" data-branch={row.branchId ?? 'organization'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="m-0 text-[15px] font-semibold text-heading">{row.branchId ? row.name ?? row.branchId : t('Organization-level (no branch)')}</h3>
          {row.city ? <p className="m-0 text-[12px] text-muted">{row.city}</p> : null}
        </div>
        {row.isMain ? <Pill tone="blue">{t('Main branch')}</Pill> : null}
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-inset px-2 py-1.5">
            <dt className="text-muted">{label}</dt>
            <dd className="m-0 font-semibold text-heading" dir="ltr">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
