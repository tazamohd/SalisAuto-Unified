import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import { crmChannelsApi, type LoyaltyEntry, type LoyaltyMember } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiGap, Points, Stamp, Tag, errorText, sar, useRefresh } from './channels-ui'

const KIND_LABEL: Record<LoyaltyEntry['kind'], string> = {
  earn: 'Earned',
  redeem: 'Redeemed',
  adjust: 'Adjustment',
  expire: 'Expired',
}

/** Customer Loyalty (BLK-013 wave 2, pack AG) — one customer's points.
 *
 *  The balance is never stored: `GET /crm/loyalty/customers/:id` sums the
 *  customer's entries in the append-only ledger. Staff with `crm:c` record a
 *  redemption (refused above the balance, valued by the server at the
 *  configured point value, D-141) or award a paid invoice that earned nothing
 *  (the earn rate, D-140, decides the points); `crm:e` holders record a
 *  signed adjustment, which must say why. Entries are never edited or
 *  deleted — a mistake is corrected by another entry. */
export function CustomerLoyalty() {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const refresh = useRefresh('crm-loyalty')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [kind, setKind] = useState<'redeem' | 'adjust'>('redeem')
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const members = useQuery({
    queryKey: ['crm-loyalty', 'members', search.trim()],
    queryFn: () => crmChannelsApi!.loyaltyMembers(search.trim() || undefined),
    enabled: crmChannelsApi !== null,
  })
  const account = useQuery({
    queryKey: ['crm-loyalty', 'account', selected],
    queryFn: () => crmChannelsApi!.loyaltyAccount(selected!),
    enabled: crmChannelsApi !== null && selected !== null,
  })
  const mayRecord = can('crm', 'c', role)
  const mayAdjust = can('crm', 'e', role)

  const header = <FeatureHeader icon="Star" title="Customer Loyalty" subtitle="Each customer's points, from the ledger" />

  if (crmChannelsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="Star"
          title="Customer Loyalty"
          endpoint="GET /crm/loyalty/customers/:id"
          detail="A customer's balance is summed by the server from the points ledger. This build has no API configured, so no balance is shown and no points can be recorded."
        />
      </div>
    )
  }

  async function record(input: Parameters<NonNullable<typeof crmChannelsApi>['recordLoyaltyEntry']>[0]) {
    setSaving(true)
    try {
      await crmChannelsApi!.recordLoyaltyEntry(input)
      await refresh()
      setPoints('')
      setReason('')
      toast.show({ title: t('Points recorded'), description: account.data?.customer.name })
    } catch (cause) {
      toast.show({ title: t('The points were not recorded'), description: errorText(cause), error: true })
    } finally {
      setSaving(false)
    }
  }

  const memberColumns: Column<LoyaltyMember>[] = [
    { header: 'Customer', cell: (m) => <span className="font-medium text-heading">{m.name}</span> },
    { header: 'Phone', cell: (m) => m.phone, code: true },
    { header: 'Balance', cell: (m) => <span dir="ltr" className="font-mono">{m.balance}</span>, className: 'text-end' },
    { header: 'Tier', cell: (m) => m.tier ?? '—' },
  ]

  const entryColumns: Column<LoyaltyEntry>[] = [
    { header: 'When', cell: (e) => <Stamp value={e.createdAt} /> },
    { header: 'Kind', cell: (e) => <Tag tone={e.kind === 'earn' ? 'blue' : e.kind === 'adjust' ? 'navy' : 'orange'}>{t(KIND_LABEL[e.kind])}</Tag> },
    { header: 'Points', cell: (e) => <Points value={e.points} />, className: 'text-end' },
    { header: 'Invoice', cell: (e) => e.invoiceCode ?? '—', code: true },
    { header: 'Value', cell: (e) => (e.valueHalalas === null ? '—' : sar(e.valueHalalas)), className: 'text-end' },
    { header: 'Reason', cell: (e) => e.reason ?? '—' },
    { header: 'By', cell: (e) => e.actorName ?? '—' },
  ]

  const data = account.data
  const parsedPoints = Number(points)
  const pointsValid = /^-?\d+$/.test(points.trim()) && parsedPoints !== 0 && (kind === 'adjust' || parsedPoints > 0)
  const stats: Stat[] = data
    ? [
        { label: 'Balance', value: data.standing.balance.toLocaleString('en-US'), caption: 'Points available', highlight: true },
        {
          label: 'Worth',
          value: data.standing.valueHalalas === null ? t('Not configured') : sar(data.standing.valueHalalas),
          caption: data.standing.valueHalalas === null ? 'Needs a point value (D-141)' : 'At the configured point value',
          tone: data.standing.valueHalalas === null ? 'warning' : 'info',
        },
        { label: 'Lifetime Earned', value: data.standing.lifetimeEarned.toLocaleString('en-US'), caption: 'Decides the tier' },
        {
          label: 'Tier',
          value: data.standing.tier ?? (data.config.tiers.configured ? t('None yet') : t('Not configured')),
          caption: data.standing.nextTier ? `${data.standing.nextTier.pointsToGo} ${t('points to')} ${data.standing.nextTier.name}` : data.config.tiers.configured ? 'Top tier reached' : 'No tiers set (D-142)',
        },
      ]
    : []

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card className="flex flex-col gap-3 p-4">
          <label htmlFor="loyalty-search" className="text-[12px] font-medium text-muted">{t('Find a customer')}</label>
          <Input
            id="loyalty-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Search by name or phone')}
            aria-label={t('Search by name or phone')}
          />
          {members.isError ? (
            <ErrorState description={errorText(members.error)} onRetry={() => void members.refetch()} />
          ) : (
            <DataTable
              caption="Loyalty members"
              columns={memberColumns}
              rows={members.data?.rows ?? []}
              loading={members.isLoading}
              rowKey={(m) => m.customerId}
              onRowClick={(m) => setSelected(m.customerId)}
              empty={
                <p className="m-0 p-4 text-center text-[13px] text-muted">
                  {search.trim() ? t('No customer matches that search.') : t('No customer has any points yet. Search to find one.')}
                </p>
              }
            />
          )}
        </Card>

        <div className="flex flex-col gap-4">
          {selected === null ? (
            <Card className="p-4">
              <EmptyState icon="Star" title={t('Choose a customer')} description={t('Pick a customer to see their balance and every entry behind it.')} />
            </Card>
          ) : account.isLoading ? (
            <Loading label={t('Loading the account...')} />
          ) : account.isError || !data ? (
            <ErrorState description={account.error ? errorText(account.error) : undefined} onRetry={() => void account.refetch()} />
          ) : (
            <>
              <h2 className="m-0 font-display text-lg font-bold text-heading">{data.customer.name}</h2>
              <StatRow stats={stats} />
              {data.config.earnHalalasPerPoint.configured ? null : (
                <p className="m-0 text-[13px] text-muted" role="status">
                  {t('No earn rate is configured (D-140), so paid invoices earn no points yet.')}
                </p>
              )}

              {mayRecord && data.earnableInvoices.length > 0 ? (
                <Card className="flex flex-col gap-2 p-4">
                  <h3 className="m-0 text-sm font-bold text-heading">{t('Paid invoices that earned nothing')}</h3>
                  {data.earnableInvoices.map((inv) => (
                    <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span>
                        <span dir="ltr" className="font-mono">{inv.code}</span> · {sar(inv.totalHalalas)}
                      </span>
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => void record({ kind: 'earn', customerId: data.customer.id, invoiceId: inv.id })}>
                        {t('Award')} {inv.points} {t('points')}
                      </Button>
                    </div>
                  ))}
                </Card>
              ) : null}

              {mayRecord ? (
                <Card className="p-4">
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(event) => {
                      event.preventDefault()
                      if (!pointsValid) return
                      if (kind === 'redeem') {
                        void record({ kind: 'redeem', customerId: data.customer.id, points: parsedPoints, ...(reason.trim() ? { reason: reason.trim() } : {}) })
                      } else if (reason.trim()) {
                        void record({ kind: 'adjust', customerId: data.customer.id, points: parsedPoints, reason: reason.trim() })
                      }
                    }}
                  >
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted">{t('Entry')}</span>
                      <Select id="loyalty-kind" value={kind} onChange={(event) => setKind(event.target.value as 'redeem' | 'adjust')} aria-label={t('Entry')}>
                        <option value="redeem">{t('Redeem points')}</option>
                        {mayAdjust ? <option value="adjust">{t('Adjust (±)')}</option> : null}
                      </Select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted">{t('Points')}</span>
                      <Input id="loyalty-points" dir="ltr" inputMode="numeric" value={points} onChange={(event) => setPoints(event.target.value)} aria-label={t('Points')} className="w-28 font-mono" />
                    </label>
                    <label className="flex min-w-[12rem] flex-1 flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted">{kind === 'adjust' ? t('Reason (required)') : t('Reason')}</span>
                      <Input id="loyalty-reason" value={reason} onChange={(event) => setReason(event.target.value)} aria-label={t('Reason')} />
                    </label>
                    <Button type="submit" disabled={saving || !pointsValid || (kind === 'adjust' && !reason.trim())}>
                      <Icon name="Check" size={15} />
                      {saving ? t('Saving...') : t('Record')}
                    </Button>
                  </form>
                </Card>
              ) : null}

              <DataTable
                caption="Points history"
                columns={entryColumns}
                rows={data.entries}
                rowKey={(e) => e.id}
                empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No points history for this customer yet.')}</p>}
              />
              {data.truncated ? <p className="m-0 text-[12.5px] text-muted">{t('Only the most recent entries are listed; the balance counts every entry.')}</p> : null}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
