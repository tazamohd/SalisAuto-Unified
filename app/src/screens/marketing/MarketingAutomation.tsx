import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import {
  crmChannelsApi,
  type MarketingAutomationChannel,
  type AutomationMessageRow,
  type MarketingAutomationRuleRow,
  type MarketingAutomationRuleStatus,
  type AutomationRunResult,
  type MarketingAutomationTrigger,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiGap, SettingLine, Stamp, Tag, errorText, useRefresh } from '@/screens/crm/channels-ui'

const TRIGGER_LABEL: Record<MarketingAutomationTrigger, string> = {
  service_due: 'Service due',
  lapsed: 'Customer lapsed',
}
const CHANNEL_LABEL: Record<MarketingAutomationChannel, string> = {
  in_app: 'In-app',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
}
const STATUS_LABEL: Record<MarketingAutomationRuleStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  paused: 'Paused',
  archived: 'Archived',
}
const MESSAGE_STATUS: Record<AutomationMessageRow['status'], string> = {
  delivered: 'In the customer’s app',
  queued: 'Queued — not sent',
  dispatched: 'Handed to the provider',
  failed: 'Failed',
}
const MOVES: Record<MarketingAutomationRuleStatus, { to: MarketingAutomationRuleStatus; label: string }[]> = {
  draft: [{ to: 'active', label: 'Activate' }, { to: 'archived', label: 'Archive' }],
  active: [{ to: 'paused', label: 'Pause' }, { to: 'archived', label: 'Archive' }],
  paused: [{ to: 'active', label: 'Resume' }, { to: 'archived', label: 'Archive' }],
  archived: [],
}

/** Marketing Automation (BLK-013 wave 2, pack AG).
 *
 *  A rule reacts to an event this system records — a vehicle's service
 *  falling due (its last recorded service plus the configured interval,
 *  D-050) or a customer lapsing (no invoice for the configured days, D-017) —
 *  and addresses its message to exactly the customers it selects, once per
 *  occurrence. A birthday trigger is not offered: no birth date is recorded.
 *
 *  Sending is honest. An in-app message is delivered by being in the
 *  customer's own feed (Customer App → Notifications). An SMS or WhatsApp
 *  message goes through the messaging integration; with no provider
 *  configured it stays queued and the run says so — nothing here is ever shown
 *  as sent when it was not. */
export function MarketingAutomation() {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const refresh = useRefresh('crm-automation')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [lastRun, setLastRun] = useState<{ rule: string; result: AutomationRunResult } | null>(null)
  const rules = useQuery({
    queryKey: ['crm-automation', 'rules'],
    queryFn: () => crmChannelsApi!.automationRules(),
    enabled: crmChannelsApi !== null,
  })
  const messages = useQuery({
    queryKey: ['crm-automation', 'messages'],
    queryFn: () => crmChannelsApi!.automationMessages(),
    enabled: crmChannelsApi !== null,
  })
  const mayCreate = can('crm', 'c', role)
  const mayRun = can('crm', 'e', role)

  const header = (
    <FeatureHeader
      icon="Zap"
      title="Marketing Automation"
      subtitle="Rules that message customers when a recorded event happens"
      actions={
        crmChannelsApi && mayCreate ? (
          <Button onClick={() => setCreating(true)}>
            <Icon name="Plus" size={15} />
            {t('New Rule')}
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
          icon="Zap"
          title="Marketing Automation"
          endpoint="GET /crm/automation/rules"
          detail="Rules, their audiences and every message they address are kept by the server. This build has no API configured, so none is shown."
        />
      </div>
    )
  }
  if (rules.isLoading) return <div className="flex flex-col gap-6">{header}<Loading label={t('Loading rules...')} /></div>
  if (rules.isError || !rules.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ErrorState description={rules.error ? errorText(rules.error) : undefined} onRetry={() => void rules.refetch()} />
      </div>
    )
  }
  const data = rules.data

  async function move(rule: MarketingAutomationRuleRow, to: MarketingAutomationRuleStatus) {
    setBusy(rule.id)
    try {
      await crmChannelsApi!.transitionAutomationRule(rule.id, to)
      await refresh()
      toast.show({ title: t('Rule updated'), description: `${rule.name} · ${t(STATUS_LABEL[to])}` })
    } catch (cause) {
      toast.show({ title: t('The rule was not changed'), description: errorText(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  async function run(rule: MarketingAutomationRuleRow) {
    setBusy(rule.id)
    try {
      const result = await crmChannelsApi!.runAutomationRule(rule.id)
      setLastRun({ rule: rule.name, result })
      await refresh()
    } catch (cause) {
      toast.show({ title: t('The rule did not run'), description: errorText(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  const totals = data.totals
  const stats: Stat[] = [
    { label: 'Active Rules', value: totals.active, caption: `${totals.rules} ${t('rules in all')}`, highlight: true },
    { label: 'In-app Delivered', value: totals.delivered, caption: 'In customers’ own feeds', tone: 'info' },
    { label: 'Queued, Not Sent', value: totals.queued, caption: data.transport.configured ? 'Waiting for the provider' : 'No messaging provider configured', tone: 'warning' },
    { label: 'Handed to Provider', value: totals.dispatched, caption: 'Delivery is not reported back' },
  ]

  const columns: Column<MarketingAutomationRuleRow>[] = [
    { header: 'Rule', cell: (r) => <span className="font-medium text-heading">{r.name}</span> },
    { header: 'Trigger', cell: (r) => t(TRIGGER_LABEL[r.trigger]) },
    { header: 'Channel', cell: (r) => t(CHANNEL_LABEL[r.channel]) },
    { header: 'Status', cell: (r) => <Tag tone={r.status === 'active' ? 'blue' : r.status === 'paused' ? 'orange' : 'neutral'}>{t(STATUS_LABEL[r.status])}</Tag> },
    { header: 'Last run', cell: (r) => <Stamp value={r.lastRunAt} /> },
    {
      header: 'Messages',
      cell: (r) => (
        <span dir="ltr" className="font-mono text-[12px]">
          {r.channel === 'in_app' ? r.messages.delivered : `${r.messages.dispatched} / ${r.messages.queued}`}
        </span>
      ),
    },
    {
      header: 'Actions',
      className: 'text-end',
      cell: (r) =>
        mayRun ? (
          <div className="flex flex-wrap justify-end gap-1.5">
            {r.status === 'active' ? (
              <Button size="sm" disabled={busy === r.id} onClick={() => void run(r)} aria-label={`${t('Run now')}: ${r.name}`}>
                {t('Run now')}
              </Button>
            ) : null}
            {MOVES[r.status].map((m) => (
              <Button key={m.to} size="sm" variant="subtle" disabled={busy === r.id} onClick={() => void move(r, m.to)} aria-label={`${t(m.label)}: ${r.name}`}>
                {t(m.label)}
              </Button>
            ))}
          </div>
        ) : null,
    },
  ]

  const messageColumns: Column<AutomationMessageRow>[] = [
    { header: 'When', cell: (m) => <Stamp value={m.createdAt} /> },
    { header: 'Customer', cell: (m) => m.customerName ?? '—' },
    { header: 'Rule', cell: (m) => m.ruleName ?? '—' },
    { header: 'Channel', cell: (m) => t(CHANNEL_LABEL[m.channel]) },
    {
      header: 'State',
      cell: (m) => (
        <Tag tone={m.status === 'queued' || m.status === 'failed' ? 'orange' : 'blue'}>
          {t(MESSAGE_STATUS[m.status])}
          {m.transportMock ? ` · ${t('mock transport')}` : ''}
        </Tag>
      ),
    },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <StatRow stats={stats} />
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="m-0 text-sm font-bold text-heading">{t('Triggers')}</h2>
        <SettingLine
          state={data.triggers.service_due}
          label="Service due"
          value={data.triggers.service_due.value === null ? null : `${data.triggers.service_due.value} ${t('days after the last recorded service')}`}
          unsetEffect="A service-due rule cannot run until the service interval is set."
        />
        <SettingLine
          state={data.triggers.lapsed}
          label="Customer lapsed"
          value={data.triggers.lapsed.value === null ? null : `${data.triggers.lapsed.value} ${t('days without an invoice')}`}
          unsetEffect="A lapsed-customer rule cannot run until the lapse threshold is set."
        />
        <p className="m-0 text-[12.5px] text-muted">
          {t('Birthday messages are not offered: no customer birth date is recorded.')}{' '}
          {data.transport.configured
            ? t('A messaging provider is configured for SMS and WhatsApp.')
            : t('No SMS or WhatsApp provider is configured, so those messages stay queued; in-app messages reach customers’ own feeds.')}
        </p>
      </Card>

      {lastRun ? (
        <Card className="p-4" role="status" aria-live="polite">
          <p className="m-0 text-[13px] text-heading">
            <span className="font-semibold">{lastRun.rule}:</span> {lastRun.result.matched} {t('customers matched')},{' '}
            {lastRun.result.enqueued} {t('new messages')}, {lastRun.result.alreadyMessaged} {t('already messaged')}.{' '}
            {lastRun.result.transport.state === 'unconfigured'
              ? `${t('Not sent: the messaging provider is not configured.')} ${lastRun.result.stillQueued} ${t('still queued')}.`
              : lastRun.result.transport.state === 'dispatched'
                ? `${lastRun.result.dispatched} ${t('handed to the provider')}${lastRun.result.transport.mock ? ` (${t('mock transport — nothing delivered')})` : ''}.`
                : lastRun.result.transport.state === 'not_needed'
                  ? t('Delivered to the customers’ in-app feeds.')
                  : t('Nothing was waiting to be sent.')}
          </p>
        </Card>
      ) : null}

      <DataTable
        caption="Automation rules"
        columns={columns}
        rows={data.rows}
        rowKey={(r) => r.id}
        empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No automation rule has been created yet.')}</p>}
      />
      <h2 className="m-0 text-sm font-bold text-heading">{t('Messages addressed')}</h2>
      {messages.isError ? (
        <ErrorState description={errorText(messages.error)} onRetry={() => void messages.refetch()} />
      ) : (
        <DataTable
          caption="Messages addressed"
          columns={messageColumns}
          rows={messages.data?.rows ?? []}
          loading={messages.isLoading}
          rowKey={(m) => m.id}
          empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No rule has addressed a message yet.')}</p>}
        />
      )}
      {creating ? <NewRuleModal onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

function NewRuleModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefresh('crm-automation')
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState<MarketingAutomationTrigger>('service_due')
  const [channel, setChannel] = useState<MarketingAutomationChannel>('in_app')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = name.trim() !== '' && message.trim() !== ''

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const row = await crmChannelsApi!.createAutomationRule({ name: name.trim(), trigger, channel, message: message.trim() })
      await refresh()
      toast.show({ title: t('Rule created as a draft'), description: row.name })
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
      icon="Zap"
      title={t('New Rule')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button onClick={() => void save()} disabled={!valid || saving}>{saving ? t('Saving...') : t('Save rule')}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Rule name')}</span>
          <Input id="rule-name" value={name} onChange={(event) => setName(event.target.value)} aria-label={t('Rule name')} />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Trigger')}</span>
          <Select id="rule-trigger" value={trigger} onChange={(event) => setTrigger(event.target.value as MarketingAutomationTrigger)} aria-label={t('Trigger')}>
            <option value="service_due">{t('Service due')}</option>
            <option value="lapsed">{t('Customer lapsed')}</option>
          </Select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Channel')}</span>
          <Select id="rule-channel" value={channel} onChange={(event) => setChannel(event.target.value as MarketingAutomationChannel)} aria-label={t('Channel')}>
            <option value="in_app">{t('In-app')}</option>
            <option value="sms">{t('SMS')}</option>
            <option value="whatsapp">{t('WhatsApp')}</option>
          </Select>
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-medium text-muted">{t('Message')}</span>
          <Textarea id="rule-message" rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} aria-label={t('Message')} />
        </label>
        {error ? <p role="alert" className="m-0 text-[13px] text-salis-orange">{error}</p> : null}
      </div>
    </Modal>
  )
}
