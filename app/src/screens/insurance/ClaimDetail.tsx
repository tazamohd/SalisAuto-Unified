// Design: project/workshop-flow/ClaimDetail.dc.html
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, formatSar } from '@/components/ui/Money'
import { typedHalalas } from '@/screens/finance/money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useEntity } from '@/data/useCollection'
import { can, canApprove } from '@/data/rbac'
import { isLive, type InsuranceCaseSummary, type InsuranceClaimRow } from '@/data/repository'
import { lifecycle, claimActionFailureMessage, isSodRefusal } from './api'
import { insuranceEn } from './en-labels'
import { AuthorizeRepairForm, RepairAuthorizationsList, RequestSupplementForm, SupplementsList } from './CaseActions'
import { StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { bilingualReason } from '@/lib/refusal-text'
import { ClaimsCrumbs, LINK_BUTTON, claimKey } from './claims-shared'

/** One insurance claim (`ClaimDetail`, `/claims/detail?id=`), ported from the
 *  workshop-flow board `ClaimDetail{,.Mobile}.dc.html`.
 *
 *  Carved out of the drawer that used to open inside `Insurance-Claims`
 *  (PLAN.md §2, class B′): the same lifecycle, now with a route of its own so
 *  a claim can be linked to, reloaded and opened from a notification.
 *
 *  What it serves, all from the server: the claim and its policy, the
 *  decision (approve for an amount up to the claim, reject with a reason, or
 *  record the settlement of an approved claim), and on a live build the NS7
 *  case answers — what happened, who acts next, what is missing, the
 *  timeline, repair authorizations and supplements. The server re-checks
 *  every action, including the approval ceiling and the
 *  segregation-of-duties rule the client cannot see.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0:
 *  - the per-line «requested vs approved» table and per-line disputes: a
 *    claim carries one claimed and one approved figure; no line is stored.
 *  - the VAT split and «insurer pays = approved − deductible»: whether the
 *    approved figure includes VAT is not recorded, so the split is not
 *    derived. The stored customer contribution is shown as it is.
 *  - «two invoices are issued»: nothing here issues an invoice.
 *  - the «Suggestion only» advice card: no source computes it.
 *  - «Accept and start repair» as one button: the repair starts under a
 *    repair authorization, which is its own form below the decision.
 */

export function ClaimDetail() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  const ref = params.get('id')
  /* `GET /insurance-claims/:ref` resolves the ULID or the claim number. No id
   * is a missing record, never "the first claim": `useEntity` stays idle
   * without one, where `useRecord` would read page 1 — the wrong claim to put
   * a decision on. A `not_found` is the not-found state, not a load failure. */
  const claim = useEntity('insuranceClaims', isLive && ref ? ref : undefined)
  const missing = claim.error?.code === 'not_found' || claim.error?.code === 'bad_request'
  const row = claim.data as InsuranceClaimRow | undefined
  const policy = useEntity('insurancePolicies', isLive && row?.policyId ? row.policyId : undefined)
  const policyRow = policy.data

  let content: ReactNode
  if (!isLive) {
    content = (
      <NotAvailable
        title="Claim"
        reason="Insurance claims are kept on the workshop's server, which this build is not connected to."
      />
    )
  } else if (ref && claim.isLoading) {
    content = <Loading label="Loading claims..." />
  } else if (ref && claim.isError && !missing) {
    content = <ErrorState description={claim.error?.message} onRetry={() => void claim.refetch()} />
  } else if (!row) {
    content = (
      <Card className="p-4">
        <EmptyState
          icon="ShieldAlert"
          title={t('Claim not found')}
          description={t('This claim does not exist, or your role cannot see it.')}
        />
        <div className="flex justify-center">
          <Link to="/insurance-claims" className={LINK_BUTTON}>
            {t('All claims')}
          </Link>
        </div>
      </Card>
    )
  } else {
    content = <ClaimBody claim={row} holder={policyRow?.holder} insurer={policyRow?.insurer} />
  }

  const title = row?.claimNumber ?? t('Insurance claim')

  if (isMobile) {
    return (
      /* The claim number is record data in the mono face; without a claim
       * the title is already translated. */
      <PhoneBoard
        title={title}
        recordTitle
        code={Boolean(row)}
        subtitle={row ? t(insuranceEn(row.status)) : undefined}
      >
        {content}
      </PhoneBoard>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <ClaimsCrumbs
        trail={[['/insurance-claims', 'Insurance claims']]}
        current={row ? <span dir="ltr">{row.claimNumber}</span> : title}
      />
      {/* With a claim, its number is the h1 in the hero. Without one the page
        * still has its title, so the region below is named rather than
        * headless. */}
      {row ? null : (
        <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]">
          {title}
        </h1>
      )}
      {content}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="flex-shrink-0 text-xs font-semibold text-muted">{t(label)}</span>
      <span className="min-w-0 text-end text-[13px] text-heading">{children}</span>
    </div>
  )
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="m-0 text-base font-bold text-heading">{children}</h2>
}

function ClaimBody({ claim, holder, insurer }: { claim: InsuranceClaimRow; holder?: string; insurer?: string }) {
  const { t, rtl, language } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const ref = claimKey(claim)

  /* NS7 case answers. The server computes them; this screen only displays.
   * A failure leaves the lifecycle controls untouched rather than blocking. */
  const caseQuery = useQuery({
    queryKey: ['insurance', 'claims', 'case', ref],
    queryFn: () => lifecycle.caseSummary(ref),
    enabled: isLive,
    retry: false,
  })
  const caseSummary = caseQuery.isError ? undefined : (caseQuery.data as InsuranceCaseSummary | undefined)

  const mayDecide = can('insurance', 'a', role)
  const mayApprove = canApprove(role, claim.amountClaimedHalalas / 100, 'insurance')

  function refresh() {
    void client.invalidateQueries({ queryKey: queryKeys.all('insuranceClaims') })
    void client.invalidateQueries({ queryKey: ['insurance', 'claims', 'summary'] })
    void client.invalidateQueries({ queryKey: ['insurance', 'claims', 'case', ref] })
  }

  function refreshed(title: string, description?: string) {
    refresh()
    toast.show({ title: t(title), ...(description ? { description } : {}) })
  }

  function fail(cause: unknown, title: string) {
    toast.show({
      title: isSodRefusal(cause) ? t('Segregation of duties') : t(title),
      description: bilingualReason(cause, rtl) ?? claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
      error: true,
    })
  }

  const approved = claim.amountApprovedHalalas
  const headline = approved != null ? approved : claim.amountClaimedHalalas

  const hero = (
    <Card className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 font-mono text-2xl font-semibold text-heading" dir="ltr">
            {claim.claimNumber}
          </h1>
          <StatusPill value={claim.status} />
        </div>
        <span className="text-[13px] text-body">
          {holder ? <span>{holder} · </span> : null}
          <span dir="ltr">{claim.vehicleLabel}</span>
          {insurer ? <span> · {insurer}</span> : null}
          {' · '}
          {t('Policy')}{' '}
          <span dir="ltr" className="font-mono">
            {claim.policyNumber}
          </span>
        </span>
      </div>
      <div className="flex flex-col items-end gap-0.5 text-end">
        <span className="text-xs font-semibold text-muted">{t(approved != null ? 'Approved' : 'Claimed')}</span>
        <Money halalas={headline} className="font-mono text-2xl font-semibold text-heading" />
        {approved != null && approved < claim.amountClaimedHalalas ? (
          <span className="text-xs text-salis-orange-ink">
            {t('Below the claim by')} <Money halalas={claim.amountClaimedHalalas - approved} />
          </span>
        ) : null}
      </div>
    </Card>
  )

  const decision = (
    <Card className="flex flex-col gap-3 px-5 py-4">
      <SectionTitle>{t('Decision')}</SectionTitle>
      <DecisionPanel claim={claim} onDone={refreshed} onFail={fail} />
      {isLive && caseSummary && claim.status === 'approved' && mayApprove ? (
        <AuthorizeRepairForm
          claimRef={ref}
          onRefreshed={() => refreshed('Repair authorized')}
          onError={(cause) => fail(cause, 'Authorization failed')}
        />
      ) : null}
    </Card>
  )

  const split = (
    <Card className="flex flex-col gap-1 px-5 py-4">
      <SectionTitle>{t('Payment split')}</SectionTitle>
      <div className="flex flex-col divide-y divide-border">
        <Fact label="Claimed">
          <Money halalas={claim.amountClaimedHalalas} className="font-semibold" />
        </Fact>
        <Fact label="Approved">
          {approved != null ? (
            <Money halalas={approved} className="font-semibold" />
          ) : (
            <span className="text-muted">—</span>
          )}
        </Fact>
        <Fact label="Customer contribution">
          <Money halalas={claim.customerContributionHalalas ?? 0} className="font-semibold" />
        </Fact>
        <Fact label="Incident">
          <span dir="ltr">{claim.incidentDate}</span>
        </Fact>
        {claim.reportReference ? (
          <Fact label="Accident report no.">
            <span dir="ltr" className="font-mono">
              {claim.reportReference}
            </span>
          </Fact>
        ) : null}
        {claim.incidentType ? <Fact label="Incident type">{t(insuranceEn(claim.incidentType))}</Fact> : null}
        {claim.faultStatus ? <Fact label="Fault">{t(insuranceEn(claim.faultStatus))}</Fact> : null}
        {claim.coverageStatus ? <Fact label="Coverage">{t(insuranceEn(claim.coverageStatus))}</Fact> : null}
        {claim.submittedBy ? <Fact label="Submitted by">{claim.submittedBy}</Fact> : null}
        {claim.approvedBy ? <Fact label="Approved by">{claim.approvedBy}</Fact> : null}
      </div>
      {claim.description ? <p className="m-0 pt-2 text-[13px] leading-relaxed text-body">{claim.description}</p> : null}
    </Card>
  )

  const caseCard =
    isLive && caseSummary ? (
      <Card className="flex flex-col gap-2.5 px-5 py-4">
        <SectionTitle>{t('Case')}</SectionTitle>
        {caseSummary.whatHappened ? (
          <p className="m-0 text-[13px] leading-relaxed text-body">{caseSummary.whatHappened}</p>
        ) : null}
        {caseSummary.coverageSummary ? (
          <p className="m-0 text-[12px] leading-relaxed text-body">{caseSummary.coverageSummary}</p>
        ) : null}
        {caseSummary.whoActsNext ? (
          <p
            role="note"
            className="m-0 flex items-start gap-2 rounded-lg border border-salis-blue/[.28] bg-salis-blue/[.06] p-2.5 text-[12px] leading-relaxed text-body"
          >
            <Icon name="ArrowRight" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            <span>
              <span className="font-semibold">{t('Who acts next')}:</span> {caseSummary.whoActsNext}
            </span>
          </p>
        ) : null}
        {caseSummary.missingItems.length > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">{t('Missing')}</span>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {caseSummary.missingItems.map((item) => (
                <li key={item} className="flex items-start gap-1.5 text-[12px] text-body">
                  <Icon name="AlertTriangle" size={12} className="mt-0.5 flex-shrink-0 text-salis-orange" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {caseSummary.nextUpdateDue ? (
          <Fact label="Next update">
            {formatDate(caseSummary.nextUpdateDue, language)}
          </Fact>
        ) : null}
        {caseSummary.parties.length > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted">{t('Parties')}</span>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {caseSummary.parties.map((party, index) => {
                const label =
                  (party.vehicleLabel as string | undefined) ||
                  (party.driverName as string | undefined) ||
                  (party.claimantName as string | undefined) ||
                  (party.partyRole as string | undefined) ||
                  String(index + 1)
                const partyRole = (party.partyRole as string | undefined) ?? ''
                return (
                  <li key={`${label}-${index}`} className="text-[12px] text-body">
                    <span dir="auto">{label}</span>
                    {partyRole ? <span className="text-muted"> · {t(insuranceEn(partyRole))}</span> : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
        <RepairAuthorizationsList authorizations={caseSummary.repairAuthorizations} />
      </Card>
    ) : null

  const timeline =
    isLive && caseSummary && caseSummary.timeline.length > 0 ? (
      <Card className="flex flex-col gap-2 px-5 py-4">
        <SectionTitle>{t('Timeline')}</SectionTitle>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {caseSummary.timeline.map((event, index) => (
            <li
              key={(event._id as string | undefined) ?? `${index}`}
              className="flex flex-col gap-0.5 border-0 border-s-2 border-solid border-salis-blue ps-2.5"
            >
              <span className="text-[12px] font-semibold text-heading">{t(insuranceEn(String(event.eventType)))}</span>
              {event.summary ? <span className="text-[12px] text-body">{String(event.summary)}</span> : null}
            </li>
          ))}
        </ol>
      </Card>
    ) : null

  const supplements =
    isLive && caseSummary ? (
      <Card className="flex flex-col gap-2 px-5 py-4">
        <SectionTitle>{t('Hidden damage?')}</SectionTitle>
        <p className="m-0 text-[12px] text-muted">
          {t('Send a supplement against this claim instead of opening a new one.')}
        </p>
        <SupplementsList
          supplements={caseSummary.supplements}
          mayRespond={mayDecide}
          onRefresh={() => refreshed('Supplement responded')}
          onError={(cause) => fail(cause, 'Supplement response failed')}
        />
        {claim.status !== 'rejected' && claim.status !== 'paid' ? (
          <RequestSupplementForm
            claimRef={ref}
            onRefreshed={() => refreshed('Supplement submitted')}
            onError={(cause) => fail(cause, 'Supplement failed')}
          />
        ) : null}
      </Card>
    ) : null

  return (
    <div className="flex flex-col gap-4">
      {hero}
      <div className="grid grid-cols-1 items-start gap-4 desktop:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          {decision}
          {caseCard}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {split}
          {timeline}
          {supplements}
        </div>
      </div>
    </div>
  )
}

/** Approve / reject on an open claim, record the settlement on an approved one,
 *  a closing line on a final one. Moved unchanged in behaviour from the drawer
 *  this screen replaces; the server owns every gate. */
function DecisionPanel({
  claim,
  onDone,
  onFail,
}: {
  claim: InsuranceClaimRow
  onDone: (title: string, description?: string) => void
  onFail: (cause: unknown, title: string) => void
}) {
  const { t } = usePreferences()
  const { role, userName } = useSession()
  const claimedSar = claim.amountClaimedHalalas / 100
  const [approvedInput, setApprovedInput] = useState(formatSar(claimedSar, { bare: true }))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<null | 'approve' | 'reject' | 'pay'>(null)

  const isOpenForDecision = claim.status === 'submitted' || claim.status === 'under_review'
  const isApproved = claim.status === 'approved'
  const iSubmitted = Boolean(claim.submittedBy) && claim.submittedBy === userName
  const ref = claimKey(claim)

  // UX gates — the server re-checks all three. The approval ceiling is folded
  // into `canApprove` so an over-ceiling signer sees the reason rather than a
  // button that 403s.
  const mayApprove = canApprove(role, claimedSar, 'insurance')
  const mayDecide = can('insurance', 'a', role)
  const mayPay = can('insurance', 'e', role)

  const approvedHalalas = typedHalalas(approvedInput) ?? 0
  const approvedValid = approvedHalalas > 0 && approvedHalalas <= claim.amountClaimedHalalas

  async function run(kind: 'approve' | 'reject' | 'pay') {
    setBusy(kind)
    try {
      const row =
        kind === 'approve'
          ? await lifecycle.approve(ref, approvedHalalas)
          : kind === 'reject'
            ? await lifecycle.reject(ref, reason.trim())
            : await lifecycle.pay(ref)
      onDone(
        kind === 'approve' ? 'Claim approved' : kind === 'reject' ? 'Claim rejected' : 'Claim paid',
        row.claimNumber,
      )
    } catch (cause) {
      onFail(cause, kind === 'approve' ? 'Approval failed' : kind === 'reject' ? 'Rejection failed' : 'Payment failed')
    } finally {
      setBusy(null)
    }
  }

  if (isOpenForDecision) {
    return (
      <div className="flex flex-col gap-3">
        {iSubmitted ? (
          <p
            role="note"
            className="m-0 flex items-start gap-2 rounded-lg border border-salis-orange/[.28] bg-salis-orange/[.07] p-2.5 text-[12px] leading-relaxed text-body"
          >
            <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
            {t(
              'You submitted this claim, so it needs a different approver. The server refuses an approval by the submitter.',
            )}
          </p>
        ) : (
          <p className="m-0 text-xs text-muted">
            {t(
              'Approval is checked against your ceiling and the submitter, server-side. An approved amount cannot exceed the claim.',
            )}
          </p>
        )}

        {mayApprove ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="approved-amount" className="text-xs font-semibold text-muted">
              {t('Approved amount (SAR)')}
            </label>
            <Input
              id="approved-amount"
              inputSize="md"
              inputMode="decimal"
              dir="ltr"
              value={approvedInput}
              invalid={!approvedValid}
              disabled={busy !== null}
              onChange={(e) => setApprovedInput(e.target.value)}
            />
            {!approvedValid ? (
              <span className="text-xs text-salis-orange-ink">
                {t('Enter an amount between 0 and the claimed figure.')}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reject-reason" className="text-xs font-semibold text-muted">
            {t('Rejection reason')}
          </label>
          <Textarea
            id="reject-reason"
            rows={2}
            value={reason}
            disabled={busy !== null}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('Required to reject')}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => void run('reject')}
            disabled={busy !== null || !mayDecide || !reason.trim()}
            title={mayDecide ? undefined : t('Your role cannot decide claims')}
          >
            {t(busy === 'reject' ? 'Saving...' : 'Reject')}
          </Button>
          <Button
            onClick={() => void run('approve')}
            disabled={busy !== null || !mayApprove || !approvedValid}
            title={mayApprove ? undefined : t('Above your approval ceiling, or your role cannot approve')}
          >
            <Icon name="Check" size={14} />
            {t(busy === 'approve' ? 'Saving...' : 'Approve')}
          </Button>
        </div>
      </div>
    )
  }

  if (isApproved) {
    return (
      <div className="flex flex-col gap-3">
        <p className="m-0 text-xs text-muted">
          {t('Approved and awaiting settlement. Paying releases the approved amount.')}
        </p>
        <div className="flex justify-end">
          <Button
            onClick={() => void run('pay')}
            disabled={busy !== null || !mayPay}
            title={mayPay ? undefined : t('Your role cannot settle claims')}
          >
            <Icon name="Banknote" size={14} />
            {t(busy === 'pay' ? 'Saving...' : 'Pay claim')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <p className="m-0 text-[12px] text-muted">
      {claim.status === 'paid'
        ? t('This claim has been paid. The lifecycle is complete.')
        : t('This claim was rejected. The lifecycle is complete.')}
    </p>
  )
}
