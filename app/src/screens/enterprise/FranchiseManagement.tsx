import { useId, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatSar } from '@contract'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { adminRemainderApi, type RoyaltySummary, type RoyaltyUnitSummary } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { FRANCHISE_STATUS_OPTIONS, FranchiseUnitFormModal } from './FranchiseUnitFormModal'

/** Franchise Management (BLK-013). Was an honest gap naming a
 *  `franchiseManagement` collection that did not exist. It now reads and
 *  writes `franchiseUnits` (`/franchise/units`, gated on `admin`) and reads
 *  `GET /franchise/royalty-summary`.
 *
 *  A unit **is** one of the organization's branches, operated by a franchisee
 *  under an agreement: start and end dates, a royalty rate in basis points, a
 *  fee in halalas. The royalty *due* is never typed in: the server computes it
 *  from the invoices that branch actually issued inside both the chosen range
 *  and the agreement's dates, net of discount and VAT, floored to the halala.
 *
 *  **Named as absent, not zeroed:** a prospect, or a unit whose agreement does
 *  not cover the range, shows "Not in force" rather than SAR 0; and whether a
 *  royalty or fee has been *paid* is recorded nowhere, so no outstanding
 *  balance is shown. The old fixture's network revenue, compliance score and
 *  application counts are gone, not replaced. */
type Unit = RowOf<'franchiseUnits'>

const STATUS_LABEL: Record<string, string> = Object.fromEntries(FRANCHISE_STATUS_OPTIONS.map((o) => [o.value, o.label]))
const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  prospect: ['var(--tint-neutral)', 'var(--text-muted)'],
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  suspended: ['var(--tint-orange)', 'var(--salis-orange)'],
  terminated: ['var(--tint-navy)', 'var(--salis-navy)'],
}

const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`

function monthStart(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}
function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function useRoyaltySummary(range: { from: string; to: string }) {
  return useQuery<RoyaltySummary>({
    queryKey: ['franchise', 'royalty-summary', range],
    queryFn: () => adminRemainderApi!.royaltySummary(range),
    enabled: adminRemainderApi !== null,
  })
}

function RoyaltyPanel() {
  const { t } = usePreferences()
  const ids = { from: useId(), to: useId() }
  const [range, setRange] = useState({ from: monthStart(), to: today() })
  const summary = useRoyaltySummary(range)

  if (!adminRemainderApi) {
    return (
      <Card className="flex items-start gap-3 p-4">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="Info" size={16} />
        </span>
        <p className="m-0 text-[13px] text-body">
          {t('Royalty due is computed by the server from each branch’s issued invoices, so it needs the API:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px]">franchise/royalty-summary</span>
        </p>
      </Card>
    )
  }

  const columns: Column<RoyaltyUnitSummary>[] = [
    { header: 'Unit', cell: (u) => u.code, code: true },
    { header: 'Branch', cell: (u) => u.branchName ?? '—' },
    { header: 'Royalty rate', cell: (u) => <span dir="ltr">{pct(u.royaltyRateBps)}</span> },
    { header: 'Invoices', cell: (u) => (u.invoiceCount === null ? '—' : <span dir="ltr">{u.invoiceCount}</span>) },
    {
      header: 'Invoiced revenue',
      cell: (u) => (u.revenueHalalas === null ? <span className="text-muted">{t('Not in force')}</span> : <span dir="ltr">{formatSar(u.revenueHalalas)}</span>),
    },
    {
      header: 'Royalty due',
      cell: (u) => (u.royaltyDueHalalas === null ? <span className="text-muted">{t('Not in force')}</span> : <span dir="ltr" className="font-semibold">{formatSar(u.royaltyDueHalalas)}</span>),
    },
  ]

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-[14px] font-semibold text-heading">{t('Royalty due')}</p>
          <p className="m-0 text-[12px] text-muted">{t('From issued invoices at each unit’s branch, net of discount and VAT.')}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label htmlFor={ids.from} className="flex flex-col gap-1 text-[11px] font-medium text-muted">
            {t('From')}
            <Input id={ids.from} type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} inputSize="sm" />
          </label>
          <label htmlFor={ids.to} className="flex flex-col gap-1 text-[11px] font-medium text-muted">
            {t('To')}
            <Input id={ids.to} type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} inputSize="sm" />
          </label>
        </div>
      </div>
      {summary.isLoading ? (
        <Loading />
      ) : summary.isError ? (
        <ErrorState description={(summary.error as Error | null)?.message} onRetry={() => void summary.refetch()} />
      ) : summary.data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-tint-blue px-3 py-2">
              <p className="m-0 text-[11px] text-muted">{t('Invoiced revenue')}</p>
              <p className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">{formatSar(summary.data.totals.revenueHalalas)}</p>
            </div>
            <div className="rounded-lg bg-tint-blue px-3 py-2">
              <p className="m-0 text-[11px] text-muted">{t('Royalty due')}</p>
              <p className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">{formatSar(summary.data.totals.royaltyDueHalalas)}</p>
            </div>
            <div className="rounded-lg bg-tint-blue px-3 py-2">
              <p className="m-0 text-[11px] text-muted">{t('Units in force')}</p>
              <p className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">
                {summary.data.totals.unitsWithWindow} / {summary.data.totals.units}
              </p>
            </div>
          </div>
          <DataTable
            caption="Royalty due"
            columns={columns}
            rows={summary.data.units}
            rowKey={(u) => u.code}
            mobileCard={(u) => (
              <>
                <MobileCardHeader title={u.code} code trailing={<span dir="ltr">{pct(u.royaltyRateBps)}</span>} />
                <MobileCardRow label={t('Branch')} value={u.branchName ?? '—'} />
                <MobileCardRow
                  label={t('Royalty due')}
                  value={u.royaltyDueHalalas === null ? t('Not in force') : <span dir="ltr">{formatSar(u.royaltyDueHalalas)}</span>}
                />
              </>
            )}
            empty={<EmptyState icon="Building2" title={t('No franchise units yet')} />}
          />
          <p className="m-0 text-[12px] text-muted">
            {t('Whether a royalty or fee has been paid is not recorded anywhere yet, so no outstanding balance is shown. Invoices are dated in the organization’s time zone:')}{' '}
            <span dir="ltr" className="font-mono">{summary.data.timezone}</span>
          </p>
        </>
      ) : null}
    </Card>
  )
}

export function FranchiseManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const mayCreate = can('admin', 'c')
  const mayEdit = can('admin', 'e')
  const { data, isLoading, isError, error, refetch } = usePagedCollection('franchiseUnits', { pageSize: MAX_PAGE_SIZE })
  const { data: branches = [] } = useCollection('branches', { pageSize: MAX_PAGE_SIZE })
  const rows = data?.rows ?? []
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Unit | null>(null)

  const branchName = useMemo(() => {
    const names = new Map<string, string>()
    for (const b of branches) {
      const id = rowId(b)
      if (id) names.set(id, b.name)
    }
    return (id: string) => names.get(id) ?? id
  }, [branches])

  const statusBadge = (u: Unit) => {
    const [bg, fg] = STATUS_PALETTE[u.status] ?? STATUS_PALETTE.prospect
    return <Badge background={bg} color={fg}>{t(STATUS_LABEL[u.status] ?? u.status)}</Badge>
  }

  const columns: Column<Unit>[] = [
    { header: 'Unit', cell: (u) => u.code, code: true },
    { header: 'Branch', cell: (u) => branchName(u.branchId) },
    { header: 'Franchisee', cell: (u) => u.franchiseeName },
    {
      header: 'Agreement',
      cell: (u) => (
        <span dir="ltr" className="text-muted">
          {u.agreementStart} → {u.agreementEnd ?? t('open-ended')}
        </span>
      ),
    },
    { header: 'Royalty rate', cell: (u) => <span dir="ltr">{pct(u.royaltyRateBps)}</span> },
    { header: 'Fee', cell: (u) => <span dir="ltr">{u.fee}</span> },
    { header: 'Status', cell: statusBadge },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (u: Unit) => (
              <Button size="sm" variant="subtle" onClick={() => setEditing(u)}>
                <Icon name="Pencil" size={13} />
                {t('Edit')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  const addButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New franchise unit')}
    </Button>
  ) : null

  const table = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Franchise units"
      columns={columns}
      rows={rows}
      rowKey={(u, i) => rowId(u) ?? `${u.code}-${i}`}
      loading={isLoading}
      mobileCard={(u) => (
        <>
          <MobileCardHeader title={u.franchiseeName} trailing={statusBadge(u)} />
          <MobileCardRow label={t('Branch')} value={branchName(u.branchId)} />
          <MobileCardRow label={t('Royalty rate')} value={<span dir="ltr">{pct(u.royaltyRateBps)}</span>} />
          {mayEdit ? (
            <Button size="sm" variant="subtle" onClick={() => setEditing(u)}>
              <Icon name="Pencil" size={13} />
              {t('Edit')}
            </Button>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="Building2"
          title={t('No franchise units yet')}
          description={t('Record a branch operated under a franchise agreement to track its royalty.')}
        />
      }
    />
  )

  const modals = (
    <>
      <FranchiseUnitFormModal open={creating} onClose={() => setCreating(false)} />
      <FranchiseUnitFormModal open={Boolean(editing)} onClose={() => setEditing(null)} existingRecord={editing ?? undefined} />
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Building2" title={t('Franchise Management')} subtitle={t('Franchise units and their royalty')} />
        {addButton}
        {modals}
        {table}
        <RoyaltyPanel />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="Building2" title={t('Franchise Management')} subtitle={t('Franchise units and their royalty')} />
        {addButton}
      </div>
      {modals}
      {table}
      <RoyaltyPanel />
    </div>
  )
}
