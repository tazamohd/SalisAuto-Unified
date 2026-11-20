// Design: project/workshop-flow/Approvals.dc.html
// Design: project/workshop-flow/Approvals.Mobile.dc.html
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { MonoId } from '@/components/ui/MonoId'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys, type RowOf } from '@/data/useCollection'
import { canApprove, approvalLimit } from '@/data/rbac'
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
  /** What is being asked, which the board puts beside the kind chip as the
   *  row's headline. `GET /approvals` carries it on every row; the fixture
   *  fallback is built from estimates, which have no equivalent, so a row
   *  without one falls back to the party line as before. */
  title?: string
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

/** The approval inbox — everything waiting on the signer's authority.
 *
 *  The design paints a cross-domain queue. Four sources are real, approvable
 *  documents with a ceiling-gated server action behind them — estimates,
 *  requisitions, purchase orders and insurance claims — and `GET /approvals`
 *  aggregates all four, each row naming the endpoint that decides it. The
 *  server folds a source in only when the caller may view that source's own
 *  module, so this screen renders whatever came back rather than filtering.
 *
 *  Payroll runs and journal entries are still absent, and deliberately: posting
 *  a payroll run is gated on `hr:e` as an edit, not on a ceiling, and journal
 *  entries are written by the business event that caused them. Neither has an
 *  approval to show, so neither gets an unactionable row. The gap is recorded
 *  in `workshop-approval-gaps.test.ts`.
 *
 *  The approve button is gated with `canApprove(role, amount, 'estimates')`,
 *  which the F-002 fix made answer *both* questions the server asks: does the
 *  role hold `estimates:a`, and is the amount within its ceiling. Authority and
 *  ceiling are separate — a role can approve estimates yet be stopped by the
 *  amount — so an over-ceiling item shows "Escalate", disabled, rather than a
 *  button that would 403.
 *
 *  Segregation of duties is enforced by the server over the estimate's
 *  submitter (`requireDifferentApprover`). The client cannot preflight it: the
 *  estimate row does not carry `submittedBy`, and there is no
 *  `GET /estimates/:id/history` to read the trail (F-004). So the SoD banner
 *  states the control is server-side and does not fake a per-row flag. */
export function ApprovalInbox() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [filter, setFilter] = useState<'all' | 'overLimit'>('all')
  const [busy, setBusy] = useState<string | null>(null)
  /* The row whose rejection is being written, and the reasons typed so far.
   * The board draws the reason beside the decision and refuses a reject
   * without one; the server requires it too. */
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [reasons, setReasons] = useState<Record<string, string>>({})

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
  })
  const estimates = useCollection('estimates')

  const queue = useMemo<InboxItem[]>(() => {
    if (approvals) {
      return (live.data?.rows ?? []).map((row) => ({
        key: `${row.kind}:${row.entityId}`,
        ref: row.entityId,
        title: row.title,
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

  const shown = useMemo(
    () => (filter === 'overLimit' ? queue.filter((row) => !row.withinCeiling) : queue),
    [queue, filter]
  )

  /*  The board puts the waiting count in the navy chrome, under the title
   *  («{n} بانتظار قرارك»), which is what `caption` is for. It reads `queue`,
   *  so the call sits here rather than at the top of the component. */
  useMobileAppBar({
    title: t('Approval Inbox'),
    caption: queue.length ? `${queue.length} ${t('Waiting on you')}` : undefined,
  })

  const isLoading = approvals ? live.isLoading : estimates.isLoading
  const isError = approvals ? live.isError : estimates.isError
  const errorMessage = approvals ? live.error?.message : estimates.error?.message
  const retry = () => void (approvals ? live.refetch() : estimates.refetch())

  /* Ceiling to display: the server's standing when live (identical across rows
   * for one caller), else the client limit. */
  const ceiling =
    approvals && queue[0]?.ceilingHalalas != null
      ? queue[0].ceilingHalalas / 100
      : clientCeiling

  async function decide(item: InboxItem, action: 'approve' | 'reject', reason = '') {
    const { key, rejectPath } = item
    /* A source with no reject route never offers the button; this guard keeps
     * that true if the two ever drift. */
    if (action === 'reject' && !rejectPath) return
    setBusy(key)
    try {
      if (action === 'approve') {
        await approveQueueItem(item.approvePath)
        toast.show({ title: t('Approved'), description: `${item.reference} · ${formatSar(item.amountSar)}` })
      } else {
        /* Non-null by the guard above. The reason is the one typed on the row
         * and is recorded server-side with the rejection. */
        await rejectQueueItem(rejectPath!, reason.trim())
        toast.show({ title: t('Rejected'), description: `${item.reference}`, error: true })
        setRejecting(null)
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

  const overCount = queue.filter((row) => !row.withinCeiling).length

  const header = (
    <PageHeader
      title="Approval Inbox"
      titleEn="Approvals"
      subtitle="Everything waiting on your signature"
      compact={isMobile}
      breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Approval Inbox' }]}
      secondaryActions={
        <Link
          to="/notification-settings"
          className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          <Icon name="Bell" size={16} />
          {t('Notification settings')}
        </Link>
      }
    />
  )

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <Loading label="Loading approvals..." />
        </Card>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <ErrorState title={t("Couldn't load this")} description={errorMessage} onRetry={retry} />
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : 'xl:grid-cols-3'}>
        <KpiCard label={t('Awaiting me')} labelEn="Awaiting me" value={String(queue.length)} />
        <KpiCard
          label={t('Above my limit')}
          labelEn="Above my limit"
          value={String(overCount)}
          tone={overCount > 0 ? 'attention' : 'default'}
        />
        <KpiCard
          label={t('My ceiling')}
          labelEn="My ceiling"
          value={ceiling === null ? t('Unlimited') : formatSar(ceiling, { bare: true })}
        />
      </KpiGrid>

      {/* Segregation of duties is a server control here, not a client flag. */}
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

      <h2 id="approvals-waiting" className="m-0 text-base font-bold text-heading">
        {t('Waiting on you')}
        <span className="ms-2 text-xs font-normal text-muted" dir="ltr">
          {queue.length}
        </span>
      </h2>

      <ChipGroup label={t('Filter')}>
        <Chip label={t('All')} selected={filter === 'all'} onToggle={() => setFilter('all')} />
        <Chip label={t('Above my limit')} selected={filter === 'overLimit'} onToggle={() => setFilter('overLimit')} />
      </ChipGroup>

      {shown.length === 0 ? (
        <Card>
          {/*  The board keeps these two apart - `empty` over the filtered list,
               `allDone` over the whole queue - and so does this. An empty filter
               is not an empty queue: «Above my limit» on a queue where nothing
               exceeds the limit used to report that everything was handled
               while the requests sat one chip away, unread. */}
          {queue.length === 0 ? (
            <EmptyState
              icon="CheckCircle"
              title={t('Everything is handled')}
              description={t('Nothing is waiting on a decision. New requests show up here.')}
            />
          ) : (
            <EmptyState
              icon="FilterX"
              title={t('Nothing above your limit')}
              description={t('Every request waiting on you is one you can approve. Choose All to see them.')}
            />
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="m-0 flex list-none flex-col p-0">
            {shown.map((item, index) => {
              const blocked = !item.withinCeiling
              /*  The board puts what is being asked beside the reference chip,
               *  so a title that is only the reference again is not a headline
               *  - it is the same string twice in one row. Estimates come back
               *  that way, where the document is all the queue knows. */
              const headline = item.title && item.title !== item.reference ? item.title : null
              const allowed = item.canApprove && item.mayApprove
              const isBusy = busy === item.key
              /* Why the approve button is unavailable, in the row's own terms:
               * a row whose state does not allow the decision at all; an
               * over-ceiling item escalates; the raiser cannot approve their
               * own; otherwise the role simply lacks the authority. */
              const refusal = !item.mayApprove
                ? t('This estimate has to be sent before it can be decided.')
                : item.isSubmitter
                  ? t('You raised this — it needs a different approver.')
                  : blocked
                    ? `${t('Above your approval limit')} (${formatSar(ceiling ?? 0)}) — ${t('escalate to a manager')}`
                    : t(KIND_NO_AUTHORITY[item.kind])
              return (
                <li
                  key={item.key}
                  className={
                    'flex flex-wrap items-start gap-3 px-6 py-4 transition-colors duration-200 hover:bg-row-hover sm:flex-nowrap ' +
                    (index ? 'border-0 border-t border-solid border-border' : '')
                  }
                >
                  <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                    <Icon name={KIND_ICON[item.kind]} size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <MonoId id={item.reference} />
                      <StatusChip tone="neutral">{t(KIND_LABEL[item.kind])}</StatusChip>
                      <StatusChip tone={toneOf(item.status)}>{t(item.status)}</StatusChip>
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
                    {headline ? (
                      <p className="m-0 mt-1 text-sm font-semibold text-heading">{headline}</p>
                    ) : null}
                    <p
                      className={
                        'm-0 text-sm ' +
                        (headline ? 'mt-0.5 font-normal text-muted' : 'mt-1 font-semibold text-heading')
                      }
                    >
                      {item.party}
                    </p>
                    {item.subject ? (
                      <p className="m-0 mt-0.5 text-xs text-muted">{item.subject}</p>
                    ) : null}
                    {/* The board's «why this needs you» line. The queue knows
                        the caller's ceiling and nothing finer, so that is the
                        reason stated; the rule text the board paints per
                        document type is not data the server holds. */}
                    <p className="m-0 mt-1 text-xs font-semibold text-orange-ink">
                      {t('My ceiling')}:{' '}
                      <span dir="ltr">{ceiling === null ? t('Unlimited') : formatSar(ceiling)}</span>
                    </p>
                    {rejecting === item.key ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Input
                          value={reasons[item.key] ?? ''}
                          onChange={(e) => setReasons((r) => ({ ...r, [item.key]: e.target.value }))}
                          aria-label={t('Reason')}
                          placeholder={t('Reason for rejection (required)')}
                          className="min-w-0 flex-1"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-orange-ink"
                          disabled={isBusy || (reasons[item.key] ?? '').trim().length < 3}
                          onClick={() => void decide(item, 'reject', reasons[item.key] ?? '')}
                        >
                          {t('Reject')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>
                          {t('Cancel')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <div className="min-w-[96px] flex-shrink-0 text-end">
                    <Money sar={item.amountSar} className="text-sm font-semibold text-heading" />
                  </div>
                  <div className="flex flex-shrink-0 gap-1.5">
                    {allowed ? (
                      /* One orange primary per view (master §1.3): a row's
                         decision is a secondary, there may be twenty rows. */
                      <Button variant="secondary" size="sm" onClick={() => void decide(item, 'approve')} disabled={isBusy}>
                        <Icon name="Check" size={13} />
                        {t(isBusy ? 'Saving...' : 'Approve')}
                      </Button>
                    ) : (
                      <Button variant="subtle" size="sm" disabled title={refusal}>
                        <Icon name="Lock" size={13} />
                        {blocked && !item.isSubmitter ? t('Escalate') : t('Approve')}
                      </Button>
                    )}
                    {allowed && item.rejectPath && item.mayReject ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="text-orange-ink"
                        onClick={() => setRejecting(item.key)}
                        disabled={isBusy || rejecting === item.key}
                      >
                        {t('Reject')}
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
