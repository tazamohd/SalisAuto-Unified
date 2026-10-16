import { useCallback, useEffect, useState } from 'react'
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
import { useCollection } from '@/data/useCollection'
import type { WorkflowBuilderRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { readStored, writeStored, STORAGE_KEYS } from '@/lib/storage'

/** A workflow the user built on this device, `salis-workflows` in storage.
 *  Separated from the server-side workflow rows because a saved draft carries
 *  no fabricated run counts — runs and last-run are server facts, and this
 *  screen has no workflow engine behind it yet. A draft records exactly what
 *  its author entered and nothing else. */
export interface SavedWorkflow {
  id: string
  name: string
  desc: string
  steps: string[]
  savedAt: string
}

/** Drafts are device-local until a workflow engine exists. `localStorage`
 *  (via `lib/storage`, which survives private-mode browsers) is the honest
 *  persistence seam for that: no server round-trip is claimed or faked. */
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

/** Workflow Builder — the visual workflow designer.
 *
 *  Reads the `workflowBuilder` register through the repository seam (the
 *  read-only server view), and keeps the device-local drafts the author
 *  started here. Running a workflow is still a server action, so the
 *  live-only gating stays on execution, not on authoring a draft. */
export function WorkflowBuilder() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()

  const [saved, setSaved] = useState<SavedWorkflow[]>(() => parseSavedWorkflows(readStored(STORE_KEY)))
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [stepsText, setStepsText] = useState('')

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORE_KEY) setSaved(parseSavedWorkflows(event.newValue))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const workflows = useCollection('workflowBuilder')
  const rows = workflows.data ?? []

  const columns: Column<WorkflowBuilderRow>[] = [
    { header: 'Title', cell: (r) => r.title },
    { header: 'Status', cell: (r) => r.status ?? 'draft' },
    { header: 'Runs', cell: (r) => String(r.runCount ?? 0) },
    { header: 'Description', cell: (r) => r.description ?? '' },
  ]

  const openDraft = useCallback(() => {
    setName('')
    setDesc('')
    setStepsText('')
    setOpen(true)
  }, [])

  const saveDraft = useCallback(() => {
    const trimmedName = name.trim()
    if (!trimmedName) return
    const steps = stepsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const next: SavedWorkflow = {
      id: `wf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmedName,
      desc: desc.trim(),
      steps,
      savedAt: new Date().toISOString(),
    }
    const list = [...saved, next]
    writeStored(STORE_KEY, JSON.stringify(list))
    setSaved(list)
    setOpen(false)
    toast.show({ title: t('Workflow saved on this device') })
  }, [name, desc, stepsText, saved, toast, t])

  const removeDraft = useCallback(
    (id: string) => {
      const list = saved.filter((w) => w.id !== id)
      writeStored(STORE_KEY, JSON.stringify(list))
      setSaved(list)
    },
    [saved],
  )

  const newWorkflowButton = (
    <Button onClick={openDraft}>
      <Icon name="Plus" size={16} />
      {t('New Workflow')}
    </Button>
  )

  const savedDrafts = saved.length > 0 && (
    <section aria-label={t('Saved drafts')}>
      <h2 className="mb-2 text-sm font-bold text-heading">{t('Saved drafts')}</h2>
      <p className="mb-3 text-xs text-muted">
        {t('Drafts are saved on this device. Running a workflow needs the API.')}
      </p>
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
        {saved.map((w) => (
          <Card key={w.id} className="rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-bold text-heading">{w.name}</h3>
                {w.desc && <p className="m-0 mt-0.5 text-xs text-muted">{w.desc}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge background="var(--tint-orange)" color="var(--salis-orange)">
                  {t('Draft')}
                </Badge>
                <button
                  type="button"
                  aria-label={t('Delete draft')}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => removeDraft(w.id)}
                >
                  <Icon name="Trash2" size={14} />
                </button>
              </div>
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
            <p className="m-0 mt-3 text-[11px] text-faint">
              {t('Saved')} {w.savedAt.slice(0, 10)}
            </p>
          </Card>
        ))}
      </div>
    </section>
  )

  const draftModal = (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={t('New Workflow')}
      footer={
        <>
          <Button variant="subtle" onClick={() => setOpen(false)}>
            {t('Cancel')}
          </Button>
          <Button onClick={saveDraft} disabled={!name.trim()}>
            {t('Save draft')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Name')}
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('e.g. Pre-delivery inspection')}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Description')}
          <Input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={t('What this workflow is for')}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Steps (comma-separated)')}
          <Input
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder={t('Check-In, Inspect, QC')}
          />
        </label>
        <p className="m-0 text-[11px] text-muted">
          {t(
            'A draft is saved on this device and survives a reload. Executing a workflow needs the API.',
          )}
        </p>
      </div>
    </Modal>
  )

  let body
  if (workflows.isLoading) {
    body = <Loading label={t('Loading workflows…')} />
  } else if (workflows.isError) {
    body = (
      <ErrorState
        title={t('Could not load workflows')}
        description={workflows.error?.message ?? ''}
        onRetry={() => void workflows.refetch()}
      />
    )
  } else {
    body = (
      <DataTable
        caption="Workflows"
        columns={columns}
        rows={[...rows]}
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
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
        {newWorkflowButton}
        {savedDrafts}
        {body}
        {draftModal}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader icon="GitBranch" title={t('Workflow Builder')} subtitle={t('AI Platform')} />
        {newWorkflowButton}
      </div>
      {savedDrafts}
      {body}
      {draftModal}
    </div>
  )
}
