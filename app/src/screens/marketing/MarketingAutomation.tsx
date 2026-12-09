import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  automationApi,
  type AutomationChannel,
  type AutomationOverview,
  type AutomationRuleRow,
  type AutomationRunRow,
  type AutomationTriggerId,
} from '@/data/repository'
import { ApiRequiredNotice, MessagingNotice, Note, StatusPill } from './crm-loyalty-ui'
import { refusalText } from '@/lib/refusal-text'

const RULES_KEY = ['crm-automation', 'rules'] as const
const RUNS_KEY = ['crm-automation', 'runs'] as const

const TRIGGER_LABEL: Record<AutomationTriggerId, string> = {
  inactive_days: 'Inactive for N days',
  after_visit: 'N days after a visit',
  service_due: 'Service due (N days since last service)',
  birthday: 'Birthday',
}

/** Marketing Automation (BLK-013 wave 2). Showed an honest `GapCard` naming a
 *  `marketingAutomation` collection that did not exist.
 *
 *  It now reads and writes `marketing_automation_rules` and its append-only run
 *  log (`server/src/routes/marketing-automation.ts`). A run resolves a real
 *  audience from columns that exist — last visit, last service — and sends one
 *  message per customer through A1 messaging:
 *
 *   - **Unconfigured** (the default in every deployment today): the send is
 *     refused with the missing settings named, and the refusal is logged.
 *   - **Mock**: every message is simulated and the run is flagged mock.
 *   - No status ever reads "delivered"; nothing here can observe a delivery.
 *
 *  **Named as absent:** a schedule — nothing runs a rule on a timer, so a rule
 *  runs when staff run it — and a birthday audience: no customer record holds
 *  a date of birth, so a birthday rule is logged as unsupported when run.
 *
 *  RBAC: `crm` — view `v`, create `c`, enable/disable and run `e`. */
export function MarketingAutomation() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canCreate = can('crm', 'c')
  const canEdit = can('crm', 'e')
  const [busy, setBusy] = useState(false)

  const rules = useQuery<AutomationOverview>({
    queryKey: RULES_KEY,
    queryFn: () => automationApi!.rules(),
    enabled: automationApi !== null,
  })
  const runs = useQuery<{ rows: AutomationRunRow[] }>({
    queryKey: RUNS_KEY,
    queryFn: () => automationApi!.runs(),
    enabled: automationApi !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Zap" title={t('Automation')} subtitle={t('Rules that message customers, and what each run did')} />
  ) : (
    <PageHeader icon="Zap" title={t('Automation')} subtitle={t('Rules that message customers, and what each run did')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await work()
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
      return false
    } finally {
      /* A refused run is still logged, so the log refreshes either way. */
      void client.invalidateQueries({ queryKey: ['crm-automation'] })
      setBusy(false)
    }
  }

  if (automationApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Zap"
          title="Marketing automation needs the live API"
          description="Rules, their audiences and their run log live on the server. This build has no API, so nothing is shown rather than invented runs."
          endpoint="crm/automation/rules"
        />
      </div>
    )
  }

  if (rules.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6"><Loading label={t('Reading automation rules…')} /></Card>
      </div>
    )
  }
  if (rules.error || !rules.data) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState title={t('Could not read automation rules')} description={rules.error?.message} onRetry={() => void rules.refetch()} />
        </Card>
      </div>
    )
  }

  const ruleName = new Map(rules.data.rules.map((rule) => [rule.id, rule.name]))

  const ruleColumns: Column<AutomationRuleRow>[] = [
    { header: 'Rule', cell: (r) => r.name },
    { header: 'Trigger', cell: (r) => `${t(TRIGGER_LABEL[r.trigger])}${r.triggerDays != null ? ` · ${r.triggerDays}` : ''}` },
    { header: 'Channel', cell: (r) => (r.channel === 'sms' ? 'SMS' : 'WhatsApp') },
    { header: 'Last Run', cell: (r) => (r.lastRunStatus ? <StatusPill status={r.lastRunStatus} /> : <span className="text-muted">{t('Never run')}</span>) },
    {
      header: 'Actions',
      cell: (r) =>
        canEdit ? (
          <span className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" disabled={busy || !r.enabled} onClick={() => void act(() => automationApi!.run(r.id), 'Rule run logged')}>
              <Icon name="Play" size={14} /> {t('Run Now')}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void act(() => automationApi!.setEnabled(r.id, !r.enabled), r.enabled ? 'Rule disabled' : 'Rule enabled')}>
              {r.enabled ? t('Disable') : t('Enable')}
            </Button>
          </span>
        ) : r.enabled ? (
          t('Enabled')
        ) : (
          t('Disabled')
        ),
    },
  ]

  const runColumns: Column<AutomationRunRow>[] = [
    { header: 'When', cell: (r) => formatDate(r.createdAt, language, DATE_TIME) },
    { header: 'Rule', cell: (r) => ruleName.get(r.ruleId) ?? '—' },
    { header: 'Status', cell: (r) => <StatusPill status={r.status} /> },
    { header: 'Matched', cell: (r) => <span dir="ltr" className="font-mono">{r.matched}</span>, className: 'text-end' },
    { header: 'Dispatched', cell: (r) => <span dir="ltr" className="font-mono">{r.dispatched}</span>, className: 'text-end' },
    { header: 'Detail', cell: (r) => <span className="text-muted">{r.detail ?? ''}</span> },
  ]

  return (
    <div className={shell}>
      {header}
      <MessagingNotice messaging={rules.data.messaging} />
      <Note icon="Clock" title="Rules run when you run them">
        {t('No scheduler runs in this deployment, so nothing fires on its own. A birthday rule cannot resolve an audience: no customer record holds a date of birth.')}
      </Note>

      {canCreate ? <NewRule busy={busy} onCreate={(input) => act(() => automationApi!.create(input), 'Rule created')} /> : null}

      {rules.data.rules.length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="Zap" title={t('No automation rules yet')} description={t('Create a rule to message customers who match it.')} />
        </Card>
      ) : (
        <DataTable
          caption="Automation rules"
          columns={ruleColumns}
          rows={rules.data.rules}
          rowKey={(r) => r.id}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.name} trailing={r.lastRunStatus ? <StatusPill status={r.lastRunStatus} /> : undefined} />
              <MobileCardRow label={t('Trigger')} value={t(TRIGGER_LABEL[r.trigger])} />
              <MobileCardRow label={t('Channel')} value={r.channel === 'sms' ? 'SMS' : 'WhatsApp'} />
              {canEdit ? (
                <Button size="sm" variant="outline" disabled={busy || !r.enabled} onClick={() => void act(() => automationApi!.run(r.id), 'Rule run logged')}>
                  <Icon name="Play" size={14} /> {t('Run Now')}
                </Button>
              ) : null}
            </>
          )}
        />
      )}

      <Card className="rounded-2xl p-5 shadow-sm">
        <p className="mb-3 text-[13px] font-semibold text-heading">{t('Run Log')}</p>
        {runs.isLoading ? (
          <Loading />
        ) : runs.error ? (
          <ErrorState description={refusalText(runs.error, t, rtl)} onRetry={() => void runs.refetch()} />
        ) : (runs.data?.rows.length ?? 0) === 0 ? (
          <p className="text-[13px] text-muted">{t('No rule has been run yet.')}</p>
        ) : (
          <DataTable
            caption="Automation runs"
            columns={runColumns}
            rows={runs.data!.rows}
            rowKey={(r) => r.id}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={ruleName.get(r.ruleId) ?? '—'} trailing={<StatusPill status={r.status} />} />
                <MobileCardRow label={t('Matched')} value={String(r.matched)} />
                <MobileCardRow label={t('Dispatched')} value={String(r.dispatched)} />
              </>
            )}
          />
        )}
      </Card>
    </div>
  )
}

function NewRule({
  busy,
  onCreate,
}: {
  busy: boolean
  onCreate: (input: {
    name: string
    trigger: AutomationTriggerId
    triggerDays: number | null
    channel: AutomationChannel
    template: string
  }) => Promise<boolean>
}) {
  const { t } = usePreferences()
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState<AutomationTriggerId>('inactive_days')
  const [days, setDays] = useState('90')
  const [channel, setChannel] = useState<AutomationChannel>('sms')
  const [template, setTemplate] = useState('')
  const needsDays = trigger !== 'birthday'
  const dayCount = Number(days)
  const valid =
    name.trim() && template.trim() && (!needsDays || (Number.isInteger(dayCount) && dayCount >= 1 && dayCount <= 3650))

  const submit = async () => {
    const ok = await onCreate({
      name: name.trim(),
      trigger,
      triggerDays: needsDays ? dayCount : null,
      channel,
      template: template.trim(),
    })
    if (ok) {
      setName('')
      setTemplate('')
    }
  }

  return (
    <Card className="grid gap-3 rounded-2xl p-5 shadow-sm">
      <p className="text-[13px] font-semibold text-heading">{t('New Rule')}</p>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Rule name')} aria-label={t('Rule name')} inputSize="sm" maxLength={200} />
      <div className="flex flex-wrap gap-2">
        <Select value={trigger} onChange={(e) => setTrigger(e.target.value as AutomationTriggerId)} aria-label={t('Trigger')}>
          <option value="inactive_days">{t('Inactive for N days')}</option>
          <option value="after_visit">{t('N days after a visit')}</option>
          <option value="service_due">{t('Service due (N days since last service)')}</option>
          <option value="birthday">{t('Birthday')}</option>
        </Select>
        {needsDays ? (
          <Input value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" aria-label={t('Days')} placeholder={t('Days')} inputSize="sm" className="w-[100px]" dir="ltr" />
        ) : null}
        <Select value={channel} onChange={(e) => setChannel(e.target.value as AutomationChannel)} aria-label={t('Channel')}>
          <option value="sms">SMS</option>
          <option value="whatsapp">WhatsApp</option>
        </Select>
      </div>
      <Textarea
        value={template}
        onChange={(e) => setTemplate(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder={t('Message text — {name} is replaced with the customer name')}
        aria-label={t('Message text')}
      />
      <Button size="sm" className="justify-self-start" disabled={busy || !valid} onClick={() => void submit()}>
        <Icon name="Plus" size={14} /> {t('Create Rule')}
      </Button>
    </Card>
  )
}
