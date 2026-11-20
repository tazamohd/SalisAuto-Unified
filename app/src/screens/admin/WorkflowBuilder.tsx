import { useCallback, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection, useCreate, useUpdate } from '@/data/useCollection'
import type { WorkflowBuilderRow, WorkflowDefinitionRow, WorkflowDefinitionStep } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { readStored, writeStored, STORAGE_KEYS } from '@/lib/storage'

/** A workflow the user built on this device before the `workflowDefinitions`
 *  collection existed (`salis-workflows` in storage). The builder now persists
 *  through the organization's collection (D-26), so nothing NEW is written
 *  here — legacy drafts are listed so their author can save them to the
 *  organization or delete them, and the entry disappears from storage once
 *  either happens. */
export interface SavedWorkflow {
  id: string
  name: string
  desc: string
  steps: string[]
  savedAt: string
}

const STORE_KEY = STORAGE_KEYS.workflows

/** Parse the stored JSON defensively: storage is untrusted input, and a
 *  corrupted or hand-edited value must degrade to "no saved workflows"
 *  rather than crash the screen. */
export function parseSavedWorkflows(raw: string | null): SavedWorkflow[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((item) => {
      if (typeof item !== 'object' || item === null) return []
      const w = item as Record<string, unknown>
      if (typeof w.id !== 'string' || typeof w.name !== 'string') return []
      return [
        {
          id: w.id,
          name: w.name,
          desc: typeof w.desc === 'string' ? w.desc : '',
          steps: Array.isArray(w.steps) ? w.steps.filter((s): s is string => typeof s === 'string') : [],
          savedAt: typeof w.savedAt === 'string' ? w.savedAt : '',
        },
      ]
    })
  } catch {
    return []
  }
}

/** The editor's working copy of one definition. */
interface EditorState {
  /** `null` for a new workflow. */
  id: string | null
  version?: number
  name: string
  description: string
  steps: WorkflowDefinitionStep[]
}

/** Workflow Builder — the visual workflow designer.
 *
 *  Definitions are read and written through the `workflowDefinitions`
 *  collection (D-26): the server stores the step sequence as the definition
 *  JSON and returns it exactly, so a workflow built here survives a reload.
 *  The runnable approval chains (`workflowBuilder`) stay their own read-only
 *  register below — running a workflow is a server concern, and this canvas
 *  never pretends otherwise. */
export function WorkflowBuilder() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()

  const definitions = useCollection('workflowDefinitions')
  const createDefinition = useCreate('workflowDefinitions')
  const updateDefinition = useUpdate('workflowDefinitions')
  const rows = definitions.data ?? []

  const [legacy, setLegacy] = useState<SavedWorkflow[]>(() => parseSavedWorkflows(readStored(STORE_KEY)))
  const [editor, setEditor] = useState<EditorState | null>(null)

  const chains = useCollection('workflowBuilder')
  const chainRows = chains.data ?? []

  const removeLegacy = useCallback(
    (id: string) => {
      const list = parseSavedWorkflows(readStored(STORE_KEY)).filter((w) => w.id !== id)
      writeStored(STORE_KEY, JSON.stringify(list))
      setLegacy(list)
    },
    [],
  )

  /** A pre-collection device draft becomes an organization row, then leaves
   *  storage — the one write path this screen still has for legacy drafts. */
  const adoptLegacy = useCallback(
    (draft: SavedWorkflow) => {
      createDefinition.mutate(
        {
          input: {
            name: draft.name,
            description: draft.desc,
            definition: { steps: draft.steps.map((label) => ({ icon: 'Check', label })) },
          },
        },
        {
          onSuccess: () => {
            removeLegacy(draft.id)
            toast.show({ title: t('Workflow saved to your organization') })
          },
        },
      )
    },
    [createDefinition, removeLegacy, toast, t],
  )

  const openNew = useCallback(() => {
    setEditor({ id: null, name: '', description: '', steps: [] })
  }, [])

  const openEdit = useCallback((row: WorkflowDefinitionRow) => {
    setEditor({
      id: row._id ?? null,
      version: row._version,
      name: row.name,
      description: row.desc || row.description || '',
      steps: Array.isArray(row.definition?.steps) ? row.definition.steps.map((s) => ({ ...s })) : [],
    })
  }, [])

  const saveEditor = useCallback(() => {
    if (!editor) return
    const name = editor.name.trim()
    if (!name) return
    const payload = {
      name,
      description: editor.description.trim(),
      definition: { steps: editor.steps.filter((s) => s.label.trim().length > 0) },
    }
    const done = {
      onSuccess: () => {
        setEditor(null)
        toast.show({ title: t('Workflow saved') })
      },
    }
    if (editor.id === null) createDefinition.mutate({ input: payload }, done)
    else updateDefinition.mutate({ id: editor.id, patch: payload }, done)
  }, [editor, createDefinition, updateDefinition, toast, t])

  const newWorkflowButton = (
    <Button onClick={openNew}>
      <Icon name="Plus" size={16} />
      {t('New Workflow')}
    </Button>
  )

  const legacyDrafts = legacy.length > 0 && (
    <section aria-label={t('Saved drafts')}>
      <h2 className="mb-2 text-sm font-bold text-heading">{t('Saved drafts')}</h2>
      <p className="mb-3 text-xs text-muted">
        {t('These drafts were saved on this device before workflows had a home on the server. Save one to your organization to keep it, or delete it.')}
      </p>
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
        {legacy.map((w) => (
          <Card key={w.id} className="rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-bold text-heading">{w.name}</h3>
                {w.desc && <p className="m-0 mt-0.5 text-xs text-muted">{w.desc}</p>}
              </div>
              <Badge background="var(--tint-orange)" color="var(--salis-orange)">
                {t('Draft')}
              </Badge>
            </div>
            {w.steps.length > 0 && (
              <ol className="mt-3 flex list-none flex-wrap items-center gap-2 p-0">
                {w.steps.map((s, i) => (
                  <li key={`${w.id}-${i}`} className="flex items-center gap-2">
                    <span className="rounded-lg border border-border bg-inset px-2 py-1 text-[11px] font-medium text-body">
                      {s}
                    </span>
                    {i < w.steps.length - 1 && (
                      <Icon name="ArrowRight" size={12} className="text-faint" />
                    )}
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-3 flex items-center justify-between gap-2">
              <Button size="sm" variant="subtle" onClick={() => adoptLegacy(w)}>
                {t('Save to organization')}
              </Button>
              <button
                type="button"
                aria-label={t('Delete draft')}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
                onClick={() => removeLegacy(w.id)}
              >
                <Icon name="Trash2" size={14} />
              </button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  )

  const definitionCard = (row: WorkflowDefinitionRow) => {
    const steps = Array.isArray(row.definition?.steps) ? row.definition.steps : []
    return (
      <Card key={row._id} className="rounded-2xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-bold text-heading">{row.name}</h3>
            {(row.desc || row.description) && (
              <p className="m-0 mt-0.5 text-xs text-muted">{row.desc || row.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t(row.status)}</Badge>
            <button
              type="button"
              aria-label={`${t('Edit')}: ${row.name}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-inset hover:text-heading"
              onClick={() => openEdit(row)}
            >
              <Icon name="Pencil" size={14} />
            </button>
          </div>
        </div>
        {steps.length > 0 && (
          <ol className="mt-3 flex list-none flex-wrap items-center gap-2 p-0">
            {steps.map((s, i) => (
              <li key={`${row._id}-${i}`} className="flex items-center gap-2">
                <span className="rounded-lg border border-border bg-inset px-2 py-1 text-[11px] font-medium text-body">
                  {s.label}
                </span>
                {i < steps.length - 1 && <Icon name="ArrowRight" size={12} className="text-faint" />}
              </li>
            ))}
          </ol>
        )}
      </Card>
    )
  }

  let definitionsBody
  if (definitions.isLoading) {
    definitionsBody = <Loading label={t('Loading workflows…')} />
  } else if (definitions.isError) {
    definitionsBody = (
      <ErrorState
        title={t('Could not load workflows')}
        description={definitions.error?.message ?? ''}
        onRetry={() => void definitions.refetch()}
      />
    )
  } else if (rows.length === 0) {
    definitionsBody = (
      <EmptyState
        icon="GitBranch"
        title={t('No saved workflows yet')}
        description={t('Build one with New Workflow; it is stored for your whole organization.')}
      />
    )
  } else {
    definitionsBody = (
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
        {rows.map(definitionCard)}
      </div>
    )
  }

  const chainColumns: Column<WorkflowBuilderRow>[] = [
    { header: 'Title', cell: (r) => r.title },
    { header: 'Status', cell: (r) => r.status ?? 'draft' },
    { header: 'Runs', cell: (r) => String(r.runCount ?? 0) },
    { header: 'Description', cell: (r) => r.description ?? '' },
  ]

  /** The runnable approval chains, read-only here: activation and runs keep
   *  their own rules server-side. Its empty state is the register's own. */
  const chainsSection = chains.isLoading ? null : chains.isError ? null : (
    <DataTable
      caption="Workflows"
      columns={chainColumns}
      rows={[...chainRows]}
      rowKey={(r, i) => r._id ?? String(i)}
      empty={
        <EmptyState
          icon="GitBranch"
          title={t('No workflows defined yet')}
          description={t('Workflows appear here once one is defined.')}
        />
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.title} trailing={<span className="text-xs text-muted">{t(r.status ?? 'draft')}</span>} />
          <MobileCardRow label={t('Runs')} value={String(r.runCount ?? 0)} />
          <MobileCardRow label={t('Description')} value={r.description ?? ''} />
        </>
      )}
    />
  )

  const editorModal = editor !== null && (
    <Modal
      open
      onClose={() => setEditor(null)}
      title={editor.id === null ? t('New Workflow') : t('Edit workflow')}
      footer={
        <>
          <Button variant="subtle" onClick={() => setEditor(null)}>
            {t('Cancel')}
          </Button>
          <Button
            onClick={saveEditor}
            disabled={!editor.name.trim() || createDefinition.isPending || updateDefinition.isPending}
          >
            {editor.id === null ? t('Create Workflow') : t('Save Changes')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Name')} *
          <Input
            value={editor.name}
            onChange={(e) => setEditor((s) => (s ? { ...s, name: e.target.value } : s))}
            placeholder={t('e.g. Pre-delivery inspection')}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Description')}
          <Input
            value={editor.description}
            onChange={(e) => setEditor((s) => (s ? { ...s, description: e.target.value } : s))}
            placeholder={t('What this workflow is for')}
          />
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-body">{t('Steps')}</span>
          {editor.steps.map((step, index) => (
            <div key={index} className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-[11px] text-muted">
                {t('Step label')}
                <Input
                  value={step.label}
                  onChange={(e) =>
                    setEditor((s) =>
                      s
                        ? {
                            ...s,
                            steps: s.steps.map((item, i) =>
                              i === index ? { ...item, label: e.target.value } : item,
                            ),
                          }
                        : s,
                    )
                  }
                />
              </label>
              <button
                type="button"
                aria-label={t('Remove step')}
                className="mt-4 flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
                onClick={() =>
                  setEditor((s) => (s ? { ...s, steps: s.steps.filter((_, i) => i !== index) } : s))
                }
              >
                <Icon name="Trash2" size={14} />
              </button>
            </div>
          ))}
          <Button
            size="sm"
            variant="subtle"
            onClick={() =>
              setEditor((s) => (s ? { ...s, steps: [...s.steps, { icon: 'Check', label: '' }] } : s))
            }
          >
            <Icon name="Plus" size={14} />
            {t('Add Step')}
          </Button>
        </div>
        <p className="m-0 text-[11px] text-muted">
          {t('A workflow is saved for your whole organization and survives a reload. Executing one is a separate, server-side decision.')}
        </p>
      </div>
    </Modal>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
        {newWorkflowButton}
        {legacyDrafts}
        {definitionsBody}
        {chainsSection}
        {editorModal}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
        {newWorkflowButton}
      </div>
      {legacyDrafts}
      {definitionsBody}
      {chainsSection}
      {editorModal}
    </div>
  )
}
