// Design: project/workshop-flow/ClaimSettlement.dc.html
import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Money, formatHalalas } from '@/components/ui/Money'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { ErrorState } from '@/components/ui/States'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { MobileActionBar } from '@/components/shell/MobileShell'
import { MAX_PAGE_SIZE, queryKeys, useCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, productReports, type InsuranceClaimRow } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { lifecycle, claimActionFailureMessage } from './api'
import { insuranceEn } from './en-labels'
import { ClaimsCrumbs, ClaimsSubHeader, MobileScroller, claimHref, usePolicyIndex } from './claims-shared'

/** Claim settlements (`Claim-Settlement`, `/claims/settlements`), ported
 *  from the workshop-flow board `ClaimSettlement{,.Mobile}.dc.html`.
 *
 *  The insurer's money arriving: every approved claim waits here until
 *  somebody records that the insurer paid it. Recording the settlement is
 *  `POST /insurance-claims/:id/pay` — the server posts the journal (Dr Cash &
 *  Bank / Cr Insurance Claims Receivable) for the *approved* figure on the row,
 *  and answers 409 when the claim was already paid. Nothing here computes or
 *  sends an amount; the screen only chooses which claim and asks.
 *
 *  The four tiles are the server's own totals (`GET /insurance/claims/summary`),
 *  summed over every claim rather than the page loaded here. Without an API
 *  there is no such figure, so the tiles show a dash and say why — never a zero
 *  that reads as "nothing owed".
 *
 *  One orange action per view: «تسجيل التسوية» in the header (the bottom bar on
 *  a phone), enabled once an approved claim is chosen. It opens a confirmation
 *  that names the claim and the amount, because a posted settlement cannot be
 *  taken back from this screen.
 *
 *  Beside the list, «Due by insurer» groups the approved, unpaid claims by
 *  the insurer on their policy and sums the approved figures — the board's
 *  right-hand panel, from rows the screen already holds.
 *
 *  What the board draws and this screen does NOT, recorded in WAVE-0 — the
 *  board is a remittance-matching screen and no remittance exists in the data
 *  model (NET-NEW-SCREENS-DECISION.md, row 1):
 *  - the insurer's remittance (REM-…), its bank arrival, and matching each
 *    claim's invoiced figure against what was paid;
 *  - the short-payment resolution (dispute the deduction, or write off the
 *    difference) and «Post remittance»: `pay` posts the approved figure, and
 *    no route records a partial or a write-off;
 *  - the 0–30 / 31–60 / 61–90 aging bars and the overdue card with «Send
 *    reminder»: nothing records when an approval became due, and no reminder
 *    channel to an insurer exists. */

type Filter = 'awaiting' | 'paid' | 'all'

const SETTLEMENT_STATUSES: readonly InsuranceClaimRow['status'][] = ['approved', 'paid']

/** The summary query key `InsuranceClaims` already invalidates after a claim
 *  moves, so both screens refresh together. */
const SUMMARY_KEY = ['insurance', 'claims', 'summary'] as const

export function ClaimSettlement() {
  const { t } = usePreferences()
  const { role } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const { confirm } = useModal()
  const client = useQueryClient()

  const claims = useCollection('insuranceClaims', { pageSize: MAX_PAGE_SIZE })
  const summary = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: () => productReports!.insuranceClaimsSummary(),
    enabled: Boolean(productReports),
    retry: false,
  })

  const [filter, setFilter] = useState<Filter>('awaiting')
  const [chosen, setChosen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const settlements = useMemo(
    () => ((claims.data ?? []) as readonly InsuranceClaimRow[]).filter((c) => SETTLEMENT_STATUSES.includes(c.status)),
    [claims.data],
  )
  const shown = useMemo(
    () =>
      filter === 'all'
        ? settlements
        : settlements.filter((c) => (filter === 'paid' ? c.status === 'paid' : c.status === 'approved')),
    [settlements, filter],
  )

  const keyOf = (claim: InsuranceClaimRow) => claim._id ?? claim.claimNumber
  const chosenClaim = settlements.find((c) => keyOf(c) === chosen && c.status === 'approved')
  const maySettle = can('insurance', 'e', role)

  const policies = usePolicyIndex()
  const dueByInsurer = useMemo(() => {
    const groups = new Map<string, { halalas: number; count: number }>()
    for (const c of settlements) {
      if (c.status !== 'approved') continue
      const name = (c.policyId ? policies.get(c.policyId)?.insurer : undefined) ?? c.policyNumber
      const g = groups.get(name) ?? { halalas: 0, count: 0 }
      g.halalas += c.amountApprovedHalalas ?? 0
      g.count += 1
      groups.set(name, g)
    }
    return [...groups.entries()].sort((a, b) => b[1].halalas - a[1].halalas)
  }, [settlements, policies])

  /* Why the primary is off — shown next to it, not only in a tooltip. */
  const reason = !maySettle
    ? t('Your role cannot record settlements')
    : !isLive
      ? t('Recording a settlement needs the live API')
      : !chosenClaim
        ? t('Choose an approved claim first')
        : null

  async function record() {
    if (!chosenClaim) return
    const approved = chosenClaim.amountApprovedHalalas ?? 0
    const agreed = await confirm({
      title: 'Record this settlement?',
      description: `${chosenClaim.claimNumber} — ${formatHalalas(approved)}. ${t('The insurer paid this claim. The ledger entry is posted now and cannot be undone here.')}`,
      subject: chosenClaim.claimNumber,
      confirmLabel: 'Record settlement',
      cancelLabel: 'Cancel',
    })
    if (!agreed) return
    setBusy(true)
    try {
      const row = await lifecycle.pay(keyOf(chosenClaim))
      void client.invalidateQueries({ queryKey: queryKeys.all('insuranceClaims') })
      void client.invalidateQueries({ queryKey: SUMMARY_KEY })
      setChosen(null)
      toast.show({ title: t('Settlement recorded'), description: row.claimNumber })
    } catch (cause) {
      toast.show({
        title: t('Settlement failed'),
        description: claimActionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const action = (
    <Button
      variant="primary"
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'w-full' : undefined}
      loading={busy}
      disabled={Boolean(reason)}
      onClick={() => void record()}
    >
      <Icon name="BadgeCheck" size={16} />
      {t('Record settlement')}
    </Button>
  )

  const totals = summary.data
  const dash = '—'
  const awaitingHalalas = totals ? totals.approvedHalalas - totals.paidHalalas : null
  const why = isLive ? t('Totals could not be loaded') : t('Read from the live API')

  const columns: Column<InsuranceClaimRow>[] = [
    {
      header: 'Choose',
      cell: (claim) =>
        claim.status === 'approved' ? (
          <label className="-m-2 flex h-11 w-11 cursor-pointer items-center justify-center">
            <input
              type="radio"
              name="settlement-claim"
              className="h-5 w-5 accent-[var(--salis-blue)]"
              checked={chosen === keyOf(claim)}
              onChange={() => setChosen(keyOf(claim))}
              aria-label={`${t('Choose')} ${claim.claimNumber}`}
            />
          </label>
        ) : null,
    },
    { header: 'Claim', kind: 'id', cell: (claim) => claim.claimNumber, to: claimHref },
    { header: 'Vehicle', cell: (claim) => <span dir="ltr">{claim.vehicleLabel}</span> },
    { header: 'Policy', code: true, cell: (claim) => claim.policyNumber },
    { header: 'Claimed', kind: 'money', cell: (claim) => claim.amountClaimedHalalas },
    {
      header: 'Approved',
      kind: 'money',
      cell: (claim) => claim.amountApprovedHalalas ?? <span className="text-muted">{dash}</span>,
    },
    {
      header: 'Status',
      cell: (claim) => <StatusChip tone={statusTone(claim.status)}>{t(insuranceEn(claim.status))}</StatusChip>,
    },
  ]

  let body
  if (claims.isError) {
    body = (
      <Card className="p-6">
        <ErrorState description={claims.error?.message} onRetry={() => void claims.refetch()} />
      </Card>
    )
  } else {
    body = (
      <DataTable
        caption="Claim settlements"
        columns={columns}
        rows={shown}
        rowKey={(claim) => keyOf(claim)}
        loading={claims.isLoading}
        minWidth={820}
        emptyState={{
          title: filter === 'paid' ? 'No settled claims' : 'No claims awaiting settlement',
          description:
            filter === 'paid'
              ? 'No claim has been paid by an insurer yet.'
              : 'Approved claims appear here until the insurer pays them.',
        }}
        mobileCard={(claim) => (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <MonoId id={claim.claimNumber} to={claimHref(claim)} />
              <StatusChip tone={statusTone(claim.status)}>{t(insuranceEn(claim.status))}</StatusChip>
            </div>
            <span dir="ltr" className="text-sm text-heading">
              {claim.vehicleLabel}
            </span>
            <div className="flex items-baseline justify-between gap-2 text-xs text-muted">
              <span>{t('Claimed')}</span>
              <Money halalas={claim.amountClaimedHalalas} className="text-sm text-heading" />
            </div>
            <div className="flex items-baseline justify-between gap-2 text-xs text-muted">
              <span>{t('Approved')}</span>
              {claim.amountApprovedHalalas != null ? (
                <Money halalas={claim.amountApprovedHalalas} className="text-sm font-semibold text-heading" />
              ) : (
                <span>{dash}</span>
              )}
            </div>
            {claim.status === 'approved' ? (
              <Button
                variant={chosen === keyOf(claim) ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={chosen === keyOf(claim)}
                onClick={() => setChosen(keyOf(claim))}
              >
                {chosen === keyOf(claim) ? t('Chosen') : t('Choose')}
              </Button>
            ) : null}
          </div>
        )}
      />
    )
  }

  const kpis = (
    <KpiGrid label="Settlement totals">
      <KpiCard
        label={t('Approved')}
        labelEn="Approved"
        icon="CheckCircle"
        value={totals ? <Money halalas={totals.approvedHalalas} /> : dash}
        context={totals ? t('Cover the insurers agreed to pay') : why}
      />
      <KpiCard
        label={t('Claimed')}
        labelEn="Claimed"
        icon="FileText"
        value={totals ? <Money halalas={totals.claimedHalalas} /> : dash}
        context={totals ? `${totals.count} ${t('claims')}` : why}
      />
      <KpiCard
        label={t('Paid')}
        labelEn="Paid"
        icon="Banknote"
        value={totals ? <Money halalas={totals.paidHalalas} /> : dash}
        context={totals ? t('Received from insurers') : why}
      />
      <KpiCard
        label={t('Awaiting settlement')}
        labelEn="Awaiting settlement"
        icon="Clock"
        tone="attention"
        value={awaitingHalalas != null ? <Money halalas={awaitingHalalas} /> : dash}
        context={awaitingHalalas != null ? t('Approved but not yet paid') : why}
      />
    </KpiGrid>
  )

  const list = (
    <div className="flex min-w-0 flex-col gap-4">
      <ChipGroup label={t('Filter by settlement')}>
        {(
          [
            ['awaiting', 'Awaiting settlement'],
            ['paid', 'Paid'],
            ['all', 'All'],
          ] as const
        ).map(([key, label]) => (
          <Chip key={key} label={t(label)} selected={filter === key} onToggle={() => setFilter(key)} />
        ))}
      </ChipGroup>
      {reason && !busy ? <p className="m-0 text-sm text-muted">{reason}</p> : null}
      {body}
    </div>
  )

  /* The board's right-hand panel: what each insurer still owes, from the
   * approved claims on this page. No aging split — see the header. */
  const byInsurer = (
    <section aria-labelledby="due-by-insurer">
      <Card className="flex flex-col gap-2 px-5 py-4">
        <h2 id="due-by-insurer" className="m-0 text-base font-bold text-heading">
          {t('Due by insurer')}
        </h2>
        {claims.isLoading ? (
          <p className="m-0 text-sm text-muted">{t('Loading claims...')}</p>
        ) : dueByInsurer.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('No approved claim is waiting for an insurer’s payment.')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {dueByInsurer.map(([name, g], index) => (
              <li
                key={name}
                className={
                  'flex items-baseline justify-between gap-3 py-2 ' +
                  (index ? 'border-0 border-t border-solid border-border' : '')
                }
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold text-heading">{name}</span>
                  <span className="text-xs text-muted">
                    <span dir="ltr">{g.count}</span> {t('claims')}
                  </span>
                </span>
                <Money halalas={g.halalas} className="font-mono text-sm font-semibold text-heading" />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  )

  if (isMobile) {
    return (
      <>
        <ClaimsSubHeader
          backTo="/insurance-claims"
          title={t('Insurer settlements')}
          subtitle={awaitingHalalas != null ? <Money halalas={awaitingHalalas} /> : undefined}
        />
        <MobileScroller>
          {kpis}
          {list}
          {byInsurer}
        </MobileScroller>
        <MobileActionBar primary={action} />
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <ClaimsCrumbs trail={[['/insurance-claims', 'Insurance claims']]} current={t('Insurer settlements')} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Insurer settlements')}</h1>
          <span className="text-[15px] text-muted">{t('Record the insurer’s payment against an approved claim')}</span>
        </div>
        {action}
      </div>
      {kpis}
      <div className="grid grid-cols-1 items-start gap-4 desktop:grid-cols-[minmax(0,1fr)_340px]">
        {list}
        {byInsurer}
      </div>
    </div>
  )
}
