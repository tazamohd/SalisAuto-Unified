import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import {
  AUTOMATION_TRIGGER_IDS,
  MAX_AUTOMATION_ACTIONS,
  MAX_AUTOMATION_CONDITIONS,
  OPS_BY_TYPE,
  triggerFields,
  type AutomationAction,
  type AutomationCondition,
  type AutomationOp,
  type AutomationRuleRow,
  type AutomationTrigger,
} from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The rule-definition editor shared by Automation Rules (in a dialog) and the
 *  Workflow Builder (inline): a trigger from the server's catalog, conditions
 *  over that trigger's own fields, and an ordered list of action steps. It
 *  offers only what the server's validator accepts; the server re-checks. */

export const TRIGGER_LABEL: Record<AutomationTrigger, string> = {
  'job.created': 'A job card is opened',
  'job.stage_changed': 'A job card changes stage',
  'customer.created': 'A customer is added',
  'appointment.created': 'An appointment is booked',
  'invoice.issued': 'An invoice is issued',
}

export const OP_LABEL: Record<AutomationOp, string> = {
  eq: 'is',
  neq: 'is not',
  in: 'is one of',
  contains: 'contains',
  gt: 'is more than',
  gte: 'is at least',
  lt: 'is less than',
  lte: 'is at most',
}

export const ACTION_LABEL: Record<AutomationAction['type'], string> = {
  create_crm_task: 'Create a CRM task',
  create_notification: 'Create a notification',
}

export interface ConditionDraft {
  field: string
  op: AutomationOp
  value: string
}

export interface DefinitionDraft {
  name: string
  description: string
  trigger: AutomationTrigger
  conditions: ConditionDraft[]
  actions: AutomationAction[]
}

export function emptyDraft(): DefinitionDraft {
  return {
    name: '',
    description: '',
    trigger: 'job.created',
    conditions: [],
    actions: [{ type: 'create_notification', title: '', message: '', severity: 'info', category: 'job' }],
  }
}

export function draftFromRule(rule: AutomationRuleRow): DefinitionDraft {
  return {
    name: rule.name,
    description: rule.description ?? '',
    trigger: rule.trigger,
    conditions: rule.conditions.map((c) => ({
      field: c.field,
      op: c.op,
      value: Array.isArray(c.value) ? c.value.join(', ') : String(c.value),
    })),
    actions: rule.actions.map((a) => ({ ...a })),
  }
}

/** The draft as the API takes it: `in` values split on commas, number fields
 *  as numbers. `null` with the reason when a value cannot be sent. */
export function definitionFromDraft(draft: DefinitionDraft): { conditions: AutomationCondition[]; actions: AutomationAction[] } | string {
  const fields = triggerFields(draft.trigger)
  const conditions: AutomationCondition[] = []
  for (const c of draft.conditions) {
    const type = fields[c.field]
    if (!type) return 'Choose a field for every condition.'
    if (c.op === 'in') {
      const list = c.value.split(',').map((v) => v.trim()).filter(Boolean)
      if (list.length === 0) return 'Give at least one value for "is one of".'
      conditions.push({ field: c.field, op: c.op, value: list })
    } else if (type === 'number') {
      if (!/^-?\d+$/.test(c.value.trim())) return 'A number field needs a whole number.'
      conditions.push({ field: c.field, op: c.op, value: Number(c.value.trim()) })
    } else {
      if (!c.value.trim()) return 'Give a value for every condition.'
      conditions.push({ field: c.field, op: c.op, value: c.value.trim() })
    }
  }
  if (draft.actions.length === 0) return 'A rule needs at least one action.'
  for (const a of draft.actions) {
    if (!a.title.trim()) return 'Every action needs a title.'
    if (a.type === 'create_notification' && !a.message.trim()) return 'Every notification needs a message.'
  }
  return { conditions, actions: draft.actions }
}

function newAction(type: AutomationAction['type']): AutomationAction {
  return type === 'create_crm_task'
    ? { type, title: '', priority: 'medium', dueInDays: null, assignedTo: null }
    : { type, title: '', message: '', severity: 'info', category: 'system' }
}

export function RuleDefinitionEditor({
  draft,
  onChange,
  disabled,
}: {
  draft: DefinitionDraft
  onChange: (next: DefinitionDraft) => void
  disabled?: boolean
}) {
  const { t } = usePreferences()
  const fields = triggerFields(draft.trigger)
  const fieldNames = Object.keys(fields)

  const setCondition = (index: number, patch: Partial<ConditionDraft>) =>
    onChange({ ...draft, conditions: draft.conditions.map((c, i) => (i === index ? { ...c, ...patch } : c)) })
  const setAction = (index: number, next: AutomationAction) =>
    onChange({ ...draft, actions: draft.actions.map((a, i) => (i === index ? next : a)) })
  const moveAction = (index: number, by: -1 | 1) => {
    const to = index + by
    if (to < 0 || to >= draft.actions.length) return
    const actions = [...draft.actions]
    const [moved] = actions.splice(index, 1)
    actions.splice(to, 0, moved!)
    onChange({ ...draft, actions })
  }

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Rule name')}</span>
          <Input value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })} maxLength={160} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('When')}</span>
          <Select
            value={draft.trigger}
            onChange={(e) => onChange({ ...draft, trigger: e.target.value as AutomationTrigger, conditions: [] })}
            aria-label={t('Trigger')}
          >
            {AUTOMATION_TRIGGER_IDS.map((id) => (
              <option key={id} value={id}>{t(TRIGGER_LABEL[id])}</option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 md:col-span-2">
          <span className="text-[12px] font-medium text-muted">{t('Description')}</span>
          <Input value={draft.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} maxLength={1000} />
        </label>
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-heading">{t('Only if (all must hold)')}</h3>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled || draft.conditions.length >= MAX_AUTOMATION_CONDITIONS}
            onClick={() => {
              const field = fieldNames[0] ?? ''
              const op = OPS_BY_TYPE[fields[field] ?? 'string'][0]!
              onChange({ ...draft, conditions: [...draft.conditions, { field, op, value: '' }] })
            }}
          >
            <Icon name="Plus" size={14} />
            {t('Add condition')}
          </Button>
        </div>
        {draft.conditions.length === 0 ? (
          <p className="text-[12.5px] text-muted">{t('No conditions: the rule runs on every event of this trigger.')}</p>
        ) : (
          draft.conditions.map((c, i) => {
            const type = fields[c.field] ?? 'string'
            return (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <Select
                  value={c.field}
                  onChange={(e) => {
                    const nextType = fields[e.target.value] ?? 'string'
                    setCondition(i, { field: e.target.value, op: OPS_BY_TYPE[nextType][0]! })
                  }}
                  aria-label={`${t('Field')} ${i + 1}`}
                >
                  {fieldNames.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </Select>
                <Select value={c.op} onChange={(e) => setCondition(i, { op: e.target.value as AutomationOp })} aria-label={`${t('Comparison')} ${i + 1}`}>
                  {OPS_BY_TYPE[type].map((op) => (
                    <option key={op} value={op}>{t(OP_LABEL[op])}</option>
                  ))}
                </Select>
                <Input
                  value={c.value}
                  onChange={(e) => setCondition(i, { value: e.target.value })}
                  placeholder={c.op === 'in' ? t('Values, separated by commas') : t('Value')}
                  aria-label={`${t('Value')} ${i + 1}`}
                  inputMode={type === 'number' ? 'numeric' : undefined}
                  inputSize="sm"
                  className="min-w-[160px] flex-1"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange({ ...draft, conditions: draft.conditions.filter((_, j) => j !== i) })}
                  aria-label={`${t('Remove condition')} ${i + 1}`}
                >
                  <Icon name="Trash2" size={14} />
                </Button>
              </div>
            )
          })
        )}
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-heading">{t('Then, in order')}</h3>
          <div className="flex gap-1">
            {(['create_crm_task', 'create_notification'] as const).map((type) => (
              <Button
                key={type}
                size="sm"
                variant="ghost"
                disabled={disabled || draft.actions.length >= MAX_AUTOMATION_ACTIONS}
                onClick={() => onChange({ ...draft, actions: [...draft.actions, newAction(type)] })}
              >
                <Icon name="Plus" size={14} />
                {t(ACTION_LABEL[type])}
              </Button>
            ))}
          </div>
        </div>
        <p className="text-[12px] text-muted">
          {t('Titles and messages may quote the event:')}{' '}
          {fieldNames.map((f) => (
            <span key={f} dir="ltr" translate="no" className="me-1.5 font-mono text-body">{`{{${f}}}`}</span>
          ))}
        </p>
        {draft.actions.map((a, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg border border-border p-3" data-testid={`action-step-${i + 1}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-heading">{`${t('Step')} ${i + 1} · ${t(ACTION_LABEL[a.type])}`}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => moveAction(i, -1)} disabled={disabled || i === 0} aria-label={`${t('Move up')} ${i + 1}`}>
                  <Icon name="ArrowUp" size={14} />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => moveAction(i, 1)} disabled={disabled || i === draft.actions.length - 1} aria-label={`${t('Move down')} ${i + 1}`}>
                  <Icon name="ArrowDown" size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onChange({ ...draft, actions: draft.actions.filter((_, j) => j !== i) })}
                  disabled={disabled || draft.actions.length === 1}
                  aria-label={`${t('Remove step')} ${i + 1}`}
                >
                  <Icon name="Trash2" size={14} />
                </Button>
              </div>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] text-muted">{t('Title')}</span>
              <Input value={a.title} onChange={(e) => setAction(i, { ...a, title: e.target.value })} inputSize="sm" aria-label={`${t('Title')} ${i + 1}`} />
            </label>
            {a.type === 'create_crm_task' ? (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-muted">{t('Priority')}</span>
                  <Select value={a.priority} onChange={(e) => setAction(i, { ...a, priority: e.target.value as typeof a.priority })}>
                    <option value="low">{t('Low')}</option>
                    <option value="medium">{t('Medium')}</option>
                    <option value="high">{t('High')}</option>
                    <option value="urgent">{t('Urgent')}</option>
                  </Select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-muted">{t('Due after (days)')}</span>
                  <Input
                    value={a.dueInDays == null ? '' : String(a.dueInDays)}
                    onChange={(e) => {
                      const v = e.target.value.trim()
                      setAction(i, { ...a, dueInDays: /^\d+$/.test(v) ? Math.min(365, Number(v)) : null })
                    }}
                    placeholder={t('No due date')}
                    inputMode="numeric"
                    inputSize="sm"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-muted">{t('Assign to')}</span>
                  <Input value={a.assignedTo ?? ''} onChange={(e) => setAction(i, { ...a, assignedTo: e.target.value || null })} inputSize="sm" />
                </label>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] text-muted">{t('Message')}</span>
                  <Textarea value={a.message} onChange={(e) => setAction(i, { ...a, message: e.target.value })} rows={2} aria-label={`${t('Message')} ${i + 1}`} />
                </label>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11.5px] text-muted">{t('Severity')}</span>
                    <Select value={a.severity} onChange={(e) => setAction(i, { ...a, severity: e.target.value as typeof a.severity })}>
                      <option value="info">{t('Info')}</option>
                      <option value="warning">{t('Warning')}</option>
                      <option value="critical">{t('Critical')}</option>
                    </Select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11.5px] text-muted">{t('Category')}</span>
                    <Select value={a.category} onChange={(e) => setAction(i, { ...a, category: e.target.value as typeof a.category })}>
                      <option value="job">{t('Job')}</option>
                      <option value="appointment">{t('Appointment')}</option>
                      <option value="invoice">{t('Invoice')}</option>
                      <option value="stock">{t('Stock')}</option>
                      <option value="system">{t('System')}</option>
                    </Select>
                  </label>
                </div>
              </>
            )}
          </div>
        ))}
      </section>
    </fieldset>
  )
}
