import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import { AUTOMATION_RULE_EDITABLE, type AutomationRuleRow } from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Pill } from '../compliance/shared'
import { AiPage } from '../ai/ai-shared'
import {
  ACTION_LABEL,
  OP_LABEL,
  RuleDefinitionEditor,
  TRIGGER_LABEL,
  definitionFromDraft,
  draftFromRule,
  emptyDraft,
  type DefinitionDraft,
} from '../ai/automation-editor'

/** Workflow Builder (BLK-013 wave 2, pack AI) — `aiadmin`.
 *
 *  Was an honest gap. A workflow here *is* an automation rule seen as a flow:
 *  its trigger, the conditions that gate it, and its ordered steps — the same
 *  `automationRules` record Automation Rules lists, so there is one engine and
 *  one execution log, not two. The canvas draws the flow; the editor beside it
 *  adds, removes and reorders steps and saves them (`PATCH
 *  /ai/automation/rules/:id`). A live (enabled) workflow is read-only until it
 *  is paused, which the server also enforces. Steps are limited to what the
 *  engine really performs: create a CRM task, create a notification. */
function FlowNode({ icon, title, children, accent }: { icon: string; title: string; children?: React.ReactNode; accent?: boolean }) {
  return (
    <div
      className={`flex w-full max-w-[420px] flex-col gap-1 rounded-xl border px-4 py-3 text-[13px] ${
        accent ? 'border-salis-blue bg-tint-blue' : 'border-border bg-card'
      }`}
    >
      <span className="flex items-center gap-2 font-semibold text-heading">
        <Icon name={icon} size={15} className="text-salis-blue" />
        {title}
      </span>
      {children}
    </div>
  )
}

function Connector() {
  return <span aria-hidden className="h-5 w-px bg-border-strong" />
}

function FlowCanvas({ draft }: { draft: DefinitionDraft }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col items-center py-2" data-testid="workflow-canvas">
      <FlowNode icon="Zap" title={t('When')} accent>
        <span className="text-body">{t(TRIGGER_LABEL[draft.trigger])}</span>
      </FlowNode>
      <Connector />
      <FlowNode icon="Filter" title={t('Only if')}>
        {draft.conditions.length === 0 ? (
          <span className="text-muted">{t('Always')}</span>
        ) : (
          draft.conditions.map((c, i) => (
            <span key={i} className="text-body">
              <span dir="ltr" className="font-mono">{c.field}</span> {t(OP_LABEL[c.op])} <span dir="auto">{c.value || '—'}</span>
            </span>
          ))
        )}
      </FlowNode>
      {draft.actions.map((a, i) => (
        <div key={i} className="flex w-full flex-col items-center">
          <Connector />
          <FlowNode icon={a.type === 'create_crm_task' ? 'ListTodo' : 'Bell'} title={`${t('Step')} ${i + 1} · ${t(ACTION_LABEL[a.type])}`}>
            <span className="text-body" dir="auto">{a.title || '—'}</span>
          </FlowNode>
        </div>
      ))}
    </div>
  )
}

export function WorkflowBuilder() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const rules = useCollection('automationRules', { sort: 'createdAt:desc', pageSize: 200 })
  const create = useCreate('automationRules')
  const update = useUpdate('automationRules')
  const [selectedId, setSelectedId] = useState<string | 'new' | null>(null)
  const [draft, setDraft] = useState<DefinitionDraft>(emptyDraft())
  const [error, setError] = useState<string | null>(null)
  const mayEdit = can('aiadmin', 'e')
  const mayCreate = can('aiadmin', 'c')

  /* A demo build's local rows carry no server-derived code or status; they
   * are the draft every rule starts as. */
  const all = useMemo(
    () => (rules.data ?? []).map((r) => ({ ...r, code: r.code ?? '—', status: r.status ?? 'draft' })) as AutomationRuleRow[],
    [rules.data],
  )
  const live = useMemo(() => all.filter((r) => r.status !== 'archived'), [all])
  const selected: AutomationRuleRow | undefined =
    selectedId && selectedId !== 'new' ? all.find((r) => r._id === selectedId) : undefined

  useEffect(() => {
    if (selected) setDraft(draftFromRule(selected))
    // Re-seed only when the selection (or its stored version) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?._id, selected?._version])

  const editable = selectedId === 'new' ? mayCreate : Boolean(selected && mayEdit && AUTOMATION_RULE_EDITABLE.includes(selected.status))
  const busy = create.isPending || update.isPending

  const save = async () => {
    setError(null)
    if (!draft.name.trim()) return setError(t('Give the workflow a name.'))
    const definition = definitionFromDraft(draft)
    if (typeof definition === 'string') return setError(t(definition))
    const body = { name: draft.name.trim(), description: draft.description.trim() || null, trigger: draft.trigger, ...definition }
    try {
      if (selectedId === 'new') {
        const created = await create.mutateAsync({ input: { ...body, description: body.description ?? undefined } as never })
        setSelectedId(created._id ?? null)
      } else if (selected?._id) {
        await update.mutateAsync({ id: selected._id, patch: body as never })
      }
      toast.show({ title: t('Workflow saved'), description: draft.name.trim() })
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    }
  }

  return (
    <AiPage
      icon="Workflow"
      title="Workflow Builder"
      subtitle={t('Build a workflow: a trigger, its conditions and ordered steps')}
      actions={
        mayCreate ? (
          <Button onClick={() => { setSelectedId('new'); setDraft(emptyDraft()); setError(null) }}>
            <Icon name="Plus" size={16} />
            {t('New Workflow')}
          </Button>
        ) : null
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="flex flex-col gap-2 p-3">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{t('Workflows')}</p>
          {rules.isError ? (
            <ErrorState description={rules.error?.message} onRetry={() => void rules.refetch()} />
          ) : rules.isLoading ? (
            <Loading inline />
          ) : live.length === 0 ? (
            <p className="py-3 text-center text-[12.5px] text-muted">{t('No workflows yet.')}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {live.map((r) => (
                <li key={r._id}>
                  <button
                    type="button"
                    onClick={() => { setSelectedId(r._id ?? null); setError(null) }}
                    aria-current={selectedId === r._id ? 'true' : undefined}
                    className={`w-full rounded-lg px-2.5 py-2 text-start text-[13px] focus-visible:ring-2 focus-visible:ring-salis-blue ${
                      selectedId === r._id ? 'bg-tint-blue text-heading' : 'text-body hover:bg-inset'
                    }`}
                  >
                    <span className="line-clamp-1 font-medium">{r.name}</span>
                    <span className="text-[11px] text-muted">{`${r.code} · ${r.actions.length} ${t('steps')}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {!selectedId ? (
          <Card className="p-6">
            <EmptyState icon="Workflow" title={t('Choose a workflow')} description={t('Or start a new one. Every workflow runs on the same engine as Automation Rules.')} />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold text-heading">{t('Flow')}</h2>
                {selected ? (
                  <Pill tone={selected.status === 'enabled' ? 'blue' : 'neutral'}>
                    {selected.status === 'enabled' ? t('Live') : selected.status === 'draft' ? t('Draft') : t('Paused')}
                  </Pill>
                ) : (
                  <Pill tone="orange">{t('New')}</Pill>
                )}
              </div>
              <FlowCanvas draft={draft} />
            </Card>
            <Card className="flex flex-col gap-3 p-4">
              {!editable && selected ? (
                <p role="note" className="rounded-lg bg-inset px-3 py-2 text-[12.5px] text-muted">
                  {selected.status === 'enabled'
                    ? t('This workflow is live. Pause it in Automation Rules to change its steps.')
                    : t('Your role can view this workflow but not change it.')}
                </p>
              ) : null}
              <RuleDefinitionEditor draft={draft} onChange={setDraft} disabled={!editable} />
              {error ? <p role="alert" className="text-[13px] text-salis-orange">{error}</p> : null}
              {editable ? (
                <div>
                  <Button onClick={() => void save()} disabled={busy}>
                    <Icon name="Save" size={15} />
                    {busy ? t('Saving...') : t('Save Workflow')}
                  </Button>
                </div>
              ) : null}
            </Card>
          </div>
        )}
      </div>
    </AiPage>
  )
}
