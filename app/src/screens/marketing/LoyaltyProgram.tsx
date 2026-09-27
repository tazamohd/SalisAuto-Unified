import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import { crmChannelsApi, type LoyaltyTierDef } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NumberSettingForm, useSetOrgDecision } from '@/screens/compliance/shared'
import { ApiGap, SettingLine, errorText, sar, useRefresh } from '@/screens/crm/channels-ui'

const REFRESH = [['crm-loyalty']] as const

/** Loyalty Program (BLK-013 wave 2, pack AG) — the programme's rules and its
 *  totals.
 *
 *  Points live in `loyalty_entries`, an append-only ledger (earn · redeem ·
 *  adjust · expire). Nothing here is a stored balance: every total is the
 *  server's sum over that ledger (`GET /crm/loyalty/summary`). The rules are
 *  the organization's to set and have no defaults — the earn rate (D-140), the
 *  value of a point (D-141), the tiers (D-142) and point expiry (D-143). Until
 *  the earn rate is set, a paid invoice earns nothing and this screen says so;
 *  until a point value is set, a balance has no money value and nothing can be
 *  redeemed. Per-customer balances and history are on Customer Loyalty. */
export function LoyaltyProgram() {
  const { t } = usePreferences()
  const { role } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const refresh = useRefresh('crm-loyalty')
  const [expiring, setExpiring] = useState(false)
  const summary = useQuery({
    queryKey: ['crm-loyalty', 'summary'],
    queryFn: () => crmChannelsApi!.loyaltySummary(),
    enabled: crmChannelsApi !== null,
  })
  const mayConfigure = can('crm', 'e', role)

  const header = (
    <FeatureHeader
      icon="Award"
      title="Loyalty Program"
      subtitle="Points earned on paid invoices, their value, tiers and expiry"
      actions={
        <Button variant="outline" onClick={() => navigate('/customer-loyalty')}>
          <Icon name="Users" size={15} />
          {t('Customer balances')}
        </Button>
      }
    />
  )

  if (crmChannelsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="Award"
          title="Loyalty Program"
          endpoint="GET /crm/loyalty/summary"
          detail="Loyalty points are a ledger kept by the server, and every total here is summed from it. This build has no API configured, so no figure is shown."
        />
      </div>
    )
  }

  if (summary.isLoading) return <div className="flex flex-col gap-6">{header}<Loading label={t('Loading the loyalty programme...')} /></div>
  if (summary.isError || !summary.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState description={summary.error ? errorText(summary.error) : undefined} onRetry={() => void summary.refetch()} />
      </div>
    )
  }

  const data = summary.data
  const { config, totals } = data
  const stats: Stat[] = [
    { label: 'Members', value: totals.members, caption: 'Customers with any points history', highlight: true },
    { label: 'Points Outstanding', value: totals.outstandingPoints.toLocaleString('en-US'), caption: 'Earned and not yet spent or expired', tone: 'info' },
    {
      label: 'Outstanding Value',
      value: totals.outstandingValueHalalas === null ? t('Not configured') : sar(totals.outstandingValueHalalas),
      caption: totals.outstandingValueHalalas === null ? 'Needs a point value (D-141)' : 'At the configured point value',
      tone: totals.outstandingValueHalalas === null ? 'warning' : undefined,
    },
    { label: 'Points Redeemed', value: totals.redeemedPoints.toLocaleString('en-US'), caption: `${sar(totals.redeemedValueHalalas)}` },
  ]

  async function runExpiry() {
    setExpiring(true)
    try {
      const result = await crmChannelsApi!.runLoyaltyExpiry()
      await refresh()
      toast.show({
        title: t('Expiry run complete'),
        description: `${result.pointsExpired} ${t('points')} · ${result.customersAffected} ${t('customers')}`,
      })
    } catch (cause) {
      toast.show({ title: t('Points were not expired'), description: errorText(cause), error: true })
    } finally {
      setExpiring(false)
    }
  }

  const tierColumns: Column<{ name: string; minPoints: number; members: number }>[] = [
    { header: 'Tier', cell: (r) => (r.name ? r.name : t('Below the first tier')) },
    { header: 'From (lifetime points)', cell: (r) => (r.name ? r.minPoints.toLocaleString('en-US') : '—'), code: true },
    { header: 'Members', cell: (r) => r.members, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {data.autoEarn ? null : (
        <p className="m-0 rounded-lg border border-border bg-tint-orange px-4 py-3 text-[13px] text-heading" role="status">
          {t('No points are being earned automatically: the organization has not set an earn rate yet (D-140). Paid invoices will earn points from the moment it is set.')}
        </p>
      )}
      <StatRow stats={stats} />

      <Card className="flex flex-col gap-3 p-5">
        <h2 className="m-0 text-sm font-bold text-heading">{t('Programme rules')}</h2>
        <SettingLine
          state={config.earnHalalasPerPoint}
          label="Earn rate"
          value={config.earnHalalasPerPoint.value === null ? null : `${t('1 point per')} ${sar(config.earnHalalasPerPoint.value)}`}
          unsetEffect="Paid invoices earn no points until this is set."
        >
          {mayConfigure ? (
            <NumberSettingForm
              settingKey="portal.loyaltyEarnHalalasPerPoint"
              label="Halalas of a paid invoice per point"
              current={config.earnHalalasPerPoint.value}
              min={1}
              max={100_000_000}
              refresh={REFRESH}
            />
          ) : null}
        </SettingLine>
        <SettingLine
          state={config.pointValueHalalas}
          label="Point value"
          value={config.pointValueHalalas.value === null ? null : `${sar(config.pointValueHalalas.value)} ${t('per point')}`}
          unsetEffect="Balances have no money value and points cannot be redeemed until this is set."
        >
          {mayConfigure ? (
            <NumberSettingForm
              settingKey="portal.loyaltyPointValueHalalas"
              label="Halalas per redeemed point"
              current={config.pointValueHalalas.value}
              min={1}
              max={100_000}
              refresh={REFRESH}
            />
          ) : null}
        </SettingLine>
        <SettingLine
          state={config.expiryDays}
          label="Point expiry"
          value={config.expiryDays.value === null ? null : `${config.expiryDays.value} ${t('days after they are earned')}`}
          unsetEffect="Points never expire until this is set."
        >
          {mayConfigure ? (
            <NumberSettingForm
              settingKey="portal.loyaltyPointsExpiryDays"
              label="Days until unspent points expire"
              current={config.expiryDays.value}
              min={1}
              max={3650}
              refresh={REFRESH}
            />
          ) : null}
          {config.expiryDays.configured ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[13px] text-muted">
                {t('Points past expiry now:')}{' '}
                <span dir="ltr" className="font-mono font-semibold text-heading">{totals.expirablePoints ?? 0}</span>
              </span>
              {mayConfigure ? (
                <Button size="sm" variant="outline" disabled={expiring || !totals.expirablePoints} onClick={() => void runExpiry()}>
                  {expiring ? t('Expiring...') : t('Expire aged points')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </SettingLine>
        <SettingLine
          state={config.tiers}
          label="Tiers"
          value={config.tiers.value === null ? null : config.tiers.value.map((tier) => `${tier.name} ≥ ${tier.minPoints}`).join(' · ')}
          unsetEffect="No tier is shown for any customer until tiers are set."
        >
          {mayConfigure ? <TierForm current={config.tiers.value} /> : null}
        </SettingLine>
      </Card>

      {data.tiers ? (
        <DataTable caption="Members by tier" columns={tierColumns} rows={data.tiers} rowKey={(r) => r.name || 'none'} />
      ) : null}

      {totals.unearnedPaidInvoices ? (
        <p className="m-0 text-[13px] text-muted">
          {totals.unearnedPaidInvoices} {t('paid invoices have earned no points — they were paid before the earn rate was set. Award them from Customer Loyalty.')}
        </p>
      ) : null}
      <p className="m-0 text-[12.5px] text-muted">
        {t('Every figure is summed by the server from the points ledger. A redemption is recorded with its value at the configured point value; applying that value as a discount on an invoice is done on the invoice itself.')}
      </p>
    </div>
  )
}

/** Tier names and the lifetime points each starts at. Lifetime earned points,
 *  not the balance, so spending points never demotes a customer. */
function TierForm({ current }: { current: LoyaltyTierDef[] | null }) {
  const { t } = usePreferences()
  const toast = useToast()
  const set = useSetOrgDecision('portal.loyaltyTiers', REFRESH)
  const [rows, setRows] = useState<{ name: string; minPoints: string }[]>(
    current?.map((r) => ({ name: r.name, minPoints: String(r.minPoints) })) ?? [{ name: '', minPoints: '' }],
  )
  const parsed = rows.map((r) => ({ name: r.name.trim(), minPoints: Number(r.minPoints) }))
  const valid =
    parsed.length > 0 &&
    parsed.every((r, i) => r.name.length > 0 && /^\d+$/.test(rows[i]!.minPoints.trim())) &&
    new Set(parsed.map((r) => r.minPoints)).size === parsed.length

  async function save() {
    try {
      await set.mutateAsync(parsed)
      toast.show({ title: t('Setting saved'), description: t('Tiers') })
    } catch (cause) {
      toast.show({ title: t('Could not save the setting'), description: errorText(cause), error: true })
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <Input
            inputSize="sm"
            value={row.name}
            aria-label={`${t('Tier name')} ${index + 1}`}
            placeholder={t('Tier name')}
            onChange={(event) => setRows(rows.map((r, i) => (i === index ? { ...r, name: event.target.value } : r)))}
            className="w-40"
          />
          <Input
            inputSize="sm"
            dir="ltr"
            inputMode="numeric"
            value={row.minPoints}
            aria-label={`${t('Lifetime points to reach it')} ${index + 1}`}
            placeholder={t('Lifetime points to reach it')}
            onChange={(event) => setRows(rows.map((r, i) => (i === index ? { ...r, minPoints: event.target.value } : r)))}
            className="w-40 font-mono"
          />
          {rows.length > 1 ? (
            <Button size="sm" variant="subtle" aria-label={`${t('Remove tier')} ${index + 1}`} onClick={() => setRows(rows.filter((_, i) => i !== index))}>
              <Icon name="X" size={13} />
            </Button>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={rows.length >= 10} onClick={() => setRows([...rows, { name: '', minPoints: '' }])}>
          <Icon name="Plus" size={13} />
          {t('Add tier')}
        </Button>
        <Button size="sm" disabled={!valid || set.isPending} onClick={() => void save()}>
          {set.isPending ? t('Saving...') : t('Save tiers')}
        </Button>
      </div>
    </div>
  )
}
