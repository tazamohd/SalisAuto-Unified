import { useMemo, useState } from 'react'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { MAX_PAGE_SIZE } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { BrandedDocumentModal } from './BrandedDocumentModal'
import { TEMPLATE_KIND_OPTIONS, TemplateFormModal } from './TemplateFormModal'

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
 *  labelled sample values only. */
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
  const rows = data?.rows ?? []
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Template | null>(null)
  const [branding, setBranding] = useState<Template | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) => r.name.toLowerCase().includes(needle) || r.body.toLowerCase().includes(needle))
  }, [rows, query])

  const statusBadge = (r: Template) => {
    const [bg, fg] = STATUS_PALETTE[r.status] ?? STATUS_PALETTE.draft
    return <Badge background={bg} color={fg}>{t(STATUS_LABEL[r.status] ?? r.status)}</Badge>
  }

  const columns: Column<Template>[] = [
    { header: 'Name', cell: (r) => r.name },
    { header: 'Kind', cell: (r) => t(KIND_LABEL[r.kind] ?? r.kind) },
    { header: 'Language', cell: (r) => (r.locale === 'ar' ? t('Arabic') : t('English')) },
    { header: 'Status', cell: statusBadge },
    {
      header: 'Placeholders',
      cell: (r) => {
        /* `placeholders` is computed by the server from the stored text, so a
         * row that has not been through the server — the optimistic frame of a
         * create, or a row a test seeded bare — carries none, and reading the
         * array straight through crashed the table (SAL-01). An em dash is
         * what the row actually knows. */
        const placeholders = r.placeholders ?? []
        return (
          <span dir="ltr" translate="no" className="font-mono text-[11px] text-muted">
            {placeholders.length > 0 ? placeholders.join(', ') : '—'}
          </span>
        )
      },
    },
    {
      header: 'Actions',
      cell: (r: Template) => (
        <span className="flex flex-wrap gap-2">
          {isPrintable(r) ? (
            <Button size="sm" variant="subtle" onClick={() => setBranding(r)}>
              <Icon name="Printer" size={13} />
              {t('Branded document')}
            </Button>
          ) : null}
          {mayEdit ? (
            <Button size="sm" variant="subtle" onClick={() => setEditing(r)}>
              <Icon name="Pencil" size={13} />
              {t('Edit')}
            </Button>
          ) : null}
        </span>
      ),
    },
  ]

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

  const body = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Templates"
      columns={columns}
      rows={filtered}
      rowKey={(r, i) => rowId(r) ?? `${r.name}-${i}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.name} trailing={statusBadge(r)} />
          <MobileCardRow label={t('Kind')} value={t(KIND_LABEL[r.kind] ?? r.kind)} />
          <MobileCardRow label={t('Language')} value={(r.locale === 'ar' ? t('Arabic') : t('English'))} />
          {isPrintable(r) ? (
            <Button size="sm" variant="subtle" onClick={() => setBranding(r)}>
              <Icon name="Printer" size={13} />
              {t('Branded document')}
            </Button>
          ) : null}
          {mayEdit ? (
            <Button size="sm" variant="subtle" onClick={() => setEditing(r)}>
              <Icon name="Pencil" size={13} />
              {t('Edit')}
            </Button>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="FileCode"
          title={(rows.length === 0 ? t('No templates yet') : t('No templates match the search'))}
          description={rows.length === 0 ? t('Create the first one to store your own wording.') : undefined}
        />
      }
    />
  )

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

  const total = data ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t('Templates on record:')} <span className="font-mono" dir="ltr">{data.page.total}</span>
    </p>
  ) : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="FileCode" title={t('Templates')} subtitle={t('Document and message wording')} />
        {newButton}
        {modals}
        {notice}
        {total}
        {search}
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="FileCode" title={t('Templates')} subtitle={t('Document and message wording')} />
        {newButton}
      </div>
      {modals}
      {notice}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">{search}</div>
        {total}
      </div>
      {body}
    </div>
  )
}
