import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { starterBlanks } from '@contract'
import { Link } from 'react-router'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { adminRemainderApi } from '@/data/repository'
import { cn } from '@/lib/cn'
import { usePagedCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { MAX_PAGE_SIZE } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { BrandedDocumentModal } from './BrandedDocumentModal'
import { StarterTemplates } from './StarterTemplates'
import { TEMPLATE_KIND_OPTIONS, TemplateFormModal } from './TemplateFormModal'
import { refusalText } from '@/lib/refusal-text'

/** Templates (BLK-013). Was an honest gap naming a `documentTemplates`
 *  collection that did not exist; it now reads and writes `documentTemplates`
 *  (`/document-templates`, gated on `admin`).
 *
 *  Each template is an org's own wording for an estimate, invoice, job card or
 *  an SMS / WhatsApp / email message, in Arabic or English. The placeholders a
 *  kind may use are declared once in `@salis/contract` and enforced on the
 *  form and on the server alike, so a `{{name}}` that would print as literal
 *  braces in front of a customer cannot be saved.
 *
 *  **Branded documents (V5-02).** An invoice, estimate or job-card template
 *  can be drawn onto a real record in the organization's brand — preview,
 *  print, download, archive and send — through `BrandedDocumentModal`. The
 *  legally fixed blocks of the document (ZATCA fields included) are not the
 *  template's to move. SMS, WhatsApp and email templates are wording only and
 *  carry no layout. The text preview in the form still renders the draft with
 *  labelled sample values only.
 *
 *  **Ready-made templates.** The list starts empty, so `StarterTemplates`
 *  offers standard wording for an invoice, a quotation and a job order in both
 *  languages; one click stores it as a draft to edit. A template that still
 *  holds a `[bracketed]` part to fill in says so where it is open.
 *
 *  **Design port (T10).** Reskinned to `project/workshop-flow/SettingsTemplates`
 *  — a template list beside one selected template's text, placeholders and a
 *  preview — on both compositions. The board is the message-kind subset of this
 *  screen; document kinds stay. What the board draws that the data cannot hold
 *  (WhatsApp-side approval, an Arabic/English pair per template, a required-
 *  variable set, a 1,024-character limit) is omitted and recorded in
 *  `project-control/design-port/WAVE-0.md`, section 9. */
type Template = RowOf<'documentTemplates'>

const KIND_LABEL: Record<string, string> = Object.fromEntries(TEMPLATE_KIND_OPTIONS.map((o) => [o.value, o.label]))

/** The kinds that print as a document and so can be branded; the rest are messages. */
const isPrintable = (r: Template): boolean => r.kind === 'invoice' || r.kind === 'estimate' || r.kind === 'job-card'

const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  archived: ['var(--tint-orange)', 'var(--salis-orange)'],
}
const STATUS_LABEL: Record<string, string> = { draft: 'Draft', active: 'Active', archived: 'Archived' }

export function Templates() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const mayWrite = can('admin', 'c')
  const mayEdit = can('admin', 'e')
  const { data, isLoading, isError, error, refetch } = usePagedCollection('documentTemplates', { pageSize: MAX_PAGE_SIZE })
  const rows = useMemo(() => data?.rows ?? [], [data])
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Template | null>(null)
  const [branding, setBranding] = useState<Template | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) => r.name.toLowerCase().includes(needle) || r.body.toLowerCase().includes(needle))
  }, [rows, query])

  /* The list above is one page. Whether a starter is already stored has to be
   * answered from every template, so past one page the whole collection is
   * read for that check alone. */
  const hasMorePages = (data?.page.totalPages ?? 1) > 1
  const whole = useWholeCollection('documentTemplates', undefined, { enabled: mayWrite && hasMorePages })

  const keyOf = (r: Template, i: number) => rowId(r) ?? `${r.name}-${i}`
  /* A name is unique only within a kind and a language, so a row with no id
   * yet is told apart by all three. */
  const identityOf = (r: Template) => `new:${r.kind}:${r.locale}:${r.name}`
  /* The board always has one template open. With nothing picked yet, the
   * first row the search leaves is the open one. */
  const selected =
    filtered.find((r, i) => keyOf(r, i) === picked) ??
    filtered.find((r) => identityOf(r) === picked) ??
    filtered[0] ??
    null

  const statusBadge = (r: Template) => {
    const [bg, fg] = STATUS_PALETTE[r.status] ?? STATUS_PALETTE.draft
    return <Badge background={bg} color={fg}>{t(STATUS_LABEL[r.status] ?? r.status)}</Badge>
  }
  const kindLine = (r: Template) => `${t(KIND_LABEL[r.kind] ?? r.kind)} · ${r.locale === 'ar' ? t('Arabic') : t('English')}`

  const notice = (
    <Card className="flex items-start gap-3 p-4">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <p className="m-0 text-[13px] text-body">
        {t('Templates are stored and checked here. An invoice, estimate or job-card template can be drawn onto a real record in your brand. Messages (SMS, WhatsApp, email) are not sent from them yet.')}
      </p>
    </Card>
  )

  const newButton = mayWrite ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New template')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Search templates')}
      aria-label={t('Search templates')}
      inputSize="sm"
    />
  )

  const total = data ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t('Templates on record:')} <span className="font-mono" dir="ltr">{data.page.total}</span>
    </p>
  ) : null

  /* The board's list: one radio-like row per template, the open one ringed. */
  const list = (
    <Card className="flex flex-col gap-2 p-4">
      <h2 className="m-0 text-[14px] font-bold text-heading">{t('Templates')}</h2>
      {search}
      {total}
      {filtered.length === 0 ? (
        <EmptyState
          icon="FileCode"
          title={rows.length === 0 ? t('No templates yet') : t('No templates match the search')}
          description={rows.length === 0 ? t('Create the first one, or add a ready-made one below.') : undefined}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {filtered.map((r, i) => {
            const on = selected === r
            return (
              <li key={keyOf(r, i)}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(keyOf(r, i))}
                  className={cn(
                    'flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-start font-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue',
                    on ? 'border-2 border-salis-blue bg-tint-blue' : 'border border-border bg-card'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-5 w-5 flex-shrink-0 rounded-full bg-card',
                      on ? 'border-[6px] border-salis-blue' : 'border-2 border-muted'
                    )}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13.5px] font-semibold text-heading">{r.name}</span>
                    <span className="text-[12px] text-muted">{kindLine(r)}</span>
                  </span>
                  {statusBadge(r)}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )

  /* Opens the template a starter just became, once the list has it. */
  const starters = mayWrite ? (
    <StarterTemplates
      existing={hasMorePages ? whole.data ?? rows : rows}
      ready={!hasMorePages || whole.isSuccess}
      onAdded={(created) => {
        setQuery('')
        setPicked(rowId(created) ?? identityOf(created))
      }}
    />
  ) : null

  const editor = selected ? <TemplatePane template={selected} statusBadge={statusBadge(selected)} kindLine={kindLine(selected)} mayEdit={mayEdit} onEdit={() => setEditing(selected)} onBrand={() => setBranding(selected)} /> : null

  const content: ReactNode = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : isLoading ? (
    <Card className="p-6">
      <Loading label={t('Loading templates…')} />
    </Card>
  ) : null

  const modals = (
    <>
      <TemplateFormModal open={creating} onClose={() => setCreating(false)} />
      <TemplateFormModal open={Boolean(editing)} onClose={() => setEditing(null)} existingRecord={editing ?? undefined} />
      <BrandedDocumentModal
        open={Boolean(branding)}
        onClose={() => setBranding(null)}
        initial={
          branding
            ? {
                kind: branding.kind as 'invoice' | 'estimate' | 'job-card',
                locale: branding.locale as 'ar' | 'en',
                templateId: rowId(branding),
              }
            : undefined
        }
      />
    </>
  )

  if (isMobile) {
    /* Under the shell's app bar: `PhoneBoard`'s `h1`, the content, and the
     * edit or new action in a `BottomActionBar`. */
    const primary = selected && mayEdit ? (
      <Button size="lg" onClick={() => setEditing(selected)}>
        <Icon name="Pencil" size={18} />
        {t('Edit')}
      </Button>
    ) : newButton
    return (
      <PhoneBoard
        title="Message templates"
        subtitle="Document and message wording"
        actionBar={primary ?? undefined}
        actionBarSecondary={primary && selected && mayEdit ? newButton : undefined}
      >
        {modals}
        {notice}
        {content ?? (
          <>
            {editor}
            {list}
            {starters}
          </>
        )}
      </PhoneBoard>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-[14px] text-muted">
        <Link to="/settings" className="text-salis-blue hover:underline">
          {t('Settings')}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-heading">{t('Message templates')}</span>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="FileCode" title={t('Message templates')} subtitle={t('Document and message wording')} />
        {newButton}
      </div>
      {modals}
      {notice}
      {content ?? (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
            {editor ?? (
              <Card className="p-6">
                {/* Its own wording: the table's default, «Nothing matches the
                 * current filters», read as a filter problem with no filter set. */}
                <EmptyState
                  icon="FileCode"
                  title={t('No template selected')}
                  description={
                    rows.length === 0
                      ? t('A template you create opens here for editing.')
                      : t('Pick a template from the list to edit it here.')
                  }
                />
              </Card>
            )}
          </div>
          <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
            {list}
            {starters}
          </aside>
        </div>
      )}
    </div>
  )
}

interface PaneProps {
  template: Template
  statusBadge: ReactNode
  kindLine: string
  mayEdit: boolean
  onEdit: () => void
  onBrand: () => void
}

/** The board's open template: its name and status, the stored text, the
 *  placeholders it uses, and a preview rendered by the server with labelled
 *  sample values (`POST /document-templates/preview`), never with invented
 *  customer data. */
function TemplatePane({ template, statusBadge, kindLine, mayEdit, onEdit, onBrand }: PaneProps) {
  const { t, rtl } = usePreferences()
  const dir = template.locale === 'ar' ? 'rtl' : 'ltr'
  /* `placeholders` is computed by the server from the stored text, so a row that has not been through the server (the optimistic frame of a create) carries none; reading the array straight through crashed the view (SAL-01). */
  const placeholders = template.placeholders ?? []
  const blanks = starterBlanks(template.body)
  const preview = useQuery({
    queryKey: ['document-template-preview', rowId(template), template.body, template.subject ?? null],
    queryFn: () =>
      adminRemainderApi!.previewTemplate({
        kind: template.kind,
        locale: template.locale as 'ar' | 'en',
        body: template.body,
        ...(template.kind === 'email' && template.subject ? { subject: template.subject } : {}),
      }),
    enabled: adminRemainderApi !== null,
  })

  return (
    <>
      <Card className="flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="m-0 text-[18px] font-bold text-heading">{template.name}</h2>
            <span className="text-[12.5px] text-muted">{kindLine}</span>
          </div>
          {statusBadge}
          {isPrintable(template) ? (
            <Button size="sm" variant="subtle" onClick={onBrand}>
              <Icon name="Printer" size={13} />
              {t('Branded document')}
            </Button>
          ) : null}
          {mayEdit ? (
            <Button size="sm" variant="subtle" onClick={onEdit}>
              <Icon name="Pencil" size={13} />
              {t('Edit')}
            </Button>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-2.5 p-5">
        <h3 className="m-0 text-[14px] font-bold text-heading">{t('Message')}</h3>
        {template.subject ? <p dir={dir} className="m-0 text-[13px] font-semibold text-heading">{template.subject}</p> : null}
        <p dir={dir} className="m-0 whitespace-pre-wrap rounded-lg border border-border bg-page px-3 py-2.5 text-[14px] leading-relaxed text-body">
          {template.body}
        </p>
        <span className="text-[12px] text-muted">
          <span dir="ltr" className="font-mono">{template.body.length}</span> {t('characters')}
        </span>
        {blanks.length > 0 ? (
          <p role="note" className="m-0 flex items-start gap-1.5 text-[12.5px] font-semibold text-salis-orange">
            <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
            <span>
              {t('Parts in square brackets still to replace with your own terms:')}{' '}
              <span dir="ltr" className="font-mono">{blanks.length}</span>
            </span>
          </p>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-2.5 p-5">
        <h3 className="m-0 text-[14px] font-bold text-heading">{t('Placeholders')}</h3>
        {placeholders.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('This template uses no placeholders.')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {placeholders.map((name) => (
              <li key={name} dir="ltr" translate="no" className="inline-flex h-6 items-center rounded-full bg-tint-blue px-2.5 font-mono text-[11px] font-semibold text-salis-blue">
                {name}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-2.5 p-5">
        <h3 className="m-0 text-[14px] font-bold text-heading">{t('Preview')}</h3>
        {adminRemainderApi === null ? (
          <p className="m-0 text-[13px] text-muted">{t("The preview is rendered on the workshop's server, which this build is not connected to, so none is shown.")}</p>
        ) : preview.isLoading ? (
          <Loading label={t('Rendering preview...')} />
        ) : preview.isError ? (
          <ErrorState description={refusalText(preview.error, t, rtl)} onRetry={() => void preview.refetch()} />
        ) : preview.data ? (
          <section aria-label={t('Template preview')} className="rounded-xl bg-tint-neutral p-3">
            <p dir={dir} className="m-0 max-w-[420px] whitespace-pre-wrap rounded-lg bg-card px-3 py-2.5 text-[14px] leading-relaxed text-body">
              {preview.data.body}
            </p>
          </section>
        ) : null}
        <p className="m-0 text-[12px] text-muted">{t('Shown with labelled sample values, not a real customer’s.')}</p>
      </Card>
    </>
  )
}
