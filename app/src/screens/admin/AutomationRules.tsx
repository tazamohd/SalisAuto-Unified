import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import {
  AUTOMATION_RULE_EDITABLE,
  AUTOMATION_RULE_TRANSITIONS,
  type AutomationRuleRow,
  type AutomationRuleStatus,
  type AutomationRunRow,
} from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Pill, TransitionActions, type Tone } from '../compliance/shared'
import { AiPage } from '../ai/ai-shared'
import {
  ACTION_LABEL,
  RuleDefinitionEditor,
  TRIGGER_LABEL,
  definitionFromDraft,
  draftFromRule,
  emptyDraft,
  type DefinitionDraft,
} from '../ai/automation-editor'

/** Automation Rules (BLK-013 wave 2, pack AI) — `aiadmin`.
 *
 *  Was an honest gap over five fixture rules whose toggles saved nothing. Now
 *  the organization's rules, `automationRules` (`/ai/automation/rules`): a
 *  trigger from the server's catalog of events raised by real write paths,
 *  conditions over that event's own fields, and actions the system genuinely
 *  performs — a CRM task, a notification. A rule is written as a draft,
 *  enabled, paused and archived by the moves `AUTOMATION_RULE_TRANSITIONS`
 *  allows; its definition changes only while it is a draft or paused, so every
 *  run in the log ran the definition it names.
 *
 *  The execution log below is `automationRuns`, written only by the server's
 *  engine inside the transaction that raised the event — one row per rule that
 *  matched, with each action's outcome, or the reason it failed. A failing
 *  rule never fails the write that triggered it. */
const STATUS_TONE: Record<AutomationRuleStatus, Tone> = { draft: 'orange', enabled: 'blue', disabled: 'neutral', archived: 'neutral' }
const STATUS_LABEL: Record<AutomationRuleStatus, string> = { draft: 'Draft', enabled: 'Enabled', disabled: 'Paused', archived: 'Archived' }
const MOVE_LABEL: Partial<Record<AutomationRuleStatus, string>> = { enabled: 'Enable', disabled: 'Pause', archived: 'Archive' }

export function RuleFormModal({ rule, onClose }: { rule: AutomationRuleRow | null; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('automationRules')
  const update = useUpdate('automationRules')
  const [draft, setDraft] = useState<DefinitionDraft>(rule ? draftFromRule(rule) : emptyDraft())
  const [error, setError] = useState<string | null>(null)
  const busy = create.isPending || update.isPending

  const submit = async () => {
    setError(null)
    if (!draft.name.trim()) return setError(t('Give the rule a name.'))
    const definition = definitionFromDraft(draft)
    if (typeof definition === 'string') return setError(t(definition))
    const body = {
      name: draft.name.trim(),
      description: draft.description.trim() || (rule ? null : undefined),
      trigger: draft.trigger,
      ...definition,
    }
    try {
      if (rule) await update.mutateAsync({ id: rule._id!, patch: body as never })
      else await create.mutateAsync({ input: body as never })
      toast.show({ title: t('Rule saved'), description: draft.name.trim() })
      onClose()
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={rule ? 'Edit Rule' : 'New Rule'}
      icon="Zap"
      description={rule ? undefined : t('A new rule starts as a draft. Enable it when it is ready.')}
      footer={
        <>
          <Button variant="subtle" onClick={onClose}>{t('Cancel')}</Button>
          <Button onClick={() => void submit()} disabled={busy}>{busy ? t('Saving...') : t('Save Rule')}</Button>
        </>
      }
    >
      <RuleDefinitionEditor draft={draft} onChange={setDraft} />
      {error ? <p role="alert" className="mt-3 text-[13px] text-salis-orange">{error}</p> : null}
    </Modal>
  )
}

/** One run's outcome in words. */
export function RunOutcome({ run }: { run: Pick<AutomationRunRow, 'status' | 'error'> & { actions: string[] } }) {
  const { t } = usePreferences()
  if (run.status === 'failed') {
    return (
      <span className="flex flex-col gap-0.5">
        <Pill tone="orange">{t('Failed')}</Pill>
        {run.error ? <span className="text-[11.5px] text-muted">{run.error}</span> : null}
      </span>
    )
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Pill tone="blue">{t('Succeeded')}</Pill>
      <span className="text-[11.5px] text-muted">
        {run.actions.map((a) => t(ACTION_LABEL[a as keyof typeof ACTION_LABEL] ?? a)).join(' · ')}
      </span>
    </span>
  )
}

export function When({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-muted">—</span>
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span dir="ltr" className="font-mono text-[12px] text-body">
      {`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`}
    </span>
  )
}

export function AutomationRules() {
  const { t } = usePreferences()
  const { can } = useSession()
  const rules = useCollection('automationRules', { sort: 'createdAt:desc', pageSize: 200 })
  /* A rule a demo build created locally has no server-derived code or status;
   * it is shown as the draft every rule starts as. */
  const ruleRows = (rules.data ?? []).map((r) => ({ ...r, code: r.code ?? '—', status: r.status ?? 'draft' }))
  const runs = useCollection('automationRuns', { sort: 'ranAt:desc', pageSize: 50 })
  const [editing, setEditing] = useState<AutomationRuleRow | null | 'new'>(null)
  const mayCreate = can('aiadmin', 'c')
  const mayEdit = can('aiadmin', 'e')

  const ruleColumns: Column<AutomationRuleRow>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Name', cell: (r) => <span className="font-medium text-heading">{r.name}</span> },
    { header: 'When', cell: (r) => t(TRIGGER_LABEL[r.trigger] ?? r.trigger) },
    { header: 'Conditions', cell: (r) => r.conditions.length },
    { header: 'Steps', cell: (r) => r.actions.length },
    { header: 'Status', cell: (r) => <Pill tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: AutomationRuleRow) => (
              <div className="flex flex-wrap gap-2">
                <TransitionActions
                  collection="automationRules"
                  row={r}
                  status={r.status}
                  table={AUTOMATION_RULE_TRANSITIONS}
                  labels={MOVE_LABEL}
                  rowLabel={r.name}
                />
                {AUTOMATION_RULE_EDITABLE.includes(r.status) ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.name}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  const runColumns: Column<AutomationRunRow>[] = [
    { header: 'Ran', cell: (r) => <When iso={r.ranAt} /> },
    { header: 'Rule', cell: (r) => `${r.ruleCode} · ${r.ruleName}` },
    { header: 'When', cell: (r) => t(TRIGGER_LABEL[r.trigger as keyof typeof TRIGGER_LABEL] ?? r.trigger) },
    { header: 'Record', cell: (r) => (r.eventRef ? <span dir="ltr" className="font-mono">{r.eventRef}</span> : '—') },
    { header: 'Outcome', cell: (r) => <RunOutcome run={{ status: r.status, error: r.error, actions: r.results.map((x) => x.type) }} /> },
  ]

  return (
    <AiPage
      icon="Zap"
      title="Automation Rules"
      subtitle={t('Trigger-based automations')}
      actions={
        mayCreate ? (
          <Button onClick={() => setEditing('new')}>
            <Icon name="Plus" size={16} />
            {t('New Rule')}
          </Button>
        ) : null
      }
    >
      {editing ? <RuleFormModal rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}

      {rules.isError ? (
        <Card className="p-6"><ErrorState description={rules.error?.message} onRetry={() => void rules.refetch()} /></Card>
      ) : (
        <DataTable
          caption="Automation rules"
          columns={ruleColumns}
          rows={ruleRows}
          rowKey={(r, i) => r._id ?? `${r.code}-${i}`}
          loading={rules.isLoading}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.name} trailing={<Pill tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Pill>} />
              <MobileCardRow label={t('When')} value={t(TRIGGER_LABEL[r.trigger] ?? r.trigger)} />
              <MobileCardRow label={t('Steps')} value={String(r.actions.length)} />
              {mayEdit ? (
                <MobileCardRow>
                  <div className="flex flex-wrap gap-2">
                    <TransitionActions
                      collection="automationRules"
                      row={r}
                      status={r.status}
                      table={AUTOMATION_RULE_TRANSITIONS}
                      labels={MOVE_LABEL}
                      rowLabel={r.name}
                    />
                  </div>
                </MobileCardRow>
              ) : null}
            </>
          )}
          empty={
            <EmptyState
              icon="Zap"
              title={t('No automation rules yet')}
              description={t('Write a rule: when something happens, create a task or a notification.')}
            />
          }
        />
      )}

      <div className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold text-heading">
          <Icon name="History" size={16} className="text-salis-blue" />
          {t('Execution log')}
        </h2>
        {runs.isError ? (
          <Card className="p-6"><ErrorState description={runs.error?.message} onRetry={() => void runs.refetch()} /></Card>
        ) : (
          <DataTable
            caption="Automation runs"
            columns={runColumns}
            rows={runs.data ?? []}
            rowKey={(r, i) => r._id ?? `${r.ranAt}-${i}`}
            loading={runs.isLoading}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.ruleName} />
                <MobileCardRow label={t('Ran')}><When iso={r.ranAt} /></MobileCardRow>
                <MobileCardRow><RunOutcome run={{ status: r.status, error: r.error, actions: r.results.map((x) => x.type) }} /></MobileCardRow>
              </>
            )}
            empty={
              <EmptyState icon="History" title={t('No runs yet')} description={t('A run is recorded each time an enabled rule matches an event.')} />
            }
          />
        )}
      </div>
    </AiPage>
  )
}
