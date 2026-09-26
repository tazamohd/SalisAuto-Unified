import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import { crmChannelsApi, type ReferralRow, type ReferralStatus } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NumberSettingForm } from '@/screens/compliance/shared'
import { ApiGap, CustomerPicker, SettingLine, Stamp, Tag, errorText, sar, useRefresh } from './channels-ui'

const STATUS_LABEL: Record<ReferralStatus, string> = {
  invited: 'Invited',
  converted: 'Converted',
  rewarded: 'Rewarded',
  cancelled: 'Cancelled',
}

/** Referral Program (BLK-013 wave 2, pack AG).
 *
 *  A referral names the customer who referred someone and the person they
 *  referred — a customer already, or a name and phone until they become one.
 *  It moves invited → converted → rewarded (or cancelled), as the contract's
 *  `REFERRAL_TRANSITIONS` table allows and the server enforces. Converting
 *  needs the customer record the referred person became; rewarding snapshots
 *  the organization's configured reward (D-144) and is refused while none is
 *  set. A person can be referred once. Totals are the server's. */
export function ReferralProgram() {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const refresh = useRefresh('crm-referrals')
  const [creating, setCreating] = useState(false)
  const [converting, setConverting] = useState<ReferralRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['crm-referrals'],
    queryFn: () => crmChannelsApi!.referrals(),
    enabled: crmChannelsApi !== null,
  })
  const mayCreate = can('crm', 'c', role)
  const mayMove = can('crm', 'e', role)

  const header = (
    <FeatureHeader
      icon="Share2"
      title="Referral Program"
      subtitle="Who referred whom, and whether it converted"
      actions={
        crmChannelsApi && mayCreate ? (
          <Button onClick={() => setCreating(true)}>
            <Icon name="Plus" size={15} />
            {t('Record Referral')}
          </Button>
        ) : null
      }
    />
  )

  if (crmChannelsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="Share2"
          title="Referral Program"
          endpoint="GET /crm/referrals"
          detail="Referrals are recorded by the server. This build has no API configured, so none is shown and none can be recorded."
        />
      </div>
    )
  }
  if (list.isLoading) return <div className="flex flex-col gap-6">{header}<Loading label={t('Loading referrals...')} /></div>
  if (list.isError || !list.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState description={list.error ? errorText(list.error) : undefined} onRetry={() => void list.refetch()} />
      </div>
    )
  }

  const data = list.data
  async function move(row: ReferralRow, to: ReferralStatus, referredCustomerId?: string) {
    setBusy(row.id)
    try {
      await crmChannelsApi!.transitionReferral(row.id, to, referredCustomerId)
      await refresh()
      toast.show({ title: t('Referral updated'), description: `${row.code} · ${t(STATUS_LABEL[to])}` })
    } catch (cause) {
      toast.show({ title: t('The referral was not changed'), description: errorText(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  const stats: Stat[] = [
    { label: 'Referrals', value: data.totals.total, caption: 'Recorded', highlight: true },
    { label: 'Converted', value: data.totals.converted + data.totals.rewarded, caption: 'Became customers', tone: 'info' },
    { label: 'Awaiting Reward', value: data.totals.converted, caption: 'Converted, not yet rewarded', tone: 'warning' },
    { label: 'Rewards Given', value: sar(data.totals.rewardedHalalas), caption: `${data.totals.rewarded} ${t('referrals')}` },
  ]

  const actions = (row: ReferralRow) => {
    if (!mayMove) return null
    const pending = busy === row.id
    const buttons = []
    if (row.status === 'invited') {
      buttons.push(
        <Button key="convert" size="sm" variant="outline" disabled={pending} onClick={() => (row.referredCustomerId ? void move(row, 'converted') : setConverting(row))}>
          {t('Mark converted')}
        </Button>,
      )
    }
    if (row.status === 'converted') {
      buttons.push(
        <Button
          key="reward"
          size="sm"
          disabled={pending || !data.reward.configured}
          title={data.reward.configured ? undefined : t('No reward is configured (D-144)')}
          onClick={() => void move(row, 'rewarded')}
        >
          {t('Mark rewarded')}
        </Button>,
      )
    }
    if (row.status === 'invited' || row.status === 'converted') {
      buttons.push(
        <Button key="cancel" size="sm" variant="subtle" disabled={pending} onClick={() => void move(row, 'cancelled')}>
          {t('Cancel')}
        </Button>,
      )
    }
    return buttons.length ? <div className="flex flex-wrap justify-end gap-1.5">{buttons}</div> : null
  }

  const columns: Column<ReferralRow>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Referred by', cell: (r) => <span className="font-medium text-heading">{r.referrerName ?? '—'}</span> },
    { header: 'Referred', cell: (r) => `${r.referredName}${r.referredCustomerId ? '' : ` (${t('not a customer yet')})`}` },
    { header: 'Status', cell: (r) => <Tag tone={r.status === 'converted' ? 'orange' : r.status === 'rewarded' ? 'blue' : 'neutral'}>{t(STATUS_LABEL[r.status])}</Tag> },
    { header: 'Recorded', cell: (r) => <Stamp value={r.createdAt} /> },
    { header: 'Reward', cell: (r) => (r.rewardHalalas === null ? '—' : sar(r.rewardHalalas)), className: 'text-end' },
    { header: 'Actions', cell: (r) => actions(r), className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <StatRow stats={stats} />
      <SettingLine
        state={data.reward}
        label="Referral reward"
        value={data.reward.value === null ? null : sar(data.reward.value)}
        unsetEffect="Referrals can be recorded and converted, but none can be marked rewarded until the reward is set."
      >
        {mayMove ? (
          <NumberSettingForm
            settingKey="crm.referralRewardHalalas"
            label="Reward in halalas"
            current={data.reward.value}
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            refresh={[['crm-referrals']]}
          />
        ) : null}
      </SettingLine>
      <DataTable
        caption="Referrals"
        columns={columns}
        rows={data.rows}
        rowKey={(r) => r.id}
        empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No referral has been recorded yet.')}</p>}
      />
      <p className="m-0 text-[12.5px] text-muted">
        {t('Paying the reward out happens outside this system; marking a referral rewarded records the configured amount against it.')}
      </p>
      {creating ? <NewReferralModal onClose={() => setCreating(false)} /> : null}
      {converting ? (
        <ConvertModal
          row={converting}
          onClose={() => setConverting(null)}
          onConvert={async (customerId) => {
            await move(converting, 'converted', customerId)
            setConverting(null)
          }}
        />
      ) : null}
    </div>
  )
}

function NewReferralModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefresh('crm-referrals')
  const [referrer, setReferrer] = useState('')
  const [referred, setReferred] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = referrer !== '' && (referred !== '' || name.trim() !== '') && referred !== referrer

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const row = await crmChannelsApi!.createReferral({
        referrerCustomerId: referrer,
        ...(referred ? { referredCustomerId: referred } : { referredName: name.trim(), ...(phone.trim() ? { referredPhone: phone.trim() } : {}) }),
      })
      await refresh()
      toast.show({ title: t('Referral recorded'), description: row.code })
      onClose()
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Share2"
      title={t('Record Referral')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button onClick={() => void save()} disabled={!valid || saving}>{saving ? t('Saving...') : t('Save referral')}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <CustomerPicker id="referral-referrer" label="Referred by (customer)" value={referrer} onChange={(id) => setReferrer(id)} />
        <CustomerPicker id="referral-referred" label="Referred customer, if already one" value={referred} onChange={(id) => setReferred(id)} />
        {referred ? null : (
          <>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-medium text-muted">{t('Referred person’s name')}</span>
              <Input id="referral-name" value={name} onChange={(event) => setName(event.target.value)} aria-label={t('Referred person’s name')} />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-medium text-muted">{t('Phone')}</span>
              <Input id="referral-phone" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} aria-label={t('Phone')} />
            </label>
          </>
        )}
        {error ? <p role="alert" className="m-0 text-[13px] text-salis-orange">{error}</p> : null}
      </div>
    </Modal>
  )
}

function ConvertModal({ row, onClose, onConvert }: { row: ReferralRow; onClose: () => void; onConvert: (customerId: string) => Promise<void> }) {
  const { t } = usePreferences()
  const [customerId, setCustomerId] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="UserCheck"
      title={t('Mark converted')}
      description={`${row.code} · ${row.referredName}`}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button
            disabled={!customerId || saving}
            onClick={async () => {
              setSaving(true)
              await onConvert(customerId)
              setSaving(false)
            }}
          >
            {t('Mark converted')}
          </Button>
        </>
      }
    >
      <Card className="p-0 shadow-none">
        <CustomerPicker id="referral-became" label="The customer record they became" value={customerId} onChange={(id) => setCustomerId(id)} />
      </Card>
    </Modal>
  )
}
