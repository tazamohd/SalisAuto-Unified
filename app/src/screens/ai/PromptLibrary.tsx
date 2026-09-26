import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import { AI_PROMPT_CATEGORIES, AI_PROMPT_TRANSITIONS, type AiPromptRow, type AiPromptStatus } from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { IsoDate, Pill, TransitionActions, type Tone } from '../compliance/shared'
import { AiPage } from './ai-shared'

/** Prompt Library (BLK-013 wave 2, pack AI).
 *
 *  Was an honest gap over nine fixture prompt cards. Now the organization's
 *  own prompts, `aiPrompts` (`GET/POST/PATCH /ai/prompts`), versioned: every
 *  version of a prompt shares its family code (`PRM-…`) and carries a version
 *  number. A version is written as a draft, published, and archived; only a
 *  draft's text can change, and publishing a version archives the family's
 *  previously published one — the server enforces all of it
 *  (`AI_PROMPT_TRANSITIONS`, and a unique index for "one live version"). To
 *  change a published prompt, start a new version from it.
 *
 *  Published prompts are what the assistant screens offer to run. The
 *  fixture's "use count" and favourites are gone: nothing records either. */
const STATUS_TONE: Record<AiPromptStatus, Tone> = { draft: 'orange', published: 'blue', archived: 'neutral' }
const STATUS_LABEL: Record<AiPromptStatus, string> = { draft: 'Draft', published: 'Published', archived: 'Archived' }
const MOVE_LABEL: Partial<Record<AiPromptStatus, string>> = { published: 'Publish', archived: 'Archive' }
const CATEGORY_LABEL: Record<string, string> = {
  operations: 'Operations',
  workshop: 'Workshop',
  customers: 'Customers',
  finance: 'Finance',
  inventory: 'Inventory',
  other: 'Other',
}

type Editing = { mode: 'create' } | { mode: 'edit'; row: AiPromptRow } | { mode: 'version'; row: AiPromptRow }

function PromptFormModal({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('aiPrompts')
  const update = useUpdate('aiPrompts')
  const source = editing.mode === 'create' ? null : editing.row
  const [title, setTitle] = useState(source?.title ?? '')
  const [category, setCategory] = useState<string>(source?.category ?? 'other')
  const [description, setDescription] = useState(source?.description ?? '')
  const [body, setBody] = useState(source?.body ?? '')
  const [error, setError] = useState<string | null>(null)
  const busy = create.isPending || update.isPending

  const heading =
    editing.mode === 'create' ? 'New Prompt' : editing.mode === 'edit' ? 'Edit Draft' : 'New Version'

  const submit = async () => {
    setError(null)
    if (!title.trim() || !body.trim()) {
      setError(t('A prompt needs a title and its text.'))
      return
    }
    try {
      if (editing.mode === 'edit') {
        await update.mutateAsync({
          id: editing.row._id!,
          patch: { title: title.trim(), category, description: description.trim() || null, body: body.trim() } as never,
        })
      } else {
        await create.mutateAsync({
          input: {
            title: title.trim(),
            category,
            body: body.trim(),
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(editing.mode === 'version' ? { basedOn: editing.row._id } : {}),
          } as never,
        })
      }
      toast.show({ title: t('Prompt saved'), description: title.trim() })
      onClose()
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={heading}
      icon="BookMarked"
      description={editing.mode === 'version' ? t('The new version starts as a draft; the published one stays live until you publish this.') : undefined}
      footer={
        <>
          <Button variant="subtle" onClick={onClose}>{t('Cancel')}</Button>
          <Button onClick={() => void submit()} disabled={busy}>{busy ? t('Saving...') : t('Save Draft')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Title')}</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Category')}</span>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {AI_PROMPT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(CATEGORY_LABEL[c] ?? c)}</option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('What it is for')}</span>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Prompt text')}</span>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7} maxLength={8000} />
        </label>
        {error ? <p role="alert" className="text-[13px] text-salis-orange">{error}</p> : null}
      </div>
    </Modal>
  )
}

export function PromptLibrary() {
  const { t } = usePreferences()
  const { can } = useSession()
  const prompts = useCollection('aiPrompts', { sort: 'createdAt:desc', pageSize: 200 })
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | AiPromptStatus>('all')
  const [editing, setEditing] = useState<Editing | null>(null)
  const mayCreate = can('ai', 'c')
  const mayEdit = can('ai', 'e')

  /* One card per family, newest version first inside it. */
  const families = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const rows = (prompts.data ?? []).filter(
      (r) =>
        (status === 'all' || (r.status ?? 'draft') === status) &&
        (!needle || [r.code ?? '', r.title, r.body, r.description ?? ''].some((v) => v.toLowerCase().includes(needle))),
    )
    /* A row a demo build created locally carries none of the server-derived
     * fields; it is shown as what the server would make it — version 1 of its
     * own family, a draft — since every prompt starts there. */
    const byCode = new Map<string, AiPromptRow[]>()
    for (const raw of rows) {
      const r: AiPromptRow = { ...raw, code: raw.code ?? raw._id ?? '—', versionNo: raw.versionNo ?? 1, status: raw.status ?? 'draft' }
      byCode.set(r.code, [...(byCode.get(r.code) ?? []), r])
    }
    return [...byCode.entries()].map(([code, versions]) => ({
      code,
      versions: versions.sort((a, b) => b.versionNo - a.versionNo),
    }))
  }, [prompts.data, query, status])

  const counts = useMemo(() => {
    const rows = prompts.data ?? []
    return {
      families: new Set(rows.map((r) => r.code)).size,
      published: rows.filter((r) => r.status === 'published').length,
      drafts: rows.filter((r) => (r.status ?? 'draft') === 'draft').length,
    }
  }, [prompts.data])

  return (
    <AiPage
      icon="BookMarked"
      title="Prompt Library"
      subtitle={t('Versioned prompts the assistants can run')}
      actions={
        mayCreate ? (
          <Button onClick={() => setEditing({ mode: 'create' })}>
            <Icon name="Plus" size={16} />
            {t('New Prompt')}
          </Button>
        ) : null
      }
    >
      {editing ? <PromptFormModal editing={editing} onClose={() => setEditing(null)} /> : null}

      <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted">
        <span>{`${counts.families} ${t('prompts')}`}</span>
        <span>·</span>
        <span>{`${counts.published} ${t('published')}`}</span>
        <span>·</span>
        <span>{`${counts.drafts} ${t('drafts')}`}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Code, title or text')}
          aria-label={t('Search prompts')}
          inputSize="sm"
          className="max-w-xs"
        />
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label={t('Status')}>
          <option value="all">{t('All statuses')}</option>
          <option value="draft">{t('Draft')}</option>
          <option value="published">{t('Published')}</option>
          <option value="archived">{t('Archived')}</option>
        </Select>
      </div>

      {prompts.isLoading ? (
        <Card className="p-4"><Loading /></Card>
      ) : prompts.isError ? (
        <Card className="p-4"><ErrorState description={prompts.error?.message} onRetry={() => void prompts.refetch()} /></Card>
      ) : families.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="BookMarked"
            title={t((prompts.data ?? []).length === 0 ? 'No prompts yet' : 'No prompts match')}
            description={(prompts.data ?? []).length === 0 ? t('Write a prompt, then publish it so the assistants can run it.') : undefined}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {families.map(({ code, versions }) => {
            const head = versions[0]!
            return (
              <Card key={code} className="flex flex-col gap-3 p-4" data-testid={`prompt-family-${code}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-semibold text-heading">{head.title}</h2>
                    <p className="text-[12px] text-muted">
                      <span dir="ltr" className="font-mono">{code}</span> · {t(CATEGORY_LABEL[head.category] ?? head.category)}
                    </p>
                  </div>
                </div>
                <ul className="flex flex-col gap-2">
                  {versions.map((v) => (
                    <li key={v._id} className="flex flex-col gap-1.5 rounded-lg border border-border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[12px] text-heading" dir="ltr">{`v${v.versionNo}`}</span>
                        <Pill tone={STATUS_TONE[v.status]}>{t(STATUS_LABEL[v.status])}</Pill>
                        {v.publishedAt ? (
                          <span className="flex items-center gap-1 text-[11px] text-muted">
                            {t('Published')} <IsoDate value={v.publishedAt} />
                          </span>
                        ) : null}
                      </div>
                      {v.description ? <p className="text-[12.5px] text-muted">{v.description}</p> : null}
                      <p className="line-clamp-3 whitespace-pre-wrap text-[13px] text-body">{v.body}</p>
                      <div className="flex flex-wrap gap-2">
                        {mayEdit ? (
                          <TransitionActions
                            collection="aiPrompts"
                            row={v}
                            status={v.status}
                            table={AI_PROMPT_TRANSITIONS}
                            labels={MOVE_LABEL}
                            rowLabel={`${v.title} v${v.versionNo}`}
                          />
                        ) : null}
                        {mayEdit && v.status === 'draft' ? (
                          <Button size="sm" variant="subtle" onClick={() => setEditing({ mode: 'edit', row: v })} aria-label={`${t('Edit')}: ${v.title} v${v.versionNo}`}>
                            <Icon name="Pencil" size={13} />
                            {t('Edit')}
                          </Button>
                        ) : null}
                        {mayCreate && v.status !== 'draft' ? (
                          <Button size="sm" variant="subtle" onClick={() => setEditing({ mode: 'version', row: v })} aria-label={`${t('New Version')}: ${v.title} v${v.versionNo}`}>
                            <Icon name="Copy" size={13} />
                            {t('New Version')}
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      )}
    </AiPage>
  )
}
