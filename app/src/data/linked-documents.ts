/** The documents filed against one record, read from the real `documents`
 *  collection (BLK-013) rather than invented.
 *
 *  A customer or vehicle detail page shows the papers that were uploaded
 *  through `POST /documents/upload` with `entityType`/`entityId` pointing at
 *  that record, and nothing else: an empty list is the honest answer when
 *  nothing has been filed. Bytes are fetched only through the gated
 *  `documents/:id/file` route, the same way the Documents screen downloads.
 *
 *  The collection is gated on the `admin` module, so callers pass `enabled`
 *  from `can('admin', 'v')`; a user without that grant simply sees no rail
 *  instead of a refused request. */
import type { AttachmentFile } from '@/components/ui/Attachments'
import { API_URL, getAccessToken } from '@/data/repository'
import { MAX_PAGE_SIZE, usePagedCollection, type RowOf } from '@/data/useCollection'

export type DocumentRow = RowOf<'documents'>
export type LinkedEntityType = 'customer' | 'vehicle' | 'job' | 'invoice' | 'supplier' | 'employee'

/** `1536000` → `1.5 MB`; small files stay in KB so a 40 KB PDF is not `0.0 MB`. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** The type label the Attachments rail keys its icon on, from the MIME type
 *  the server proved from the file's own signature. */
export function attachmentTypeOf(mimeType: string): string {
  if (mimeType === 'application/pdf') return 'PDF'
  if (mimeType.startsWith('image/')) return 'Image'
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType === 'text/csv') return 'Spreadsheet'
  return 'Document'
}

/** The row's record id: `_id` from the live API, `id` on a fixture. */
export function documentId(row: DocumentRow): string {
  const candidate = row as { _id?: string; id?: string }
  return candidate._id ?? candidate.id ?? ''
}

export function attachmentOf(row: DocumentRow): AttachmentFile {
  return {
    id: documentId(row),
    name: row.title || row.fileName,
    size: formatBytes(row.sizeBytes),
    type: attachmentTypeOf(row.mimeType),
  }
}

export async function downloadDocument(row: DocumentRow): Promise<void> {
  const token = getAccessToken()
  const response = await fetch(`${(API_URL ?? '').replace(/\/$/, '')}/${row.url}`, {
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

/** The documents linked to `entityId`, newest first, as the rows the server
 *  returned plus their Attachments-rail shape. Disabled until the record's id
 *  is known and the caller may read the admin module. */
export function useLinkedDocuments(entityType: LinkedEntityType, entityId: string | undefined, enabled: boolean) {
  const query = usePagedCollection(
    'documents',
    { filter: { entityType, entityId: entityId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: enabled && Boolean(entityId) },
  )
  const rows: readonly DocumentRow[] = query.data?.rows ?? []
  return {
    rows,
    files: rows.map(attachmentOf),
    rowById: (id: string) => rows.find((row) => documentId(row) === id),
    isLoading: query.isLoading,
    isError: query.isError,
  }
}
