import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import {
  aiApi,
  type AutomationCondition,
  type AutomationEvent,
  type AutomationRule,
  type AutomationRuleCreate,
} from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AiApiGap, aiErrorMessage } from '../ai/AiShared'

/** Automation Rules (batch 8, AI3) — event → condition → action.
 *
 *  Replaces the GAP state this screen showed while no rule engine existed.
 *  The engine is deliberately narrow and the screen says so: a rule may only
 *  notify, assign an unassigned job card, or create a draft (a `draft`
 *  requisition or a `todo` CRM task) — never approve, pay, move stock or
 *  change a workflow stage. Rules act only while the organization's kill
 *  switch (Model Settings) is on; off, a matching rule is logged as
 *  "killed" and does nothing. Every evaluation is in the run log below.
 *
 *  `AI-Automation` renders this same screen: one automation surface. */

const EVENTS: { value: AutomationEvent; label: string; fields: string[] }[] = [
  { value: 'job.created', label: 'Job card created', fields: ['service', 'priority', 'status', 'customerName'] },
  { value: 'job.stage_changed', label: 'Job card stage changed', fields: ['stage', 'status', 'service', 'priority'] },
  { value: 'appointment.created', label: 'Appointment booked', fields: ['bay', 'serviceLabel', 'scheduledDate'] },
  { value: 'estimate.created', label: 'Estimate created', fields: ['totalHalalas', 'status'] },
  { value: 'part.low_stock', label: 'Part at or below reorder level', fields: ['sku', 'available', 'reorderLevel'] },
]

const OPS: { value: AutomationCondition['op']; label: string }[] = [
  { value: 'eq', label: 'equals' },
  { value: 'neq', label: 'does not equal' },
  { value: 'gt', label: 'is greater than' },
  { value: 'gte', label: 'is at least' },
  { value: 'lt', label: 'is less than' },
  { value: 'lte', label: 'is at most' },
  { value: 'contains', label: 'contains' },
]

const ACTION_LABEL: Record<AutomationRule['action'], string> = {
  notify: 'Notify',
  assign: 'Assign a technician',
  create_draft: 'Create a draft',
}

const OUTCOME_LABEL: Record<string, string> = {
  done: 'Done',
  skipped: 'Skipped',
  failed: 'Failed',
  killed: 'Kill switch off',
  dry_run: 'Dry run',
}

export function AutomationRules() {
  const { t, language } = usePreferences()
  /* Action-level RBAC (S3-3): the routes require `aiadmin:c` to create a rule,
   * `aiadmin:e` to toggle one and `aiadmin:d` to delete one
   * (`server/src/routes/ai.ts`) — the same module this screen is mapped to.
   * Controls the role lacks are hidden, not disabled. */
  const { can } = useSession()
  const mayCreate = can('aiadmin', 'c')
  const mayToggle = can('aiadmin', 'e')
  const mayDelete = can('aiadmin', 'd')
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()

  const rules = useQuery({ queryKey: ['ai', 'automation', 'rules'], queryFn: () => aiApi!.automationRules(), enabled: aiApi !== null })
  const runs = useQuery({ queryKey: ['ai', 'automation', 'runs'], queryFn: () => aiApi!.automationRuns(), enabled: aiApi !== null })
  const settings = useQuery({ queryKey: ['ai', 'settings'], queryFn: () => aiApi!.settings(), enabled: aiApi !== null })

  const [name, setName] = useState('')
  const [event, setEvent] = useState<AutomationEvent>('job.created')
  const [field, setField] = useState('')
  const [op, setOp] = useState<AutomationCondition['op']>('eq')
  const [value, setValue] = useState('')
  const [action, setAction] = useState<AutomationRule['action']>('notify')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [draftKind, setDraftKind] = useState<'requisition' | 'crm_task'>('crm_task')

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai', 'automation'] })
  }

  const create = useMutation({
    mutationFn: () => {
      const conditions: AutomationCondition[] = field && value.trim() ? [{ field, op, value: value.trim() }] : []
      const actionParams =
        action === 'notify'
          ? { title: title.trim(), message: message.trim(), severity: 'info' }
          : action === 'assign'
            ? { strategy: 'recommended' }
            : draftKind === 'requisition'
              ? { kind: 'requisition' }
              : { kind: 'crm_task', title: title.trim() }
      const input: AutomationRuleCreate = { name: name.trim(), event, conditions, enabled: false, action, actionParams }
      return aiApi!.createAutomationRule(input)
    },
    onSuccess: () => {
      refresh()
      setName('')
      setValue('')
      setTitle('')
      setMessage('')
      toast.show({ title: t('Rule saved, switched off. Turn it on when ready.') })
    },
  })
  const toggle = useMutation({
    mutationFn: (rule: AutomationRule) => aiApi!.toggleAutomationRule(rule.id, !rule.enabled),
    onSuccess: refresh,
    onError: (error) => toast.show({ title: aiErrorMessage(error, t) }),
  })
  const remove = useMutation({
    mutationFn: (rule: AutomationRule) => aiApi!.deleteAutomationRule(rule.id),
    onSuccess: refresh,
    onError: (error) => toast.show({ title: aiErrorMessage(error, t) }),
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Zap" title={t('Automation Rules')} subtitle={t('AI Platform')} />
  ) : (
    <PageHeader icon="Zap" title={t('Automation Rules')} subtitle={t('AI Platform')} />
  )
  const shell = (content: ReactNode) => (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {header}
      {content}
    </div>
  )

  if (!aiApi) return shell(<AiApiGap icon="Zap" />)
  if (rules.isLoading) return shell(<Loading />)
  if (rules.isError) return shell(<ErrorState onRetry={() => void rules.refetch()} description={aiErrorMessage(rules.error, t)} />)

  const eventDef = EVENTS.find((e) => e.value === event) ?? EVENTS[0]!
  const valid =
    name.trim().length > 0 &&
    (action !== 'notify' || (title.trim() && message.trim())) &&
    (action !== 'create_draft' || draftKind === 'requisition' || title.trim())

  return shell(
    <>
      {settings.data && !settings.data.automationEnabled ? (
        <Alert variant="info" title={t('Automation is switched off for your organization')}>
          {t('Rules can be written and tested, but none will act until an administrator turns automation on in Model Settings.')}
        </Alert>
      ) : null}

      {mayCreate ? (
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-base font-semibold text-heading">{t('New rule')}</h2>
        <Input inputSize="md" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder={t('Rule name')} aria-label={t('Rule name')} />
        <div className={isMobile ? 'flex flex-col gap-2' : 'grid grid-cols-4 gap-3'}>
          <Select value={event} onChange={(e) => { setEvent(e.target.value as AutomationEvent); setField('') }} aria-label={t('When')}>
            {EVENTS.map((e) => (
              <option key={e.value} value={e.value}>{t(e.label)}</option>
            ))}
          </Select>
          <Select value={field} onChange={(e) => setField(e.target.value)} aria-label={t('Condition field')}>
            <option value="">{t('Always (no condition)')}</option>
            {eventDef.fields.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </Select>
          <Select value={op} onChange={(e) => setOp(e.target.value as AutomationCondition['op'])} disabled={!field} aria-label={t('Condition')}>
            {OPS.map((o) => (
              <option key={o.value} value={o.value}>{t(o.label)}</option>
            ))}
          </Select>
          <Input inputSize="md" value={value} onChange={(e) => setValue(e.target.value)} disabled={!field} placeholder={t('Value')} aria-label={t('Value')} />
        </div>
        <div className={isMobile ? 'flex flex-col gap-2' : 'grid grid-cols-3 gap-3'}>
          <Select value={action} onChange={(e) => setAction(e.target.value as AutomationRule['action'])} aria-label={t('Then')}>
            <option value="notify">{t(ACTION_LABEL.notify)}</option>
            <option value="assign" disabled={!event.startsWith('job.')}>{t(ACTION_LABEL.assign)}</option>
            <option value="create_draft">{t(ACTION_LABEL.create_draft)}</option>
          </Select>
          {action === 'create_draft' ? (
            <Select value={draftKind} onChange={(e) => setDraftKind(e.target.value as 'requisition' | 'crm_task')} aria-label={t('Draft kind')}>
              <option value="crm_task">{t('CRM follow-up task')}</option>
              <option value="requisition" disabled={event !== 'part.low_stock'}>{t('Draft purchase requisition')}</option>
            </Select>
          ) : null}
          {action === 'notify' || (action === 'create_draft' && draftKind === 'crm_task') ? (
            <Input inputSize="md" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder={t('Title — {{code}} inserts a field')} aria-label={t('Title')} />
          ) : null}
        </div>
        {action === 'notify' ? (
          <Input inputSize="md" value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} placeholder={t('Message')} aria-label={t('Message')} />
        ) : null}
        {action === 'assign' ? (
          <p className="text-[12px] text-muted">{t('Assigns an unassigned job card to the top technician from the deterministic assignment ranking.')}</p>
        ) : null}
        {create.isError ? <Alert variant="warning">{aiErrorMessage(create.error, t)}</Alert> : null}
        <div>
          <Button onClick={() => create.mutate()} disabled={!valid || create.isPending}>
            <Icon name="Plus" size={15} />
            {t('Save rule')}
          </Button>
        </div>
      </Card>
      ) : null}

      <Card className="flex flex-col gap-2 p-5">
        <h2 className="text-base font-semibold text-heading">{t('Rules')}</h2>
        {(rules.data?.data ?? []).length === 0 ? (
          <EmptyState icon="Zap" title={t('No automation rules yet')} description={t('Rules you add above are listed here.')} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {(rules.data?.data ?? []).map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-semibold text-heading">{rule.name}</span>
                  <span className="text-[12px] text-muted">
                    {t(EVENTS.find((e) => e.value === rule.event)?.label ?? rule.event)} →{' '}
                    {t(ACTION_LABEL[rule.action])}
                    {rule.conditions.length > 0 ? (
                      <span dir="ltr" translate="no" className="ms-1 font-mono">
                        [{rule.conditions.map((c) => `${c.field} ${c.op} ${String(c.value)}`).join(', ')}]
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {mayToggle ? (
                    <Toggle on={rule.enabled} label={t('Rule enabled')} onToggle={() => toggle.mutate(rule)} disabled={toggle.isPending} />
                  ) : null}
                  {mayDelete ? (
                    <Button variant="ghost" size="sm" onClick={() => remove.mutate(rule)} aria-label={t('Delete rule')}>
                      <Icon name="Trash2" size={15} />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-2 p-5">
        <h2 className="text-base font-semibold text-heading">{t('Run log')}</h2>
        {(runs.data?.data ?? []).length === 0 ? (
          <EmptyState icon="History" title={t('No runs yet')} description={t('Each time a rule is evaluated, the outcome is recorded here.')} />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {(runs.data?.data ?? []).map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                <span className="text-body">{run.detail ?? run.event}</span>
                <span className="flex items-center gap-2 text-[11px] text-muted">
                  <Badge
                    background={run.outcome === 'done' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
                    color={run.outcome === 'done' ? 'var(--salis-blue)' : 'var(--salis-orange)'}
                  >
                    {t(OUTCOME_LABEL[run.outcome] ?? run.outcome)}
                  </Badge>
                  {formatDate(run.createdAt, language, DATE_TIME)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>,
  )
}
