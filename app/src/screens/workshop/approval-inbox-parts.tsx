// Design: project/workshop-flow/Approvals.dc.html
import { Fragment } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, formatHalalas, formatSar } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip } from '@/components/ui/StatusChip'
import { NotAvailable } from '@/components/shell/NotAvailable'
import type { ApprovalItem } from '@/data/repository'
import { nextApproverRole } from '@/data/next-approver'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The one shape the list renders, whichever backend fed it. The live queue
 *  carries the server's own standing (`canApprove`, `withinCeiling`,
 *  `isSubmitter`) so the inbox and the approval engine cannot disagree; the
 *  fixture build fills the same fields from the client `canApprove` proxy, and
 *  cannot know `isSubmitter` because the fixture estimate does not record who
 *  raised it.
 *
 *  `approvePath`/`rejectPath` are the endpoints that decide *this* row, and
 *  `approveBody`/`rejectBody` what they need sent. The live queue is mixed and
 *  each source approves at its own route, so the row carries the route rather
 *  than the screen guessing it from `kind`. `rejectPath` is null where the
 *  source has no reject route. */
export interface InboxItem {
  key: string
  /** The row's version when it was read; a later one is a document sent again. */
  version: number
  kind: ApprovalItem['kind']
  /** The module the decision is gated on. */
  module: string
  reference: string
  party: string
  subject: string
  status: string
  amountHalalas: number | null
  note: string | null
  leave: ApprovalItem['leave']
  contract: ApprovalItem['contract']
  workflow: ApprovalItem['workflow']
  canApprove: boolean
  withinCeiling: boolean
  isSubmitter: boolean
  approvePath: string
  rejectPath: string | null
  approveBody: ApprovalItem['approveBody']
  rejectBody: ApprovalItem['rejectBody']
  rejectReasonField: 'reason' | 'note'
  /** Whether this row's state allows the decision at all (SAL-D2). An
   *  estimate may be approved as a draft or once sent; the other sources carry
   *  their own pending state, which the server has already filtered on. */
  mayApprove: boolean
  mayReject: boolean
}

/** A decision made on this visit. The row stays where it was and says what was
 *  decided, as the board draws it, until the screen is left. */
export interface Decision {
  item: InboxItem
  index: number
  outcome: 'approved' | 'rejected'
  reason: string
}

type Kind = ApprovalItem['kind']

/** The badge on the row. */
const KIND_LABEL: Record<Kind, string> = {
  estimate: 'Estimate',
  requisition: 'Requisition',
  purchase_order: 'Purchase order',
  insurance_claim: 'Insurance claim',
  expense: 'Expense',
  part_request: 'Part request',
  leave_request: 'Leave request',
  contract_version: 'Contract terms',
}

/** Why the document is in the queue. Each is a rule the server applies to every
 *  document of the kind; no per-workshop threshold is stored to name. */
const KIND_RULE: Record<Kind, string> = {
  estimate: 'Every estimate needs approval',
  requisition: 'Every requisition needs approval',
  purchase_order: 'Every purchase order needs approval',
  insurance_claim: 'Every insurance claim needs approval',
  expense: 'Every expense needs approval',
  part_request: 'Every part request needs approval',
  leave_request: 'Every leave request needs approval',
  contract_version: 'A change to contract terms',
}

/** Why the approve button is unavailable when the role simply lacks authority
 *  on that source's module. One complete sentence each. */
const KIND_NO_AUTHORITY: Record<Kind, string> = {
  estimate: 'Your role cannot approve estimates',
  requisition: 'Your role cannot approve requisitions',
  purchase_order: 'Your role cannot approve purchase orders',
  insurance_claim: 'Your role cannot approve insurance claims',
  expense: 'Waiting for another approver. Your role cannot approve expenses.',
  part_request: 'Waiting for another approver. Your role cannot approve part requests.',
  leave_request: 'Your role cannot approve leave requests',
  contract_version: 'Your role cannot approve contract terms',
}

/** The two states worth telling apart on a row: an estimate the customer has
 *  not been sent, and a claim already being looked at. Everything else in the
 *  queue is simply waiting. */
const STATUS_NOTE: Readonly<Record<string, string>> = {
  'estimate:draft': 'Draft',
  'estimate:sent': 'Sent',
  'insurance_claim:under_review': 'Under review',
}

const LEAVE_LABEL: Readonly<Record<string, string>> = {
  annual: 'Annual leave',
  sick: 'Sick leave',
  unpaid: 'Unpaid leave',
  other: 'Other leave',
}

/** Who a row above the caller's limit goes to, by name of role. */
function useEscalation() {
  const { t } = usePreferences()
  return (role: string, module: string, amountSar: number): string => {
    const next = nextApproverRole(role, module, amountSar)
    return next ? t('escalate to {role}').replace('{role}', t(next.label)) : t('needs a different approver')
  }
}

/** A card heading in both languages, the second one quieter, as the board
 *  draws it. */
export function PairedLabel({ label }: { label: string }) {
  const { tPair, rtl } = usePreferences()
  const pair = tPair(label)
  return (
    <>
      {pair.primary}
      {pair.secondary ? (
        <span lang={rtl ? 'en' : 'ar'} className="text-xs font-normal text-muted">
          {pair.secondary}
        </span>
      ) : null}
    </>
  )
}

/** What the document is about, in one line under its title. */
function Facts({ item }: { item: InboxItem }) {
  const { t, rtl } = usePreferences()
  /* Arabic has its own word for one and for two, a plural for 3-10 and a
   * singular after that; each form is its own dictionary key, as in
   * `PartsWithoutCost`. */
  const dayCount = (n: number) => {
    if (n === 1) return t('1 day')
    if (n === 2) return t('2 days')
    const singular = rtl && new Intl.PluralRules('ar').select(n) !== 'few'
    return (singular ? t('{n} days, in the singular count form') : t('{n} days')).replace('{n}', String(n))
  }
  const range = (from: string, to: string) =>
    t('From {from} to {to}').replace('{from}', `\u2066${from}\u2069`).replace('{to}', `\u2066${to}\u2069`)
  const facts: string[] = []
  if (item.leave) {
    facts.push(
      t(LEAVE_LABEL[item.leave.type] ?? 'Other leave'),
      dayCount(item.leave.days),
      range(item.leave.startDate, item.leave.endDate)
    )
  }
  if (item.contract) {
    facts.push(t('Revision {n}').replace('{n}', String(item.contract.versionNo)))
    const { currentValueHalalas: from, newValueHalalas: to } = item.contract
    if (from !== null && to !== null) facts.push(range(formatHalalas(from, { bare: true }), formatHalalas(to, { bare: true })))
  }
  /* A requisition's subject is its department and an expense's its category,
   * both picked from a list; the others are what somebody typed. */
  if (item.subject)
    facts.push(item.kind === 'requisition' || item.kind === 'expense' ? t(item.subject) : item.subject)
  const status = STATUS_NOTE[`${item.kind}:${item.status}`]
  if (status) facts.push(t(status))
  return (
    <p className="m-0 text-xs leading-5 text-muted">
      {item.reference ? <MonoId id={item.reference} className="text-xs" /> : null}
      {facts.map((fact, i) => (
        <Fragment key={fact}>
          {i > 0 || item.reference ? ' · ' : null}
          <bdi>{fact}</bdi>
        </Fragment>
      ))}
    </p>
  )
}

/** One document: what it is, why it waits, what its raiser wrote, and either
 *  the decision to make, the reason it is not the caller's, or the decision
 *  made. */
export function ApprovalRow({
  item,
  decision,
  busy,
  reason,
  ceiling,
  role,
  onReason,
  onDecide,
}: {
  item: InboxItem
  decision: Decision | undefined
  busy: boolean
  reason: string
  ceiling: number | null
  role: string
  onReason: (next: string) => void
  onDecide: (action: 'approve' | 'reject') => void
}) {
  const { t } = usePreferences()
  const escalation = useEscalation()
  const blocked = !item.withinCeiling
  const allowed = item.canApprove && item.mayApprove
  const titleId = `approval-${item.key}`
  /* Why the approve button is unavailable, in the row's own terms: a row whose
   * state does not allow the decision at all; the raiser cannot approve their
   * own; an over-ceiling item escalates; a chain is on someone else's step;
   * otherwise the role simply lacks the authority. */
  const refusal = !item.mayApprove
    ? t('This estimate can no longer be approved.')
    : item.isSubmitter
      ? t('You raised this — it needs a different approver.')
      : blocked
        ? `${t('Above your approval limit')} (${formatSar(ceiling ?? 0)}) — ${escalation(role, item.module, (item.amountHalalas ?? 0) / 100)}`
        : item.workflow && !item.workflow.isCurrentApprover
          ? t('This step waits for another approver.')
          : t(KIND_NO_AUTHORITY[item.kind])
  const rule = item.workflow
    ? `${t('Approval step {n} of {total}')
        .replace('{n}', String(item.workflow.stepNumber))
        .replace('{total}', String(item.workflow.stepCount))} · ${item.workflow.stepTitle}`
    : t(KIND_RULE[item.kind])

  return (
    <li className="flex flex-col gap-2 border-0 border-t border-solid border-border py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone="neutral">{t(KIND_LABEL[item.kind])}</StatusChip>
            <h3 id={titleId} className="m-0 min-w-0 text-sm font-semibold text-heading">{item.party}</h3>
            {blocked && !decision ? (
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
          <Facts item={item} />
        </div>
        {item.amountHalalas === null ? (
          <span className="flex-shrink-0 text-sm text-muted">
            <span aria-hidden="true">—</span>
            <span className="sr-only">{t('No amount')}</span>
          </span>
        ) : (
          <Money halalas={item.amountHalalas} className="flex-shrink-0 text-sm font-semibold text-heading" />
        )}
      </div>
      <p className="m-0 text-xs font-semibold text-orange-ink">
        {t('Reason for approval:')} {rule}
      </p>
      {item.note ? (
        <p className="m-0 whitespace-pre-line break-words text-[13px] text-body">
          “<bdi>{item.note}</bdi>”
        </p>
      ) : null}
      {decision ? (
        <p
          role="status"
          className={`m-0 flex items-start gap-1.5 text-xs font-semibold ${decision.outcome === 'approved' ? 'text-blue-ink' : 'text-orange-ink'}`}
        >
          <Icon name={decision.outcome === 'approved' ? 'Check' : 'X'} size={14} className="mt-px flex-shrink-0" />
          <span className="min-w-0 break-words">
            {decision.outcome === 'approved' ? (
              t('Approved')
            ) : (
              <>
                {t('Rejected')}: <bdi>{decision.reason}</bdi>
              </>
            )}
          </span>
        </p>
      ) : allowed ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="blue"
            size="sm"
            className="h-11 md:h-10"
            onClick={() => onDecide('approve')}
            disabled={busy}
            aria-describedby={titleId}
          >
            <Icon name="Check" size={14} />
            {t(busy ? 'Saving...' : 'Approve')}
          </Button>
          {item.rejectPath && item.mayReject ? (
            <>
              <div className="min-w-0 flex-1 basis-32">
                <Input
                  className="h-11 bg-card md:h-10"
                  value={reason}
                  onChange={(e) => onReason(e.target.value)}
                  aria-label={t('Reason for rejecting')}
                  aria-describedby={titleId}
                  placeholder={t('Reason for rejecting (required)')}
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="h-11 md:h-10"
                onClick={() => onDecide('reject')}
                disabled={busy || reason.trim() === ''}
                aria-describedby={titleId}
              >
                {t('Reject')}
              </Button>
            </>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="subtle" size="sm" className="h-11 md:h-10" disabled>
            <Icon name="Lock" size={14} />
            {blocked && !item.isSubmitter ? t('Escalate') : t('Approve')}
          </Button>
          <span className="min-w-0 flex-1 text-xs font-semibold text-orange-ink">{refusal}</span>
        </div>
      )}
    </li>
  )
}

/** The rules the server applies to this caller. The board's thresholds
 *  (a discount, a purchase order, a stock adjustment, a refund) are not stored
 *  per workshop, and its suggestion has no source; both say so. */
export function ApprovalRules({
  ceiling,
  role,
  live,
  canEdit,
}: {
  ceiling: number | null
  role: string
  live: boolean
  canEdit: boolean
}) {
  const { t } = usePreferences()
  const escalation = useEscalation()
  const rules: [string, string][] = [
    [t('Your approval limit'), ceiling === null ? t('Unlimited') : formatSar(ceiling)],
    [t('A document you raised'), t('needs a different approver')],
    /* No limit, nothing above it. Otherwise whoever may approve any amount. */
    ...(ceiling === null
      ? []
      : [[t('Above your limit'), escalation(role, 'approvals', Infinity)] as [string, string]]),
  ]
  return (
    <>
      <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card px-3.5 py-3.5 md:px-5 md:py-4">
        <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
          <PairedLabel label="Approval rules" />
        </h2>
        {rules.map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-10 items-center justify-between gap-2 border-0 border-t border-solid border-border text-[13px]"
          >
            <span className="text-body">{label}</span>
            <span className="text-end font-semibold text-heading">{value}</span>
          </div>
        ))}
        <div className="border-0 border-t border-solid border-border pt-2.5">
          <h3 className="m-0 text-[13px] font-semibold text-heading">{t('Segregation of duties')}</h3>
          <p className="m-0 mt-0.5 text-xs leading-5 text-muted">
            {live
              ? t(
                  'An estimate, purchase, claim, expense, part request or contract change you raised, or your own leave, cannot be approved by you. It is marked in the queue, and the server refuses it either way.'
                )
              : t(
                  'An estimate raised by you cannot be approved by you. The server refuses that on submit — this inbox cannot show it in advance, because the estimate does not carry who raised it.'
                )}
          </p>
        </div>
        <NotAvailable
          level={3}
          title="Rules per workshop"
          reason="Discount, purchase order, stock adjustment and refund thresholds are not stored per workshop yet."
        />
        {canEdit ? (
          <Link to="/roles-permissions" className="py-2 text-[13px] font-semibold text-link no-underline">
            {t('Edit rules')}
          </Link>
        ) : null}
      </section>
      <NotAvailable level={2} title="Suggestions" reason="There is no source for suggestions yet." />
    </>
  )
}
