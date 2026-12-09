import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader, MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useCollection, useCreate, useUpdate } from '@/data/useCollection'
import { type WorkflowBuilderRow, type WorkflowStepRow } from '@/data/repository'
import { ROLES } from '@/data/generated/rbac'
import { can } from '@/data/rbac'
import { useSession } from '@/providers/SessionProvider'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { readStored, writeStored, STORAGE_KEYS } from '@/lib/storage'
import { getRbacMatrix, type RbacMatrix } from './api'
import { RepositoryError } from '@/data/repository'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'

/** A workflow drafted on this device before definitions were stored on the
 *  server, under `salis-workflows`. Nothing writes these any more; the screen
 *  only reads them so an author can open one in the editor and save it to the
 *  organization, after which the device copy is removed. */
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

/** The contract caps a chain at ten steps (`workflowSteps`). */
export const MAX_STEPS = 10
const KEY_MAX = 40

/** A step key is what a run's decision records, so an existing step keeps the
 *  key it was saved with and only a new step gets one, derived from its title
 *  (or its position when the title has no Latin letters), unique within the
 *  definition and at most forty characters. */
export function stepKeys(steps: readonly { key?: string; title: string }[]): string[] {
  const taken = new Set(steps.flatMap((s) => (s.key ? [s.key] : [])))
  return steps.map((step, index) => {
    if (step.key) return step.key
    const slug = step.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, KEY_MAX - 4)
    const base = slug || `step-${index + 1}`
    let key = base
    for (let n = 2; taken.has(key); n += 1) key = `${base}-${n}`
    taken.add(key)
    return key
  })
}

/** A stored definition's steps, read the way the runner reads them: anything
 *  that is not an approval-chain step is left out of the editor rather than
 *  guessed at. */
function readSteps(steps: readonly unknown[] | undefined): WorkflowStepRow[] {
  return (steps ?? []).flatMap((raw) => {
    if (typeof raw !== 'object' || raw === null) return []
    const s = raw as Record<string, unknown>
    if (typeof s.key !== 'string' || typeof s.title !== 'string') return []
    return [
      {
        key: s.key,
        title: s.title,
        ...(typeof s.titleAr === 'string' ? { titleAr: s.titleAr } : {}),
        approverRole: typeof s.approverRole === 'string' ? s.approverRole : '',
      },
    ]
  })
}

/** Roles that may approve each kind of subject. A requisition is decided under
 *  the procurement module's `a` grant, so only a role holding it can be named
 *  (the server refuses to activate anything else). A definition with no
 *  subject is a drawing, so any staff role may stand in it. */
const SUBJECT_MODULE: Readonly<Record<string, string>> = { requisition: 'procurement' }
const NOT_STAFF = new Set(['customer', 'supplier', 'test'])

export function approverRolesFor(appliesTo: string, matrix?: RbacMatrix): string[] {
  const module = SUBJECT_MODULE[appliesTo]
  const decides = (role: string) => {
    if (!module) return true
    // The tenant's own matrix when it could be read — the same one the
    // server's `assertActivatable` judges against — else the shipped defaults.
    if (matrix) return (matrix[module]?.[role] ?? '').includes('a')
    return can(module, 'a', role)
  }
  return ROLES.filter((r) => !NOT_STAFF.has(r.id) && decides(r.id)).map((r) => r.id)
}

const STATUS_LABEL: Readonly<Record<string, string>> = { draft: 'Draft', active: 'Active', archived: 'Archived' }

interface EditorStep {
  uid: number
  key?: string
  title: string
  titleAr: string
  approverRole: string
}

interface EditorState {
  /** The row being edited; absent for a new definition. */
  row?: WorkflowBuilderRow
  /** The device draft this editor was opened from, removed once saved. */
  fromDevice?: string
  title: string
  nameAr: string
  description: string
  appliesTo: string
  steps: EditorStep[]
}

let nextUid = 1
const blankStep = (title = ''): EditorStep => ({ uid: nextUid++, title, titleAr: '', approverRole: '' })

/** Workflow Builder — authoring approval chains.
 *
 *  Definitions live in the tenant's `/workflow-builder` collection: created as
 *  drafts, edited under the row's version, activated for a subject (today a
 *  purchase requisition) and archived when retired. The server decides whether
 *  a chain is valid and whether it may go live; this screen sends what was
 *  built and shows back what was refused. */
export function WorkflowBuilder() {
  const { t, language, rtl } = usePreferences()
  const session = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const workflows = useCollection('workflowBuilder')
  const create = useCreate('workflowBuilder')
  const update = useUpdate('workflowBuilder')
  const mayCreate = session.can('aiadmin', 'c')
  const mayEdit = session.can('aiadmin', 'e')

  const [deviceDrafts, setDeviceDrafts] = useState<SavedWorkflow[]>(() => parseSavedWorkflows(readStored(STORE_KEY)))
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [matrix, setMatrix] = useState<RbacMatrix | undefined>(undefined)

  /* Which roles may approve is the tenant's call (`/admin/rbac-matrix`), so the
   * editor offers what the organization has granted, not the shipped
   * defaults. A role that cannot read the matrix keeps the defaults; the
   * server checks the chain against the real matrix when it goes live. */
  const mayReadMatrix = (mayCreate || mayEdit) && session.can('admin', 'v')
  useEffect(() => {
    if (!mayReadMatrix) return
    let live = true
    getRbacMatrix().then(
      (m) => {
        if (live) setMatrix(m)
      },
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [mayReadMatrix])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORE_KEY) setDeviceDrafts(parseSavedWorkflows(event.newValue))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const forgetDeviceDraft = useCallback(
    (id: string) => {
      const list = deviceDrafts.filter((w) => w.id !== id)
      writeStored(STORE_KEY, JSON.stringify(list))
      setDeviceDrafts(list)
    },
    [deviceDrafts],
  )

  const roleName = useCallback(
    (id: string) => {
      const role = ROLES.find((r) => r.id === id)
      if (!role) return id
      return language === 'ar' ? role.ar : role.label
    },
    [language],
  )

  const statusText = (row: WorkflowBuilderRow) => t(STATUS_LABEL[row.status ?? 'draft'] ?? row.status ?? 'Draft')

  const fail = useCallback(
    (cause: unknown) => {
      toast.show({
        title: t('The workflow was not saved'),
        // workflow-builder tests pin the server's own sentence (it names which
        // workflow is already active): bilingual half when sent, else its words.
        description:
          cause instanceof RepositoryError
            ? refusalMessage(cause, rtl)
            : cause instanceof Error
              ? cause.message
              : undefined,
        error: true,
      })
    },
    [toast, t, rtl],
  )

  const openNew = () => {
    setAttempted(false)
    setEditor({ title: '', nameAr: '', description: '', appliesTo: '', steps: [blankStep()] })
  }

  const openRow = (row: WorkflowBuilderRow) => {
    setAttempted(false)
    const steps = readSteps(row.steps)
    setEditor({
      row,
      title: row.title,
      nameAr: row.nameAr ?? '',
      description: row.description ?? '',
      appliesTo: row.appliesTo ?? '',
      steps: steps.length
        ? steps.map((s) => ({ uid: nextUid++, key: s.key, title: s.title, titleAr: s.titleAr ?? '', approverRole: s.approverRole }))
        : [blankStep()],
    })
  }

  const openDeviceDraft = (draft: SavedWorkflow) => {
    setAttempted(false)
    setEditor({
      fromDevice: draft.id,
      title: draft.name,
      nameAr: '',
      description: draft.desc,
      appliesTo: '',
      steps: draft.steps.length ? draft.steps.map((s) => blankStep(s)) : [blankStep()],
    })
  }

  const allowedRoles = useMemo(() => approverRolesFor(editor?.appliesTo ?? '', matrix), [editor?.appliesTo, matrix])

  const problem = useMemo(() => {
    if (!editor) return null
    if (!editor.title.trim()) return t('Give the workflow a name.')
    if (editor.steps.length === 0) return t('A workflow needs at least one step.')
    if (editor.steps.length > MAX_STEPS) return t('A workflow can have at most 10 steps. Remove the extra steps before saving.')
    if (editor.steps.some((s) => !s.title.trim() || !allowedRoles.includes(s.approverRole))) {
      return t('Each step needs a label and an approver who may decide it.')
    }
    return null
  }, [editor, allowedRoles, t])

  const patchStep = (uid: number, patch: Partial<EditorStep>) =>
    setEditor((e) => e && { ...e, steps: e.steps.map((s) => (s.uid === uid ? { ...s, ...patch } : s)) })

  const moveStep = (index: number, by: -1 | 1) =>
    setEditor((e) => {
      if (!e) return e
      const steps = [...e.steps]
      const [step] = steps.splice(index, 1)
      steps.splice(index + by, 0, step!)
      return { ...e, steps }
    })

  const save = async () => {
    if (!editor) return
    setAttempted(true)
    if (problem) return
    const keys = stepKeys(editor.steps.map((s) => ({ key: s.key, title: s.title.trim() })))
    const steps: WorkflowStepRow[] = editor.steps.map((s, i) => ({
      key: keys[i]!,
      title: s.title.trim(),
      ...(s.titleAr.trim() ? { titleAr: s.titleAr.trim() } : {}),
      approverRole: s.approverRole,
    }))
    const title = editor.title.trim()
    const nameAr = editor.nameAr.trim()
    const description = editor.description.trim()
    setSaving(true)
    try {
      if (editor.row) {
        const id = editor.row._id ?? editor.row.id
        const patch = {
          title,
          nameAr: nameAr || null,
          description: description || null,
          appliesTo: editor.appliesTo || null,
          steps,
        } as unknown as Partial<WorkflowBuilderRow>
        await update.mutateAsync({
          id,
          patch,
          options: editor.row._version === undefined ? undefined : { version: editor.row._version },
        })
        toast.show({ title: t('Workflow updated'), description: title })
      } else {
        const input = {
          title,
          ...(nameAr ? { nameAr } : {}),
          ...(description ? { description } : {}),
          ...(editor.appliesTo ? { appliesTo: editor.appliesTo } : {}),
          steps,
        } as unknown as WorkflowBuilderRow
        await create.mutateAsync({ input })
        if (editor.fromDevice) forgetDeviceDraft(editor.fromDevice)
        toast.show({ title: t('Workflow created'), description: title })
      }
      setEditor(null)
    } catch (cause) {
      fail(cause)
    } finally {
      setSaving(false)
    }
  }

  const setStatus = async (row: WorkflowBuilderRow, status: 'draft' | 'active' | 'archived') => {
    try {
      await update.mutateAsync({
        id: row._id ?? row.id,
        patch: { status },
        options: row._version === undefined ? undefined : { version: row._version },
      })
      toast.show({ title: t(STATUS_LABEL[status]!), description: row.title })
    } catch (cause) {
      fail(cause)
    }
  }

  const rows = workflows.data ?? []

  const notRunnable = (row: WorkflowBuilderRow): string | null => {
    if (row.runnable !== false) return null
    if (!row.appliesTo) return t('Choose what it applies to before it can run.')
    return t('Its steps cannot be run as saved. Open it and save the steps again.')
  }

  const stepsOf = (row: WorkflowBuilderRow) => {
    const steps = readSteps(row.steps)
    if (steps.length === 0) return <span className="text-xs text-faint">{t('No steps')}</span>
    return (
      <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
        {steps.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="rounded-lg border border-border bg-inset px-2 py-0.5 text-[11px] font-medium text-body">
              {language === 'ar' && s.titleAr ? s.titleAr : s.title}
              <span className="text-faint"> · {roleName(s.approverRole)}</span>
            </span>
            {i < steps.length - 1 && <Icon name="ArrowRight" size={12} className="text-faint rtl:rotate-180" />}
          </li>
        ))}
      </ol>
    )
  }

  const actions = (row: WorkflowBuilderRow) => {
    if (!mayEdit || row.status === 'archived') return null
    const label = (verb: string) => `${t(verb)}: ${row.title}`
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="outline" onClick={() => openRow(row)} aria-label={label('Edit')}>
          <Icon name="Pencil" size={14} />
          {t('Edit')}
        </Button>
        {row.status === 'active' ? (
          <Button size="sm" variant="subtle" onClick={() => void setStatus(row, 'draft')} aria-label={label('Return to draft')}>
            {t('Return to draft')}
          </Button>
        ) : (
          <Button size="sm" variant="subtle" onClick={() => void setStatus(row, 'active')} aria-label={label('Activate')}>
            {t('Activate')}
          </Button>
        )}
        <Button size="sm" variant="subtle" onClick={() => void setStatus(row, 'archived')} aria-label={label('Archive')}>
          {t('Archive')}
        </Button>
      </div>
    )
  }

  const columns: Column<WorkflowBuilderRow>[] = [
    {
      header: 'Title',
      cell: (r) => (
        <div className="min-w-0">
          <div className="font-semibold text-heading">{language === 'ar' && r.nameAr ? r.nameAr : r.title}</div>
          {r.description && <div className="text-xs text-muted">{r.description}</div>}
        </div>
      ),
    },
    { header: 'Applies to', cell: (r) => (r.appliesTo === 'requisition' ? t('Purchase requisitions') : t('Nothing yet')) },
    { header: 'Steps', cell: stepsOf },
    {
      header: 'Status',
      cell: (r) => (
        <div className="flex flex-col gap-1">
          <span>{statusText(r)}</span>
          {notRunnable(r) && (
            <span className="flex items-center gap-1 text-[11px] text-salis-orange">
              <Icon name="AlertTriangle" size={12} />
              {notRunnable(r)}
            </span>
          )}
        </div>
      ),
    },
    { header: 'Runs', numeric: true, cell: (r) => String(r.runCount ?? 0) },
    { header: 'Actions', cell: (r) => actions(r) },
  ]

  const newWorkflowButton = mayCreate && (
    <Button onClick={openNew}>
      <Icon name="Plus" size={16} />
      {t('New Workflow')}
    </Button>
  )

  const deviceSection = deviceDrafts.length > 0 && (
    <section aria-label={t('Drafts on this device')}>
      <h2 className="mb-1 text-sm font-bold text-heading">{t('Drafts on this device')}</h2>
      <p className="mb-3 text-xs text-muted">
        {t('These were saved on this device before workflows were stored for your organization. Open one to save it there.')}
      </p>
      <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
        {deviceDrafts.map((w) => (
          <Card key={w.id} className="rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-bold text-heading">{w.name}</h3>
                {w.desc && <p className="m-0 mt-0.5 text-xs text-muted">{w.desc}</p>}
              </div>
              <Badge background="var(--tint-orange)" color="var(--salis-orange)">
                {t('On this device')}
              </Badge>
            </div>
            {w.steps.length > 0 && (
              <ol className="mt-3 flex list-none flex-wrap items-center gap-2 p-0">
                {w.steps.map((s, i) => (
                  <li key={`${w.id}-${i}`} className="rounded-lg border border-border bg-inset px-2 py-1 text-[11px] font-medium text-body">
                    {s}
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {mayCreate && (
                <Button size="sm" variant="outline" onClick={() => openDeviceDraft(w)} aria-label={`${t('Open in editor')}: ${w.name}`}>
                  {t('Open in editor')}
                </Button>
              )}
              <Button size="sm" variant="subtle" onClick={() => forgetDeviceDraft(w.id)} aria-label={`${t('Delete draft')}: ${w.name}`}>
                <Icon name="Trash2" size={14} />
                {t('Delete draft')}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  )

  const editorModal = editor && (
    <Modal
      open
      onClose={() => !saving && setEditor(null)}
      variant="crud"
      icon="GitBranch"
      title={editor.row ? 'Edit Workflow' : 'New Workflow'}
      dismissible={!saving}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" onClick={() => setEditor(null)} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? t('Saving...') : editor.row ? t('Save Changes') : t('Create Workflow')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-body">
            {t('Name')}
            <Input
              value={editor.title}
              onChange={(e) => setEditor({ ...editor, title: e.target.value })}
              placeholder={t('e.g. Parts approval')}
              maxLength={200}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-body">
            {t('Arabic Name')}
            <Input dir="rtl" value={editor.nameAr} onChange={(e) => setEditor({ ...editor, nameAr: e.target.value })} maxLength={200} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Description')}
          <Input
            value={editor.description}
            onChange={(e) => setEditor({ ...editor, description: e.target.value })}
            placeholder={t('What this workflow is for')}
            maxLength={2000}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-body">
          {t('Applies to')}
          <Select value={editor.appliesTo} onChange={(e) => setEditor({ ...editor, appliesTo: e.target.value })}>
            <option value="">{t('Nothing yet (saved, never run)')}</option>
            <option value="requisition">{t('Purchase requisitions')}</option>
          </Select>
        </label>

        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-xs font-bold text-heading">{t('Approval steps, in order')}</legend>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {editor.steps.map((step, index) => (
              <li key={step.uid} className="flex flex-col gap-2 rounded-xl border border-border bg-inset p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-heading">
                    {t('Step')} {index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => moveStep(index, -1)} aria-label={`${t('Move step up')} ${index + 1}`}>
                      <Icon name="ArrowUp" size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={index === editor.steps.length - 1}
                      onClick={() => moveStep(index, 1)}
                      aria-label={`${t('Move step down')} ${index + 1}`}
                    >
                      <Icon name="ArrowDown" size={14} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={editor.steps.length === 1}
                      onClick={() => setEditor({ ...editor, steps: editor.steps.filter((s) => s.uid !== step.uid) })}
                      aria-label={`${t('Remove step')} ${index + 1}`}
                    >
                      <Icon name="Trash2" size={14} />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    aria-label={t('Step label')}
                    value={step.title}
                    onChange={(e) => patchStep(step.uid, { title: e.target.value })}
                    maxLength={200}
                    invalid={attempted && !step.title.trim()}
                  />
                  <Input
                    aria-label={t('Step label in Arabic')}
                    dir="rtl"
                    value={step.titleAr}
                    onChange={(e) => patchStep(step.uid, { titleAr: e.target.value })}
                    maxLength={200}
                  />
                  <Select
                    aria-label={t('Approver')}
                    value={step.approverRole}
                    onChange={(e) => patchStep(step.uid, { approverRole: e.target.value })}
                    invalid={attempted && !allowedRoles.includes(step.approverRole)}
                  >
                    <option value="">{t('Choose the approving role')}</option>
                    {allowedRoles.map((id) => (
                      <option key={id} value={id}>
                        {roleName(id)}
                      </option>
                    ))}
                  </Select>
                </div>
              </li>
            ))}
          </ol>
          <div>
            <Button
              size="sm"
              variant="outline"
              disabled={editor.steps.length >= MAX_STEPS}
              onClick={() => setEditor({ ...editor, steps: [...editor.steps, blankStep()] })}
            >
              <Icon name="Plus" size={14} />
              {t('Add Step')}
            </Button>
          </div>
        </fieldset>

        <p className="m-0 text-[11px] text-muted">
          {t('A new workflow is saved as a draft. Activate it from the list once it applies to something.')}
        </p>
        {attempted && problem && (
          <p role="alert" className="m-0 flex items-center gap-1.5 text-xs text-salis-orange">
            <Icon name="AlertTriangle" size={14} />
            {problem}
          </p>
        )}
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
            <MobileCardHeader title={r.title} trailing={<span className="text-xs text-muted">{statusText(r)}</span>} />
            <MobileCardRow label={t('Steps')} value={stepsOf(r)} />
            <MobileCardRow label={t('Runs')} value={String(r.runCount ?? 0)} />
            {r.description && <MobileCardRow label={t('Description')} value={r.description} />}
            {actions(r)}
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
        {deviceSection}
        {body}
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
      {deviceSection}
      {body}
      {editorModal}
    </div>
  )
}
