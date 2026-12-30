// Design: project/workshop-flow/Approvals.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { BoardPage } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatHalalas, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { APPROVALS_POLL_MS } from '@/components/shell/Topbar'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys, type RowOf } from '@/data/useCollection'
import { canApprove, approvalLimit, canScreen } from '@/data/rbac'
import { estimateMayApprove, estimateMayReject } from './estimate-eligibility'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { approvals, type ApprovalQueue } from '@/data/repository'
import { bilingualReason } from '@/lib/refusal-text'
import { approveQueueItem, rejectQueueItem, transitionFailureMessage } from './api'
import { ApprovalRow, ApprovalRules, PairedLabel, type Decision, type InboxItem } from './approval-inbox-parts'

type Estimate = RowOf<'estimates'> & { _id?: string; totalHalalas?: number }

/** One filter on the queue, as the board groups it: everything, the documents
 *  that move money, or the ones that move people. `overLimit` is offered only
 *  while something is above the caller's ceiling. */
type Filter = 'all' | 'money' | 'operations' | 'overLimit'

/** The kinds that move people or parts rather than money. */
const OPERATIONAL: ReadonlySet<InboxItem['kind']> = new Set(['leave_request', 'part_request'])

const MATCHES: Record<Filter, (item: InboxItem) => boolean> = {
  all: () => true,
  money: (item) => !OPERATIONAL.has(item.kind),
  operations: (item) => OPERATIONAL.has(item.kind),
  overLimit: (item) => !item.withinCeiling,
}

/** What each kind's own screens read, so a decision made here is not still
 *  pending there. */
const READ_BY: Record<InboxItem['kind'], readonly (readonly unknown[])[]> = {
  estimate: [queryKeys.all('estimates')],
  requisition: [queryKeys.all('requisitions'), ['procurement-requisitions']],
  purchase_order: [queryKeys.all('purchaseOrders'), ['procurement-purchase-orders']],
  insurance_claim: [queryKeys.all('insuranceClaims'), ['insurance', 'claims']],
  expense: [queryKeys.all('expenses'), ['expenses-summary']],
  part_request: [['part-requests']],
  leave_request: [queryKeys.all('leaveRequests')],
  contract_version: [queryKeys.all('fleets'), ['fleet-versions'], ['fleet-metrics']],
}

/** The queue with this visit's decisions left in place. A decision covers its
 *  live row until the queue is read again; a document that is back in the queue
 *  since (sent again, or on the next step of its chain) is shown as waiting. */
function withDecisions(queue: readonly InboxItem[], decisions: readonly Decision[]) {
  const same = (a: InboxItem, b: InboxItem) =>
    a.key === b.key && a.version === b.version && a.workflow?.stepNumber === b.workflow?.stepNumber
  const rows: { item: InboxItem; decision?: Decision }[] = queue.map((item) => ({
    item,
    decision: decisions.find((d) => same(d.item, item)),
  }))
  const gone = decisions.filter((d) => !queue.some((item) => item.key === d.item.key))
  for (const decision of [...gone].sort((a, b) => a.index - b.index)) {
    rows.splice(Math.min(decision.index, rows.length), 0, { item: decision.item, decision })
  }
  return rows
}

const LINK_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-[14px] font-semibold text-heading no-underline hover:border-salis-blue'

/** The approval inbox — everything waiting on the signer's authority, ported
 *  from the workshop-flow board `Approvals{,.Mobile}.dc.html`.
 *
 *  The board's «Waiting on you» card is the queue: a filter rail, then one row
 *  per document with its kind, party, facts and amount, why it needs approval,
 *  the raiser's note and, for a row the caller may decide, Approve and a Reject
 *  that needs a written reason (the server requires one; the reason typed here
 *  is the one sent). A decided row stays in place and says what was decided.
 *  `GET /approvals` aggregates eight sources — estimates, requisitions, purchase
 *  orders, insurance claims, expenses, part requests, leave requests and fleet
 *  contract revisions —
 *  each row naming the endpoint that decides it. The server decides which
 *  sources a caller gets, so this screen renders whatever came back.
 *
 *  What the board draws and this screen does NOT:
 *  - the rules list (a 5 % discount, a purchase order over 10,000, a stock
 *    adjustment, a refund after close) and the «Suggestion only» note: they are
 *    fixtures. No per-tenant approval rule or discount request exists on the
 *    server, and the suggestion has no source. The rules card shows what is
 *    true instead: the caller's own ceiling and the two controls the server
 *    enforces. «Edit rules» opens the roles screen for a role that may open it.
 *  - the board's discount, stock-adjustment and refund rows: those actions
 *    take effect at once and have no approval step, so nothing waits.
 *  - «the requester was told» on a decided row: no decision here notifies.
 *  Payroll runs and journal entries are absent too: posting a payroll run is
 *  gated on `hr:e` as an edit, not on a ceiling, and journal entries are
 *  written by the business event that caused them.
 *
 *  The approve button is gated with `canApprove(role, amount, 'estimates')`,
 *  which answers *both* questions the server asks: does the role hold
 *  `estimates:a`, and is the amount within its ceiling. An over-ceiling item
 *  shows "Escalate", disabled, rather than a button that would 403, and the
 *  reason it is unavailable is written on the row, not only in a tooltip.
 *
 *  Segregation of duties is enforced by the server over the estimate's
 *  submitter (`requireDifferentApprover`). The client cannot preflight it in the
 *  fixture build, so the rules card states the control is
 *  server-side. */
export function ApprovalInbox() {
  const { t, rtl } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [reasons, setReasons] = useState<Readonly<Record<string, string>>>({})
  const [decisions, setDecisions] = useState<readonly Decision[]>([])

  const clientCeiling = approvalLimit(role)

  /* Live: the unified queue the server computes, whose rows carry the caller's
   * standing so this inbox and the approval engine cannot disagree (F-029).
   * Fixture: the accessor is null, the query never runs, and the estimates
   * collection below is the honest fallback. */
  const live = useQuery<ApprovalQueue>({
    queryKey: ['approvals', 'queue'],
    queryFn: () => approvals!.list(),
    enabled: Boolean(approvals),
    retry: false,
    /* The same key the shell's badge polls, on the same interval: one read
     * serves the badge and this inbox, and neither screen adds a poll of its
     * own. A decision here invalidates the key, so the queue is fresh the
     * moment it matters. */
    refetchInterval: APPROVALS_POLL_MS,
  })
  const estimates = useCollection('estimates')

  const queue = useMemo<InboxItem[]>(() => {
    if (approvals) {
      return (live.data?.rows ?? []).map((row) => ({
        key: `${row.kind}:${row.entityId}`,
        version: row._version ?? 0,
        kind: row.kind,
        module: row.module,
        reference: row.reference,
        party: row.party,
        subject: row.subject,
        status: row.status,
        amountHalalas: row.amountHalalas,
        note: row.note ?? null,
        leave: row.leave ?? null,
        contract: row.contract ?? null,
        workflow: row.workflow ?? null,
        canApprove: row.approval.canApprove,
        withinCeiling: row.approval.withinCeiling,
        isSubmitter: row.approval.isSubmitter,
        approvePath: row.approvePath,
        rejectPath: row.rejectPath,
        approveBody: row.approveBody ?? null,
        rejectBody: row.rejectBody ?? null,
        rejectReasonField: row.rejectReasonField ?? 'reason',
        /* The server already lists only what is pending, but the client does
         * not take that on trust: an estimate may be decided only as a draft
         * or once sent (SAL-D2). */
        mayApprove: row.kind !== 'estimate' || estimateMayApprove(row.status),
        mayReject: row.kind !== 'estimate' || estimateMayReject(row.status),
      }))
    }
    const rows = (estimates.data ?? []) as readonly Estimate[]
    /* Only what is waiting on a decision: drafts and sent estimates, the
     * states staff may decide (SAL-D2). The server's queue selects the same
     * two. */
    return rows
      .filter((e) => estimateMayApprove(e.status))
      .map((e) => {
        /* Null when the server withheld the price from this role. */
        const priced = e.amount === null ? null : parseSar(e.amount)
        const amountSar = e.totalHalalas != null ? e.totalHalalas / 100 : priced
        const withinCeiling = clientCeiling === null || (amountSar !== null && amountSar <= clientCeiling)
        const ref = e._id ?? e.id
        return {
          key: `estimate:${ref}`,
          version: 0,
          kind: 'estimate' as const,
          module: 'estimates',
          reference: e.id,
          party: e.cust,
          subject: e.veh,
          status: e.status,
          amountHalalas: e.totalHalalas ?? (amountSar === null ? null : Math.round(amountSar * 100)),
          note: null,
          leave: null,
          contract: null,
          workflow: null,
          // The client proxy answers authority + ceiling; the server re-checks,
          // and re-checks the segregation of duties the fixture cannot know.
          canApprove: amountSar !== null && canApprove(role, amountSar, 'estimates'),
          withinCeiling,
          isSubmitter: false,
          approvePath: `estimates/${encodeURIComponent(ref)}/approve`,
          rejectPath: `estimates/${encodeURIComponent(ref)}/reject`,
          approveBody: null,
          rejectBody: null,
          rejectReasonField: 'reason' as const,
          mayApprove: estimateMayApprove(e.status),
          mayReject: estimateMayReject(e.status),
        }
      })
  }, [live.data, estimates.data, clientCeiling, role])

  const rows = useMemo(() => withDecisions(queue, decisions), [queue, decisions])
  /* Only what this reader can decide, which is what the header's inbox badge
   * counts too. A row they raised, or one above their limit, is listed with its
   * reason but is not waiting on them. */
  const waiting = rows.filter(({ item, decision }) => !decision && item.canApprove && item.mayApprove).length
  /* Offered while something is above the ceiling; the filter falls back to
   * everything once nothing is. */
  const anyOverLimit = rows.some((row) => MATCHES.overLimit(row.item))
  const active: Filter = filter === 'overLimit' && !anyOverLimit ? 'all' : filter
  const shown = rows.filter((row) => MATCHES[active](row.item))

  const isLoading = approvals ? live.isLoading : estimates.isLoading
  const isError = approvals ? live.isError : estimates.isError
  const errorMessage = approvals ? live.error?.message : estimates.error?.message
  const retry = () => void (approvals ? live.refetch() : estimates.refetch())

  /* Ceiling to display: the server's standing when live (identical across rows
   * for one caller), else the client limit. */
  const served = live.data?.rows[0]?.approval.ceilingHalalas
  const ceiling = served != null ? served / 100 : clientCeiling

  async function decide(item: InboxItem, action: 'approve' | 'reject') {
    const { key, rejectPath } = item
    const reason = (reasons[key] ?? '').trim()
    /* A source with no reject route never offers the button, and a reject
     * without a reason is refused by the server; both guards keep the UI and
     * the API from drifting. */
    if (action === 'reject' && (!rejectPath || !reason)) return
    const name = item.reference || item.party
    setBusy(key)
    try {
      if (action === 'approve') {
        await approveQueueItem(item.approvePath, item.approveBody)
        toast.show({
          title: t('Approved'),
          description: item.amountHalalas === null ? name : `${name} · ${formatHalalas(item.amountHalalas)}`,
        })
      } else {
        /* Non-null by the guard above. */
        await rejectQueueItem(rejectPath!, reason, item.rejectBody, item.rejectReasonField)
        toast.show({ title: t('Rejected'), description: name, error: true })
        setReasons((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)))
      }
      const index = rows.findIndex((row) => row.item.key === key)
      setDecisions((prev) => [
        ...prev.filter((d) => d.item.key !== key),
        { item, index, outcome: action === 'approve' ? 'approved' : 'rejected', reason },
      ])
      for (const queryKey of READ_BY[item.kind]) void client.invalidateQueries({ queryKey })
      if (approvals) void client.invalidateQueries({ queryKey: ['approvals', 'queue'] })
    } catch (cause) {
      toast.show({
        title: action === 'approve' ? t('Approval failed') : t('Rejection failed'),
        description: bilingualReason(cause, rtl) ?? transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(null)
    }
  }

  const canEditRules = canScreen('RolesPermissions', role)
  const settingsLink = (
    <Link to="/notification-settings" className={LINK_BUTTON}>
      <Icon name="Bell" size={16} />
      {t('Notification settings')}
    </Link>
  )

  /** The shared board frame; the settings shortcut sits in the header on a
   *  wide screen and under the content on a phone. */
  const frame = (subtitle: ReactNode, children: ReactNode) => (
    <BoardPage
      crumbs={[{ label: 'Dashboard', to: '/dashboard' }]}
      title="Approvals"
      subtitle={subtitle}
      backTo="/dashboard"
      actions={settingsLink}
      phoneActions={settingsLink}
    >
      {children}
    </BoardPage>
  )

  const intro = 'Everything waiting on your signature'

  if (isLoading) {
    return frame(
      intro,
      <Card>
        <Loading label="Loading approvals..." />
      </Card>
    )
  }

  if (isError) {
    return frame(
      intro,
      <Card>
        <ErrorState title={t("Couldn't load this")} description={errorMessage} onRetry={retry} />
      </Card>
    )
  }

  const phoneSubtitle = waiting > 0 ? <bdi>{`${waiting} ${t('waiting on your decision')}`}</bdi> : intro

  return frame(
    isMobile ? phoneSubtitle : intro,
    <div className="flex flex-wrap items-start gap-3 md:gap-6">
      <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3.5 md:px-5 md:py-4">
        <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
          <PairedLabel label="Waiting on you" />
          <span className="font-mono text-xs font-normal text-muted" dir="ltr">
            {waiting}
          </span>
        </h2>
        <ChipGroup label={t('Filter')} className="flex-nowrap overflow-x-auto py-1">
          <Chip label={t('All')} selected={active === 'all'} onToggle={() => setFilter('all')} />
          <Chip label={t('Financial requests')} selected={active === 'money'} onToggle={() => setFilter('money')} />
          <Chip
            label={t('Operational requests')}
            selected={active === 'operations'}
            onToggle={() => setFilter('operations')}
          />
          {anyOverLimit ? (
            <Chip
              label={t('Above my limit')}
              selected={active === 'overLimit'}
              onToggle={() => setFilter('overLimit')}
            />
          ) : null}
        </ChipGroup>
        {rows.length === 0 ? (
          <EmptyState
            icon="CheckCircle"
            title={t('Everything is handled')}
            description={t('Nothing is waiting on a decision. New requests show up here.')}
          />
        ) : shown.length === 0 ? (
          <p className="m-0 border-0 border-t border-solid border-border py-5 text-center text-sm text-muted">
            {t('Nothing matches the current filters.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {shown.map(({ item, decision }) => (
              <ApprovalRow
                key={item.key}
                item={item}
                decision={decision}
                busy={busy === item.key}
                reason={reasons[item.key] ?? ''}
                ceiling={ceiling}
                role={role}
                onReason={(next) => setReasons((prev) => ({ ...prev, [item.key]: next }))}
                onDecide={(action) => void decide(item, action)}
              />
            ))}
          </ul>
        )}
        {rows.length > 0 && waiting === 0 ? (
          <p className="m-0 flex items-center justify-center gap-2 p-5 text-center font-semibold text-blue-ink">
            <Icon name="Check" size={16} />
            {t('Nothing is waiting on you')}
          </p>
        ) : null}
      </section>
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 md:gap-4">
        <ApprovalRules ceiling={ceiling} role={role} live={Boolean(approvals)} canEdit={canEditRules} />
      </div>
    </div>
  )
}
