import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { ErrorState } from '@/components/ui/States'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MAX_PAGE_SIZE, queryKeys, useCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, productReports, type InsuranceClaimRow } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { lifecycle, claimActionFailureMessage } from './api'
import { insuranceEn } from './en-labels'

/** Claim settlements (`Claim-Settlement`, `/claims/settlements`).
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
 *  taken back from this screen. */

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
      description: `${chosenClaim.claimNumber} — ${(approved / 100).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} SAR. ${t('The insurer paid this claim. The ledger entry is posted now and cannot be undone here.')}`,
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
      className={isMobile ? 'flex-1' : undefined}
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
    { header: 'Claim', kind: 'id', cell: (claim) => claim.claimNumber },
    {
      header: 'Vehicle',
      cell: (claim) => <span dir="ltr">{claim.vehicleLabel}</span>,
    },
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
              <MonoId id={claim.claimNumber} />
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

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Claim settlements"
        titleEn="Claim settlements"
        subtitle={t('Record the insurer’s payment against an approved claim')}
        primaryAction={isMobile ? undefined : action}
      />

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

      {isMobile ? <BottomActionBar>{action}</BottomActionBar> : null}
    </div>
  )
}
