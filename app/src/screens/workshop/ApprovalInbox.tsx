// Design: project/workshop-flow/Approvals.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MonoId } from '@/components/ui/MonoId'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { APPROVALS_POLL_MS } from '@/components/shell/Topbar'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys, type RowOf } from '@/data/useCollection'
import { canApprove, approvalLimit, canScreen } from '@/data/rbac'
import { estimateMayApprove, estimateMayReject } from './estimate-eligibility'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { approvals, type ApprovalItem, type ApprovalQueue } from '@/data/repository'
import { approveQueueItem, rejectQueueItem, transitionFailureMessage } from './api'

type Estimate = RowOf<'estimates'> & { _id?: string; totalHalalas?: number }

/** The one shape the list renders, whichever backend fed it. The live queue
 *  carries the server's own standing (`canApprove`, `withinCeiling`,
 *  `isSubmitter`) so the inbox and the approval engine cannot disagree; the
 *  fixture build fills the same fields from the client `canApprove` proxy, and
 *  cannot know `isSubmitter` because the fixture estimate does not record who
 *  raised it.
 *
 *  `approvePath`/`rejectPath` are the endpoints that decide *this* row. The
 *  live queue is mixed — estimates, requisitions, purchase orders and insurance
 *  claims — and each source approves at its own route, so the row carries the
 *  route rather than the screen guessing it from `kind`. `rejectPath` is null
 *  where the source has no reject route; the fixture build can only produce
 *  estimates, so it fills both. */
interface InboxItem {
  key: string
  ref: string
  kind: ApprovalItem['kind']
  reference: string
  party: string
  subject: string
  status: string
  amountSar: number
  canApprove: boolean
  withinCeiling: boolean
  isSubmitter: boolean
  ceilingHalalas: number | null
  approvePath: string
  rejectPath: string | null
  /** Whether this row's state allows the decision at all (SAL-11). An
   *  estimate may be approved only when it was sent; the other sources carry
   *  their own pending state, which the server has already filtered on. */
  mayApprove: boolean
  mayReject: boolean
}

/** The badge on the row. */
const KIND_LABEL: Record<ApprovalItem['kind'], string> = {
  estimate: 'Estimate',
  requisition: 'Requisition',
  purchase_order: 'Purchase order',
  insurance_claim: 'Insurance claim',
}

/** The row's status as the queue's four sources report it. Every row is
 *  waiting on a decision, so a status this list does not name reads as that
 *  rather than as a raw code. */
const STATUS_LABEL: Readonly<Record<string, string>> = {
  sent: 'Sent',
  submitted: 'Submitted',
  draft: 'Draft',
  under_review: 'Under review',
  expired: 'Expired',
}

/** Why the approve button is unavailable when the role simply lacks authority
 *  on that source's module. One complete sentence each. */
const KIND_NO_AUTHORITY: Record<ApprovalItem['kind'], string> = {
  estimate: 'Your role cannot approve estimates',
  requisition: 'Your role cannot approve requisitions',
  purchase_order: 'Your role cannot approve purchase orders',
  insurance_claim: 'Your role cannot approve insurance claims',
}

const KIND_ICON: Record<ApprovalItem['kind'], string> = {
  estimate: 'FileText',
  requisition: 'ClipboardList',
  purchase_order: 'ShoppingCart',
  insurance_claim: 'Shield',
}

/** One filter on the queue: everything, what is above the caller's ceiling, or
 *  one source of approvals. */
type Filter = 'all' | 'overLimit' | ApprovalItem['kind']

const LINK_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-[14px] font-semibold text-heading no-underline hover:border-salis-blue'

/** The approval inbox — everything waiting on the signer's authority, ported
 *  from the workshop-flow board `Approvals{,.Mobile}.dc.html`.
 *
 *  The board's «Waiting on you» card is the queue: a filter rail, then one row
 *  per document with its source, party and amount and, for a row the caller
 *  may decide, Approve and a Reject that needs a written reason (the server
 *  requires one; the reason typed here is the one sent). Four sources are real,
 *  approvable documents with a ceiling-gated server action behind them —
 *  estimates, requisitions, purchase orders and insurance claims — and
 *  `GET /approvals` aggregates all four, each row naming the endpoint that
 *  decides it. The server folds a source in only when the caller may view that
 *  source's own module, so this screen renders whatever came back rather than
 *  filtering.
 *
 *  What the board draws and this screen does NOT:
 *  - the rules list (a 5 % discount, a purchase order over 10,000, a stock
 *    adjustment, a refund after close) and the «Suggestion only» note: they are
 *    fixtures. No per-tenant approval rule or discount request exists on the
 *    server, and the suggestion has no source. The rules card shows what is
 *    true and read from the session instead: the caller's own ceiling and the
 *    two controls the server enforces. «Edit rules» opens the roles screen for
 *    a role that may open it.
 *  - the board's discount, stock-adjustment and refund rows: those documents
 *    have no approval route, so they are not in the queue.
 *  - the requester's note on a row: no queue row carries one.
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
 *  fixture build, so the banner states the control is server-side. */
export function ApprovalInbox() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [reasons, setReasons] = useState<Readonly<Record<string, string>>>({})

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
        ref: row.entityId,
        kind: row.kind,
        reference: row.reference,
        party: row.party,
        subject: row.subject,
        status: row.status,
        amountSar: row.amountHalalas / 100,
        canApprove: row.approval.canApprove,
        withinCeiling: row.approval.withinCeiling,
        isSubmitter: row.approval.isSubmitter,
        ceilingHalalas: row.approval.ceilingHalalas,
        approvePath: row.approvePath,
        rejectPath: row.rejectPath,
        /* The server already lists only what is pending, but the client does
         * not take that on trust: an estimate may be decided only when it was
         * sent (SAL-11). */
        mayApprove: row.kind !== 'estimate' || estimateMayApprove(row.status),
        mayReject: row.kind !== 'estimate' || estimateMayReject(row.status),
      }))
    }
    const rows = (estimates.data ?? []) as readonly Estimate[]
    /* Only what is waiting on a decision (SAL-11). A draft is not a quote
     * yet — it has never been put in front of the customer — so it is not
     * work waiting on a signature, and offering an Approve on one is a
     * button the API refuses. The server's own queue has read it this way
     * since it was written: it selects `sent` estimates, and nothing else. */
    return rows
      .filter((e) => estimateMayApprove(e.status))
      .map((e) => {
        const amountSar = e.totalHalalas != null ? e.totalHalalas / 100 : parseSar(e.amount)
        const withinCeiling = clientCeiling === null || amountSar <= clientCeiling
        const ref = e._id ?? e.id
        return {
          key: `estimate:${ref}`,
          ref,
          kind: 'estimate' as const,
          reference: e.id,
          party: e.cust,
          subject: e.veh,
          status: e.status,
          amountSar,
          // The client proxy answers authority + ceiling; the server re-checks,
          // and re-checks the segregation of duties the fixture cannot know.
          canApprove: canApprove(role, amountSar, 'estimates'),
          withinCeiling,
          isSubmitter: false,
          ceilingHalalas: clientCeiling === null ? null : clientCeiling * 100,
          approvePath: `estimates/${encodeURIComponent(ref)}/approve`,
          rejectPath: `estimates/${encodeURIComponent(ref)}/reject`,
          mayApprove: estimateMayApprove(e.status),
          mayReject: estimateMayReject(e.status),
        }
      })
  }, [live.data, estimates.data, clientCeiling, role])

  /* One chip per source that actually has a row, so a filter never leads to an
   * empty list the caller could not have predicted. */
  const kinds = useMemo(() => [...new Set(queue.map((row) => row.kind))], [queue])
  const active: Filter = filter === 'all' || filter === 'overLimit' || kinds.includes(filter) ? filter : 'all'
  const shown = useMemo(
    () =>
      active === 'all'
        ? queue
        : active === 'overLimit'
          ? queue.filter((row) => !row.withinCeiling)
          : queue.filter((row) => row.kind === active),
    [queue, active]
  )

  const isLoading = approvals ? live.isLoading : estimates.isLoading
  const isError = approvals ? live.isError : estimates.isError
  const errorMessage = approvals ? live.error?.message : estimates.error?.message
  const retry = () => void (approvals ? live.refetch() : estimates.refetch())

  /* Ceiling to display: the server's standing when live (identical across rows
   * for one caller), else the client limit. */
  const ceiling =
    approvals && queue[0]?.ceilingHalalas != null ? queue[0].ceilingHalalas / 100 : clientCeiling

  async function decide(item: InboxItem, action: 'approve' | 'reject') {
    const { key, rejectPath } = item
    const reason = (reasons[key] ?? '').trim()
    /* A source with no reject route never offers the button, and a reject
     * without a reason is refused by the server; both guards keep the UI and
     * the API from drifting. */
    if (action === 'reject' && (!rejectPath || !reason)) return
    setBusy(key)
    try {
      if (action === 'approve') {
        await approveQueueItem(item.approvePath)
        toast.show({ title: t('Approved'), description: `${item.reference} · ${formatSar(item.amountSar)}` })
      } else {
        /* Non-null by the guard above. */
        await rejectQueueItem(rejectPath!, reason)
        toast.show({ title: t('Rejected'), description: `${item.reference}`, error: true })
        setReasons((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)))
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      if (approvals) void client.invalidateQueries({ queryKey: ['approvals', 'queue'] })
    } catch (cause) {
      toast.show({
        title: action === 'approve' ? t('Approval failed') : t('Rejection failed'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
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

  const queueCard = (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('Waiting on you')}
        <span className="font-mono text-xs font-normal text-muted" dir="ltr">
          {queue.length}
        </span>
      </h2>
      <ChipGroup label={t('Filter')} className="overflow-x-auto">
        <Chip label={t('All')} selected={active === 'all'} onToggle={() => setFilter('all')} />
        <Chip label={t('Above my limit')} selected={active === 'overLimit'} onToggle={() => setFilter('overLimit')} />
        {kinds.map((kind) => (
          <Chip key={kind} label={t(KIND_LABEL[kind])} selected={active === kind} onToggle={() => setFilter(kind)} />
        ))}
      </ChipGroup>
      {shown.length === 0 ? (
        <EmptyState
          icon="CheckCircle"
          title={t('Everything is handled')}
          description={t('Nothing is waiting on a decision. New requests show up here.')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {shown.map((item) => {
            const blocked = !item.withinCeiling
            const allowed = item.canApprove && item.mayApprove
            const isBusy = busy === item.key
            const reason = reasons[item.key] ?? ''
            /* Why the approve button is unavailable, in the row's own terms:
             * a row whose state does not allow the decision at all; the raiser
             * cannot approve their own; an over-ceiling item escalates;
             * otherwise the role simply lacks the authority. */
            const refusal = !item.mayApprove
              ? t('This estimate has to be sent before it can be decided.')
              : item.isSubmitter
                ? t('You raised this — it needs a different approver.')
                : blocked
                  ? `${t('Above your approval limit')} (${formatSar(ceiling ?? 0)}) — ${t('escalate to a manager')}`
                  : t(KIND_NO_AUTHORITY[item.kind])
            return (
              <li key={item.key} className="flex flex-col gap-2 border-0 border-t border-solid border-border py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                        <Icon name={KIND_ICON[item.kind]} size={14} />
                      </span>
                      <MonoId id={item.reference} />
                      <StatusChip tone="neutral">{t(KIND_LABEL[item.kind])}</StatusChip>
                      <StatusChip tone={toneOf(item.status)}>{t(STATUS_LABEL[item.status] ?? 'Awaiting decision')}</StatusChip>
                      {blocked ? (
                        <StatusChip tone="attention" icon={<Icon name="ArrowUp" size={12} />}>
                          {t('Above limit')}
                        </StatusChip>
                      ) : null}
                      {item.isSubmitter ? (
                        <StatusChip tone="attention" icon={<Icon name="User" size={12} />}>
                          {t('You raised this')}
                        </StatusChip>
                      ) : null}
                    </div>
                    <p className="m-0 text-sm font-semibold text-heading">{item.party}</p>
                    {item.subject ? <p className="m-0 text-xs text-muted">{item.subject}</p> : null}
                  </div>
                  <Money sar={item.amountSar} className="flex-shrink-0 text-sm font-semibold text-heading" />
                </div>
                {allowed ? (
                  <div className="flex flex-wrap gap-2">
                    {/* One orange primary per view (master §1.3): a row's
                        decision is a secondary, there may be twenty rows. */}
                    <Button variant="secondary" onClick={() => void decide(item, 'approve')} disabled={isBusy}>
                      <Icon name="Check" size={14} />
                      {t(isBusy ? 'Saving...' : 'Approve')}
                    </Button>
                    {item.rejectPath && item.mayReject ? (
                      <>
                        <Input
                          className="min-w-0 flex-1 basis-40"
                          value={reason}
                          onChange={(e) => {
                            const next = e.target.value
                            setReasons((prev) => ({ ...prev, [item.key]: next }))
                          }}
                          aria-label={t('Reason for rejecting')}
                          placeholder={t('Reason for rejecting (required)')}
                        />
                        <Button
                          variant="secondary"
                          className="text-orange-ink"
                          onClick={() => void decide(item, 'reject')}
                          disabled={isBusy || reason.trim() === ''}
                        >
                          {t('Reject')}
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="subtle" disabled>
                      <Icon name="Lock" size={14} />
                      {blocked && !item.isSubmitter ? t('Escalate') : t('Approve')}
                    </Button>
                    <span className="min-w-0 flex-1 text-xs font-semibold text-orange-ink">{refusal}</span>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )

  const rulesCard = (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card px-5 py-4">
      <h2 className="m-0 text-base font-bold text-heading">{t('Approval rules')}</h2>
      {[
        [t('Your approval limit'), ceiling === null ? t('Unlimited') : formatSar(ceiling)],
        [t('A document you raised'), t('needs a different approver')],
        [t('Above your limit'), t('escalate to a manager')],
      ].map(([label, value]) => (
        <div
          key={label}
          className="flex min-h-10 items-center justify-between gap-2 border-0 border-t border-solid border-border text-[13px]"
        >
          <span className="text-body">{label}</span>
          <span className="text-end font-semibold text-heading">{value}</span>
        </div>
      ))}
      <NotAvailable
        level={3}
        title="Rules per workshop"
        reason="Discount, purchase order, stock adjustment and refund thresholds are not stored per workshop yet."
      />
      <NotAvailable level={3} title="Suggestions" reason="There is no source for suggestions yet." />
      {canEditRules ? (
        <Link to="/roles-permissions" className="py-2 text-[13px] font-semibold text-link no-underline">
          {t('Edit rules')}
        </Link>
      ) : null}
    </section>
  )

  /* Segregation of duties is a server control here, not a client flag. */
  const note = (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-orange-tint-border bg-orange-tint p-4 text-orange-ink"
    >
      <Icon name="AlertTriangle" size={18} className="mt-0.5 flex-shrink-0" />
      <div className="min-w-0">
        <p className="m-0 text-sm font-bold">{t('Segregation of duties')}</p>
        <p className="m-0 mt-0.5 text-sm leading-6">
          {approvals
            ? t(
                'A document raised by you cannot be approved by you. The queue flags one you raised from the server standing, and the server refuses it on submit either way.'
              )
            : t(
                'An estimate raised by you cannot be approved by you. The server refuses that on submit — this inbox cannot show it in advance, because the estimate does not carry who raised it.'
              )}
        </p>
      </div>
    </div>
  )

  const phoneSubtitle = queue.length > 0 ? <>{`${queue.length} ${t('waiting on your decision')}`}</> : intro

  return frame(
    isMobile ? phoneSubtitle : intro,
    <>
      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : 'xl:grid-cols-3'}>
        <KpiCard label={t('Awaiting me')} labelEn="Awaiting me" value={String(queue.length)} />
        <KpiCard
          label={t('Above my limit')}
          labelEn="Above my limit"
          value={String(queue.filter((row) => !row.withinCeiling).length)}
          tone={queue.some((row) => !row.withinCeiling) ? 'attention' : 'default'}
        />
        <KpiCard
          label={t('My ceiling')}
          labelEn="My ceiling"
          value={ceiling === null ? t('Unlimited') : formatSar(ceiling, { bare: true })}
        />
      </KpiGrid>
      {note}
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{queueCard}</div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{rulesCard}</div>
      </div>
    </>
  )
}
