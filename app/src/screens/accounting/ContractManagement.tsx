import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { complianceReports } from '@/data/repository'
import { usePagedCollection } from '@/data/useCollection'
import { CONTRACT_TRANSITIONS, type ContractRow, type ContractStatus } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { IsoDate, NotTrackedNote, Pill, ServerTotalsNote, TransitionActions, formatHalalas, type Tone } from '../compliance/shared'
import { CONTRACT_TYPE_OPTIONS, ContractFormModal } from './ContractFormModal'

/** Contract Management (BLK-013 wave 2, pack AF).
 *
 *  Was an honest `GapCard`. It is now the register of the workshop's
 *  agreements, `contracts` (`GET/POST/PATCH /contracts`), gated on the existing
 *  `accounting` module — the accountant drafts and edits, owner and manager
 *  read — so no cell of the RBAC matrix moves. A contract is drafted, signed
 *  (active) and then expires or is terminated, by buttons that offer only the
 *  moves `CONTRACT_TRANSITIONS` allows.
 *
 *  **Expiring is derived, from the contract's own terms.** A contract is
 *  expiring when it is active and today is inside its recorded notice period
 *  before its end date; it is "lapsed" when it is still marked active but its
 *  end date has passed. A contract with no recorded notice period is never
 *  called expiring — the server counts those separately, and nothing guesses a
 *  period for them.
 *
 *  **Not a second home for contracts that already have one.** Fleet service
 *  contracts live on each fleet account, loans and insurance policies in their
 *  own registers; this register offers none of those types, and links to the
 *  fleet one instead of copying it. The design's utilisation and SLA figures
 *  are not shown: no contract records a spending cap or a service level. */

const STATUS_TONE: Record<ContractStatus, Tone> = {
  draft: 'neutral',
  active: 'blue',
  expired: 'navy',
  terminated: 'navy',
}
const STATUS_LABEL: Record<ContractStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  expired: 'Expired',
  terminated: 'Terminated',
}
const MOVE_LABEL: Partial<Record<ContractStatus, string>> = {
  active: 'Activate',
  expired: 'Mark Expired',
  terminated: 'Terminate',
}
const TYPE_LABEL: Record<string, string> = Object.fromEntries(CONTRACT_TYPE_OPTIONS.map((o) => [o.value, o.label]))

/** One page of the register — the server's own default page size. */
const PAGE_SIZE = 25

export function ContractManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [query, setQueryText] = useState('')
  const [page, setPage] = useState(1)
  const setQuery = (value: string) => {
    setQueryText(value)
    setPage(1)
  }

  /* Searched and paged on the server, like every registry (DEF-008). This
   * screen used to take page 1 of `useCollection('contracts')` and sieve it in
   * the browser, so a contract past row 25 could be neither seen nor found by
   * searching once the register held more than one page. The server searches
   * code, title and counterparty over every row and reports the real total;
   * the table shows one page of it with a pager. */
  const listQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(query.trim() ? { q: query.trim() } : {}) }),
    [page, query],
  )
  const { data, isLoading, isError, error, refetch } = usePagedCollection('contracts', listQuery, {
    keepPrevious: true,
  })
  const rows = (data?.rows ?? []) as readonly ContractRow[]
  const matched = data?.page.total ?? rows.length
  const matchedIsLowerBound = data?.page.totalIsLowerBound ?? false
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ContractRow | null>(null)

  const mayCreate = can('accounting', 'c')
  const mayEdit = can('accounting', 'e')
  const summary = useQuery({
    queryKey: ['compliance-report', 'contracts'],
    queryFn: () => complianceReports!.contractsSummary(),
    enabled: complianceReports !== null,
  })

  const s = summary.data
  const stats: Stat[] | null = s
    ? [
        { label: 'Total Contracts', value: s.total, caption: `${s.active} ${t('active')}`, highlight: true },
        { label: 'Total Contract Value', value: formatHalalas(s.activeValueHalalas), caption: 'Active contracts' },
        { label: 'Expiring', value: s.expiring, caption: 'Inside their notice period', tone: 'warning' },
        { label: 'Lapsed', value: s.lapsed, caption: 'Past their end date, still active', tone: 'warning' },
      ]
    : null

  const columns: Column<ContractRow>[] = [
    { header: 'Code', cell: (r) => r.code ?? '—', code: true },
    { header: 'Contract', cell: (r) => r.title },
    { header: 'Counterparty', cell: (r) => r.counterpartyName },
    { header: 'Type', cell: (r) => t(TYPE_LABEL[r.contractType] ?? r.contractType) },
    { header: 'Start', cell: (r) => <IsoDate value={r.startDate} /> },
    {
      header: 'End',
      cell: (r) =>
        r.endDate ? (
          <span className="flex items-center gap-2">
            <IsoDate value={r.endDate} />
            {r.expiring ? <Pill tone="orange">{t('Expiring')}</Pill> : null}
            {r.lapsed ? <Pill tone="orange">{t('Lapsed')}</Pill> : null}
          </span>
        ) : (
          <span className="text-muted">{t('Open-ended')}</span>
        ),
    },
    {
      header: 'Value',
      cell: (r) => (
        <span dir="ltr" className="font-mono">
          {formatHalalas(r.valueHalalas ?? 0)}
        </span>
      ),
      className: 'text-end',
    },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: ContractRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <TransitionActions
                  collection="contracts"
                  row={r}
                  status={r.status}
                  table={CONTRACT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.title}
                />
                {r.status === 'draft' || r.status === 'active' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.title}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  if (isError) {
    return (
      <Card className="p-6">
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      </Card>
    )
  }

  const figures =
    complianceReports === null ? (
      <ServerTotalsNote endpoint="contracts/summary" />
    ) : stats && s ? (
      <>
        <StatRow stats={stats} />
        {s.noNoticeRecorded > 0 ? (
          <NotTrackedNote>
            {`${s.noNoticeRecorded} ${t('active contracts have no notice period recorded, so none of them can be called expiring.')}`}
          </NotTrackedNote>
        ) : null}
        <NotTrackedNote>
          {t('Utilisation and SLA compliance are not shown: no contract records a spending cap or a service level.')}
        </NotTrackedNote>
      </>
    ) : null

  const elsewhere = (
    <p className="m-0 flex flex-wrap items-center gap-1 text-[12.5px] text-muted">
      <Icon name="Info" size={14} />
      {t('Fleet service contracts are kept on each fleet account; loans and insurance policies have their own registers.')}{' '}
      <Link to="/fleet-contract" className="font-semibold text-salis-blue hover:underline">
        {t('Open Fleet Contracts')}
      </Link>
    </p>
  )

  const table = (
    <DataTable
      caption="Contracts"
      columns={columns}
      rows={[...rows]}
      rowKey={(r, index) => rowId(r) ?? `${r.title}-${index}`}
      loading={isLoading}
      pagination={
        matched > PAGE_SIZE
          ? { page, pageSize: PAGE_SIZE, total: matched, totalIsLowerBound: matchedIsLowerBound, onPageChange: setPage }
          : undefined
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.title}
            trailing={<Pill tone={STATUS_TONE[r.status] ?? 'neutral'}>{t(STATUS_LABEL[r.status] ?? r.status)}</Pill>}
          />
          <MobileCardRow label={t('Counterparty')} value={r.counterpartyName} />
          <MobileCardRow label={t('End')}>
            <IsoDate value={r.endDate} />
            {r.expiring ? <Pill tone="orange">{t('Expiring')}</Pill> : null}
          </MobileCardRow>
          {mayEdit ? (
            <MobileCardRow>
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="contracts"
                  row={r}
                  status={r.status}
                  table={CONTRACT_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.title}
                />
              </div>
            </MobileCardRow>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="FileSignature"
          title={t(query.trim() ? 'No contracts match the search' : 'No contracts recorded yet')}
          description={
            query.trim()
              ? undefined
              : t('Draft each service, supply, lease or consulting agreement with its term and notice period.')
          }
        />
      }
    />
  )

  const newButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New Contract')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Code, contract or counterparty')}
      aria-label={t('Search contracts')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {creating ? <ContractFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? <ContractFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="FileSignature" title={t('Contract Management')} subtitle={t('Track and manage service and supply contracts')} />
        {newButton}
        {modals}
        {figures}
        {elsewhere}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="FileSignature" title={t('Contract Management')} subtitle={t('Track and manage service and supply contracts')} />
        {newButton}
      </div>
      {modals}
      {figures}
      {elsewhere}
      <div className="max-w-sm">{search}</div>
      {table}
    </div>
  )
}
