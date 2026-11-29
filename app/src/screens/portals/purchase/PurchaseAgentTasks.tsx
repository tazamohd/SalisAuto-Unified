import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  procurementInsights,
  type ProcurementTaskItem,
  type ProcurementTaskKind,
  type ProcurementTasks,
} from '@/data/repository'
import { DateCell, Halalas, LiveOnlyNotice, OverdueBadge, SourceNote } from './insights'

/** Tasks (BLK-013 wave 2). Was an honest gap: there is no task table, and the
 *  design's rows — an approval "assigned by Fahad Al-Harbi" and the like — were
 *  fixtures.
 *
 *  There still is no task table, and that is the point: a procurement task is a
 *  document waiting on the procurement role. `GET /procurement/tasks` derives
 *  them from where each recorded requisition, purchase order and outgoing
 *  network request sits in its lifecycle — a draft to submit, a submission to
 *  approve, an approval to raise into an order, a draft order to approve, an
 *  order to receive, a request still waiting on quotations or holding ones to
 *  compare. A task closes the moment its document moves, with nothing to mark
 *  done, and the screen says so. Counts are the server's over every document;
 *  each group lists the most urgent fifty. */
const GROUP_ICON: Record<ProcurementTaskKind, string> = {
  submit_requisition: 'FilePen',
  approve_requisition: 'ClipboardCheck',
  raise_purchase_order: 'FilePlus',
  approve_purchase_order: 'ShieldCheck',
  receive_purchase_order: 'Truck',
  chase_quotations: 'Hourglass',
  compare_quotations: 'Scale',
}

/** Literal `t()` calls, one per kind, so the Arabic gate can see every title. */
function groupTitle(kind: ProcurementTaskKind, t: (key: string) => string): string {
  switch (kind) {
    case 'submit_requisition':
      return t('Draft requisitions to submit')
    case 'approve_requisition':
      return t('Requisitions awaiting approval')
    case 'raise_purchase_order':
      return t('Approved requisitions to raise into an order')
    case 'approve_purchase_order':
      return t('Draft purchase orders awaiting approval')
    case 'receive_purchase_order':
      return t('Purchase orders awaiting delivery')
    case 'chase_quotations':
      return t('Network requests still waiting on quotations')
    case 'compare_quotations':
      return t('Network requests with quotations to compare')
  }
}

function TaskGroup({ group }: { group: ProcurementTasks['groups'][number] }) {
  const { t } = usePreferences()
  const title = groupTitle(group.kind, t)
  const isRequest = group.kind === 'chase_quotations' || group.kind === 'compare_quotations'
  const isApproval = group.kind === 'approve_requisition' || group.kind === 'approve_purchase_order'

  const columns: Column<ProcurementTaskItem>[] = [
    { header: t('Reference'), cell: (item) => item.ref, code: true },
    {
      header: isRequest ? t('Part') : group.kind.includes('purchase_order') ? t('Supplier') : t('Requester'),
      cell: (item) => item.title,
    },
    isRequest
      ? { header: t('Quantity'), cell: (item) => item.qty ?? '—' }
      : { header: t('Amount'), cell: (item) => <Halalas value={item.amountHalalas} /> },
    { header: t('Raised'), cell: (item) => <DateCell value={item.raisedAt} /> },
    {
      header: t('Due'),
      cell: (item) => (
        <span className="inline-flex items-center gap-2">
          <DateCell value={item.dueAt} />
          {item.overdue ? <OverdueBadge /> : null}
        </span>
      ),
    },
    ...(group.kind === 'compare_quotations'
      ? [{ header: t('Pending quotations'), cell: (item: ProcurementTaskItem) => item.pendingQuotations ?? 0 }]
      : []),
    ...(isApproval
      ? [
          {
            header: t('Can you approve?'),
            cell: (item: ProcurementTaskItem) =>
              item.canAct ? (
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Yes')}</Badge>
              ) : (
                <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Needs another approver')}</Badge>
              ),
          },
        ]
      : []),
  ]

  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h2 className="m-0 flex items-center gap-2 text-[15px] font-semibold text-heading">
        {title}
        <Badge background="var(--tint-blue)" color="var(--salis-blue)">{group.count}</Badge>
      </h2>
      <DataTable
        caption="Procurement tasks"
        columns={columns}
        rows={group.items}
        rowKey={(item) => item.refId}
        empty={<EmptyState icon={GROUP_ICON[group.kind]} title={t('Nothing waiting here')} />}
        mobileCard={(item) => (
          <>
            <MobileCardHeader title={item.ref} code trailing={item.overdue ? <OverdueBadge /> : undefined} />
            <MobileCardRow label={isRequest ? t('Part') : t('Details')}>{item.title}</MobileCardRow>
            <MobileCardRow label={t('Due')}>
              <DateCell value={item.dueAt} />
            </MobileCardRow>
          </>
        )}
      />
      {group.truncated ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Showing the most urgent of these; the count above covers all of them.')}
        </p>
      ) : null}
    </section>
  )
}

export function PurchaseAgentTasks() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const tasks = useQuery({
    queryKey: ['procurement', 'tasks'],
    queryFn: () => procurementInsights!.tasks(),
    enabled: procurementInsights !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="ListChecks" title="Tasks" subtitle="Pending purchase actions" />
  ) : (
    <PageHeader icon="ListChecks" title={t('Tasks')} subtitle={t('Pending purchase actions')} />
  )

  if (procurementInsights === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <LiveOnlyNotice endpoint="procurement/tasks" />
      </div>
    )
  }
  if (tasks.isError) {
    return <ErrorState description={tasks.error?.message} onRetry={() => void tasks.refetch()} />
  }

  const data = tasks.data
  const count = (...kinds: ProcurementTaskKind[]) =>
    (data?.groups ?? []).filter((g) => kinds.includes(g.kind)).reduce((sum, g) => sum + g.count, 0)

  const kpis = data
    ? [
        { label: t('Open tasks'), value: String(data.total), icon: 'ListChecks', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('To submit or raise'), value: String(count('submit_requisition', 'raise_purchase_order')), icon: 'FilePen', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
        { label: t('Awaiting approval'), value: String(count('approve_requisition', 'approve_purchase_order')), icon: 'ShieldCheck', bg: 'var(--tint-orange)', fg: 'var(--salis-orange)' },
        { label: t('Awaiting delivery'), value: String(count('receive_purchase_order')), icon: 'Truck', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
      ]
    : []

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <SourceNote>
        {t('Tasks are derived from recorded requisitions, purchase orders and parts-network requests — there is no separate task list. A task closes by itself when its document moves on.')}
      </SourceNote>

      {tasks.isLoading || !data ? (
        <Loading label={t('Loading tasks...')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {kpis.map((k) => (
              <KpiCard key={k.label} {...k} />
            ))}
          </div>
          {!data.networkIncluded ? (
            <p className="m-0 text-[12.5px] text-muted">
              {t('Parts-network requests are not included: your role has no access to the parts network.')}
            </p>
          ) : null}
          {data.total === 0 ? (
            <Card className="p-6">
              <EmptyState icon="ListChecks" title={t('No procurement tasks')} description={t('Nothing is waiting on procurement right now.')} />
            </Card>
          ) : (
            data.groups.filter((g) => g.count > 0).map((group) => <TaskGroup key={group.kind} group={group} />)
          )}
        </>
      )}
    </div>
  )
}
