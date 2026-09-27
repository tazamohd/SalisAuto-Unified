import { useMemo, useState } from 'react'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { API_URL, adminRemainderApi, getAccessToken } from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, useDelete, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { DOCUMENT_CATEGORY_OPTIONS, DocumentUploadModal, LINK_TYPES } from './DocumentUploadModal'

/** Document Management (BLK-013). Was an honest gap naming a
 *  `documentManagement` collection that did not exist. It now reads
 *  `documents` (`/documents`, gated on `admin`), uploads through
 *  `POST /documents/upload` and downloads through the authenticated
 *  `GET /documents/:id/file`.
 *
 *  The bytes live on the server's own disk store (`storage/documents.ts`,
 *  beside the inspection-evidence store), and the storage path never reaches
 *  the browser. A file's type is **proved from its own bytes** on the server,
 *  not taken from its name or the browser's label; PDF, PNG, JPEG and WebP are
 *  accepted, up to 10 MB. Deleting is a soft delete — the row leaves every
 *  list and the bytes stop being served. */
type DocumentRow = RowOf<'documents'>

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(DOCUMENT_CATEGORY_OPTIONS.map((o) => [o.value, o.label]))
const LINK_LABEL: Record<string, string> = Object.fromEntries(LINK_TYPES.map((o) => [o.value, o.label]))

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Fetches the gated byte route with the session's bearer token and saves the
 *  result — a plain link cannot carry the token. */
async function download(row: DocumentRow): Promise<void> {
  const token = getAccessToken()
  const response = await fetch(`${API_URL.replace(/\/$/, '')}/${row.url}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    credentials: 'include',
  })
  if (!response.ok) throw new Error(`status ${response.status}`)
  const url = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = row.fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

export function DocumentManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const { confirm } = useModal()
  const { can } = useSession()
  const mayUpload = can('admin', 'c')
  const mayDelete = can('admin', 'd')
  const remove = useDelete('documents')
  const { data, isLoading, isError, error, refetch } = usePagedCollection('documents', { pageSize: MAX_PAGE_SIZE })
  const rows = data?.rows ?? []
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((r) => r.title.toLowerCase().includes(needle) || r.fileName.toLowerCase().includes(needle))
  }, [rows, query])

  const onDownload = async (row: DocumentRow) => {
    try {
      await download(row)
    } catch (cause) {
      toast.show({ title: t('Download failed'), description: String(cause instanceof Error ? cause.message : cause), error: true })
    }
  }

  const onDelete = async (row: DocumentRow) => {
    const id = rowId(row)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete document?'),
      description: row.title,
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
      toast.show({ title: t('Document deleted'), description: row.title })
    } catch (cause) {
      toast.show({
        title: t('Delete failed'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const actions = (row: DocumentRow) => (
    <div className="flex items-center gap-2">
      {adminRemainderApi ? (
        <Button size="sm" variant="subtle" onClick={() => void onDownload(row)} aria-label={t('Download document')}>
          <Icon name="Download" size={13} />
          {t('Download')}
        </Button>
      ) : null}
      {mayDelete ? (
        <Button size="sm" variant="subtle" onClick={() => void onDelete(row)} aria-label={t('Delete document')}>
          <Icon name="Trash2" size={13} />
        </Button>
      ) : null}
    </div>
  )

  const linked = (r: DocumentRow) =>
    r.entityType ? (
      <span>
        {t(LINK_LABEL[r.entityType] ?? r.entityType)}{' '}
        <span dir="ltr" translate="no" className="font-mono text-[11px] text-muted">{r.entityId}</span>
      </span>
    ) : (
      <span className="text-muted">{t('Not linked')}</span>
    )

  const columns: Column<DocumentRow>[] = [
    { header: 'Title', cell: (r) => r.title },
    { header: 'Category', cell: (r) => t(CATEGORY_LABEL[r.category] ?? r.category) },
    {
      header: 'File',
      cell: (r) => (
        <span dir="ltr" className="text-[12.5px]">
          {r.fileName} · {formatSize(r.sizeBytes)}
        </span>
      ),
    },
    { header: 'Linked to', cell: linked },
    { header: 'Uploaded', cell: (r) => <span dir="ltr" className="text-muted">{r.uploadedAt.slice(0, 10)}</span> },
    { header: 'Actions', cell: actions },
  ]

  const notice = !adminRemainderApi ? (
    <Card className="flex items-start gap-3 p-4">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <p className="m-0 text-[13px] text-body">
        {t('Uploading and downloading need the API — set VITE_API_URL. This build lists only what the demo repository holds.')}
      </p>
    </Card>
  ) : null

  const uploadButton = mayUpload ? (
    <Button size="md" onClick={() => setUploading(true)}>
      <Icon name="Upload" size={16} />
      {t('Upload document')}
    </Button>
  ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Search documents')}
      aria-label={t('Search documents')}
      inputSize="sm"
    />
  )

  const total = data ? (
    <p className="m-0 text-[12.5px] text-muted">
      {t('Documents on record:')} <span className="font-mono" dir="ltr">{data.page.total}</span>
    </p>
  ) : null

  const table = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Documents"
      columns={columns}
      rows={filtered}
      rowKey={(r, i) => rowId(r) ?? `${r.fileName}-${i}`}
      loading={isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.title} trailing={<span dir="ltr" className="text-[11px] text-muted">{formatSize(r.sizeBytes)}</span>} />
          <MobileCardRow label={t('Category')} value={t(CATEGORY_LABEL[r.category] ?? r.category)} />
          <MobileCardRow label={t('Linked to')}>{linked(r)}</MobileCardRow>
          {actions(r)}
        </>
      )}
      empty={
        <EmptyState
          icon="FileText"
          title={(rows.length === 0 ? t('No documents yet') : t('No documents match the search'))}
          description={rows.length === 0 ? t('Uploaded files appear here.') : undefined}
        />
      }
    />
  )

  const modal = <DocumentUploadModal open={uploading} onClose={() => setUploading(false)} />

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="FileText" title={t('Documents')} subtitle={t('Document management')} />
        {uploadButton}
        {modal}
        {notice}
        {total}
        {search}
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="FileText" title={t('Documents')} subtitle={t('Document management')} />
        {uploadButton}
      </div>
      {modal}
      {notice}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">{search}</div>
        {total}
      </div>
      {table}
    </div>
  )
}
