import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { referralsApi, RepositoryError, type ReferralOverview, type ReferralRow } from '@/data/repository'
import { ApiRequiredNotice, CustomerPicker, Note, Points, StatusPill } from './crm-loyalty-ui'

const REFERRALS_KEY = ['crm-referrals'] as const

/** Referral Program (BLK-013 wave 2). Was a declarative feature page whose
 *  tiles — "Converted · Became customers", "Rewards Paid · SAR 0.00" — were
 *  literal zeros over nothing.
 *
 *  It now reads `GET /crm/referrals` (`server/src/routes/referrals.ts`): each
 *  customer's referral code, the referrals made with it, and whole-program
 *  counts by status. **A reward is a loyalty ledger entry**: rewarding appends
 *  an `earn` to the referrer's ledger through the same locked, append-only path
 *  every point takes, and a reward later reversed in the ledger is shown as
 *  reversed rather than hidden.
 *
 *  **Named as absent, not zeroed:** a conversion rate — a referred customer is
 *  already a customer row when referred, and nothing records a later
 *  "conversion" — and a money value for rewards, which are points.
 *
 *  RBAC: `crm` — view `v`; issue a code or record a referral `c`; reward or
 *  cancel `e`. */
export function ReferralProgram() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canCreate = can('crm', 'c')
  const canEdit = can('crm', 'e')

  const [codeFor, setCodeFor] = useState('')
  const [code, setCode] = useState('')
  const [referred, setReferred] = useState('')
  const [rewardPoints, setRewardPoints] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const overview = useQuery<ReferralOverview>({
    queryKey: REFERRALS_KEY,
    queryFn: () => referralsApi!.overview(),
    enabled: referralsApi !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Share2" title={t('Referral Program')} subtitle={t('Referral codes, referrals and their rewards')} />
  ) : (
    <PageHeader icon="Share2" title={t('Referral Program')} subtitle={t('Referral codes, referrals and their rewards')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await work()
      void client.invalidateQueries({ queryKey: REFERRALS_KEY })
      void client.invalidateQueries({ queryKey: ['crm-loyalty'] })
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  if (referralsApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Share2"
          title="The referral program needs the live API"
          description="Referral codes and rewards live on the server. This build has no API, so no referral or reward is shown rather than an invented one."
          endpoint="crm/referrals"
        />
      </div>
    )
  }

  if (overview.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6"><Loading label={t('Reading referrals…')} /></Card>
      </div>
    )
  }
  if (overview.error || !overview.data) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState title={t('Could not read referrals')} description={overview.error?.message} onRetry={() => void overview.refetch()} />
        </Card>
      </div>
    )
  }

  const { summary, codes, referrals } = overview.data
  const kpis = [
    { label: t('Referrals'), value: String(summary.referrals), icon: 'Share2' },
    { label: t('Pending Reward'), value: String(summary.pending), icon: 'Clock' },
    { label: t('Rewarded'), value: String(summary.rewarded), icon: 'Gift' },
    { label: t('Reward Points'), value: summary.rewardPoints.toLocaleString('en-US'), icon: 'Coins' },
  ]

  const columns: Column<ReferralRow>[] = [
    { header: 'Referrer', cell: (r) => r.referrerName ?? '—' },
    { header: 'Referred', cell: (r) => r.referredName ?? '—' },
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Status', cell: (r) => <StatusPill status={r.status} /> },
    {
      header: 'Reward',
      cell: (r) =>
        r.rewardPoints != null ? (
          <span>
            <Points value={r.rewardPoints} /> {r.rewardReversed ? <span className="text-muted">({t('reversed')})</span> : null}
          </span>
        ) : r.status === 'pending' && canEdit ? (
          <RewardControls
            value={rewardPoints[r.id] ?? ''}
            onChange={(value) => setRewardPoints((all) => ({ ...all, [r.id]: value }))}
            busy={busy}
            onReward={(points) => void run(() => referralsApi!.reward(r.id, points), 'Referral rewarded')}
            onCancel={() => void run(() => referralsApi!.cancel(r.id), 'Referral cancelled')}
          />
        ) : (
          '—'
        ),
    },
    { header: 'Date', cell: (r) => formatDate(r.createdAt, language) },
  ]

  return (
    <div className={shell}>
      {header}
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        ))}
      </div>
      <Note title="What is not measured">
        {t('No conversion rate is shown: nothing records a referred customer converting beyond being referred. Rewards are loyalty points, not money.')}
        {summary.rewardsReversed > 0 ? (
          <> {t('Rewards reversed in the ledger:')} <span dir="ltr" className="font-mono">{summary.rewardsReversed}</span></>
        ) : null}
      </Note>

      {canCreate ? (
        <Card className="grid gap-4 rounded-2xl p-5 shadow-sm">
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold text-heading">{t('Issue a referral code')}</p>
            <CustomerPicker value={codeFor} onChange={setCodeFor} label="Choose the referring customer" />
            <Button
              size="sm"
              className="justify-self-start"
              disabled={busy || !codeFor}
              onClick={() => void run(() => referralsApi!.issueCode(codeFor), 'Referral code issued').then((ok) => ok && setCodeFor(''))}
            >
              <Icon name="Plus" size={14} /> {t('Issue Code')}
            </Button>
          </div>
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold text-heading">{t('Record a referral')}</p>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={t('Referral code')}
              aria-label={t('Referral code')}
              inputSize="sm"
              className="max-w-[200px]"
              dir="ltr"
            />
            <CustomerPicker value={referred} onChange={setReferred} label="Choose the referred customer" />
            <Button
              size="sm"
              className="justify-self-start"
              disabled={busy || !code.trim() || !referred}
              onClick={() =>
                void run(() => referralsApi!.record({ code: code.trim(), referredCustomerId: referred }), 'Referral recorded').then(
                  (ok) => {
                    if (ok) {
                      setCode('')
                      setReferred('')
                    }
                  },
                )
              }
            >
              <Icon name="UserPlus" size={14} /> {t('Record Referral')}
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="rounded-2xl p-5 shadow-sm">
        <p className="mb-3 text-[13px] font-semibold text-heading">{t('Referral Codes')}</p>
        {codes.length === 0 ? (
          <p className="text-[13px] text-muted">{t('No referral codes issued yet.')}</p>
        ) : (
          <ul className="grid gap-1.5">
            {codes.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate">{row.customerName ?? '—'}</span>
                <span className="flex items-center gap-3">
                  <span dir="ltr" className="font-mono text-body">{row.code}</span>
                  <span className="text-muted" dir="ltr">{row.referrals}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {referrals.length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="Share2" title={t('No referrals yet')} description={t('Referrals appear here once one is recorded with a code.')} />
        </Card>
      ) : (
        <DataTable
          caption="Referrals"
          columns={columns}
          rows={referrals}
          rowKey={(r) => r.id}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.referredName ?? '—'} trailing={<StatusPill status={r.status} />} />
              <MobileCardRow label={t('Referrer')} value={r.referrerName ?? '—'} />
              <MobileCardRow label={t('Reward')} value={r.rewardPoints != null ? <Points value={r.rewardPoints} /> : '—'} />
            </>
          )}
        />
      )}
    </div>
  )
}

function RewardControls({
  value,
  onChange,
  busy,
  onReward,
  onCancel,
}: {
  value: string
  onChange: (value: string) => void
  busy: boolean
  onReward: (points: number) => void
  onCancel: () => void
}) {
  const { t } = usePreferences()
  const points = Number(value)
  const valid = Number.isInteger(points) && points > 0
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="numeric"
        placeholder={t('Points')}
        aria-label={t('Reward points')}
        inputSize="sm"
        className="w-[90px]"
        dir="ltr"
      />
      <Button size="sm" variant="outline" disabled={busy || !valid} onClick={() => onReward(points)}>
        {t('Reward')}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
        {t('Cancel')}
      </Button>
    </span>
  )
}
