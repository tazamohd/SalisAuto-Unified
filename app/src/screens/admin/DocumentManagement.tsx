import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { documentsApi, type DocumentRow } from '@/data/repository'
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES } from '@/data/admin-types'
import { IsoDate, Pill } from '../compliance/shared'
import { AdminPage, Instant, LiveOnlyNotice, errorMessage, formatBytes, saveBlob } from './admin-shared'

const KEY = ['documents'] as const
const CATEGORIES: DocumentRow['category'][] = ['contract', 'licence', 'insurance', 'policy', 'certificate', 'other']

/** Document Management (BLK-013 wave 2, pack AH).
 *
 *  Was an honest GAP (invented rows until BLK-004). Documents are now stored:
 *  the metadata in `documents` (RLS-scoped per organization, and to a
 *  branch-scoped role's own branch), the bytes through the same media store
 *  inspection evidence uses. `POST /documents/upload` accepts PDF, JPEG, PNG
 *  and WebP up to 20 MB and checks each file's own leading bytes against its
 *  declared type; the SHA-256 is recorded and every download is served as an
 *  attachment. There is no virus scanner in this system, and the screen says
 *  so rather than implying a scan.
 *
 *  "Expired" is derived by the server from the recorded expiry date, never
 *  stored. Uploading needs `admin:c` (owner); a manager can read and download. */
export function DocumentManagement() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const { can } = useSession()
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const query = useQuery({
    queryKey: [...KEY, category, q],
    queryFn: () => documentsApi!.list({ category: category || undefined, q: q.trim() || undefined }),
    enabled: documentsApi !== null,
  })

  let body
  if (documentsApi === null) {
    body = <LiveOnlyNotice icon="FileText" title={t('Documents need the live API')} source="GET /documents" />
  } else {
    body = (
      <>
        {can('admin', 'c') ? <UploadCard /> : null}
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} inputSize="sm" placeholder={t('Search documents')} aria-label={t('Search documents')} className="max-w-[280px]" />
            <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('Category')}>
              <option value="">{t('All categories')}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{categoryLabel(t, c)}</option>
              ))}
            </Select>
            {query.data ? <span className="text-[12px] text-muted">{query.data.page.total} {t('documents')}</span> : null}
          </div>
          {query.isLoading ? (
            <Loading label={t('Reading documents…')} />
          ) : query.error || !query.data ? (
            <ErrorState title={t('Could not read documents')} description={errorMessage(query.error)} onRetry={() => void query.refetch()} />
          ) : query.data.rows.length === 0 ? (
            <EmptyState icon="FileText" title={t('No documents stored')} description={t('Upload licences, contracts, insurance policies and certificates so they are kept in one place.')} />
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {query.data.rows.map((row) => (
                <DocumentItem key={row._id} row={row} />
              ))}
            </ul>
          )}
        </Card>
        <p className="m-0 flex items-start gap-2 text-[12px] text-muted">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {t('Files are checked for type and size and their contents must match their type. They are not virus-scanned: no scanner is part of this system.')}
        </p>
      </>
    )
  }

  return (
    <AdminPage isMobile={isMobile} icon="FileText" title={t('Documents')} subtitle={t('Document management')}>
      {body}
    </AdminPage>
  )
}

function categoryLabel(t: (s: string) => string, category: DocumentRow['category']): string {
  switch (category) {
    case 'contract': return t('Contract')
    case 'licence': return t('Licence')
    case 'insurance': return t('Insurance')
    case 'policy': return t('Policy')
    case 'certificate': return t('Certificate')
    default: return t('Other')
  }
}

function UploadCard() {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<DocumentRow['category']>('other')
  const [expiresOn, setExpiresOn] = useState('')
  const [busy, setBusy] = useState(false)
  const [inputKey, setInputKey] = useState(0)

  const typeOk = !file || (DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)
  const sizeOk = !file || file.size <= DOCUMENT_MAX_BYTES
  const dateOk = expiresOn === '' || /^\d{4}-\d{2}-\d{2}$/.test(expiresOn)
  const ready = file !== null && typeOk && sizeOk && dateOk && title.trim() !== ''

  const upload = async () => {
    if (!documentsApi || !file || !ready) return
    setBusy(true)
    try {
      await documentsApi.upload(file, { title: title.trim(), category, expiresOn: expiresOn || undefined })
      await client.invalidateQueries({ queryKey: KEY })
      toast.show({ title: t('Document uploaded'), description: title.trim() })
      setFile(null)
      setTitle('')
      setExpiresOn('')
      setInputKey((k) => k + 1)
    } catch (cause) {
      toast.show({ title: t('Could not upload the document'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
        <Icon name="Upload" size={16} className="text-salis-blue" /> {t('Upload a document')}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          key={inputKey}
          type="file"
          accept={DOCUMENT_MIME_TYPES.join(',')}
          aria-label={t('Document file')}
          onChange={(e) => {
            const picked = e.target.files?.[0] ?? null
            setFile(picked)
            if (picked && !title) setTitle(picked.name.replace(/\.[^.]+$/, ''))
          }}
          className="text-[13px] text-body"
        />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} inputSize="sm" maxLength={200} placeholder={t('Title')} aria-label={t('Title')} />
        <Select value={category} onChange={(e) => setCategory(e.target.value as DocumentRow['category'])} aria-label={t('Category')}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{categoryLabel(t, c)}</option>
          ))}
        </Select>
        <Input value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} inputSize="sm" type="date" dir="ltr" aria-label={t('Expires on (optional)')} invalid={!dateOk} />
      </div>
      {!typeOk ? <p role="alert" className="m-0 text-[12px] text-salis-orange">{t('Only PDF, JPEG, PNG or WebP files can be stored.')}</p> : null}
      {!sizeOk ? <p role="alert" className="m-0 text-[12px] text-salis-orange">{t('A document may not exceed 20 MB.')}</p> : null}
      <div>
        <Button onClick={() => void upload()} disabled={!ready || busy}>
          {busy ? <Loading inline label={t('Uploading…')} /> : t('Upload')}
        </Button>
      </div>
    </Card>
  )
}

function DocumentItem({ row }: { row: DocumentRow }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)

  const download = async () => {
    if (!documentsApi) return
    setBusy(true)
    try {
      const blob = await documentsApi.download(row)
      saveBlob(blob, row.originalName ?? `${row.code}`)
    } catch (cause) {
      toast.show({ title: t('Could not download the document'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!documentsApi) return
    setBusy(true)
    try {
      await documentsApi.remove(row._id)
      await client.invalidateQueries({ queryKey: KEY })
      toast.show({ title: t('Document deleted'), description: row.title })
    } catch (cause) {
      toast.show({ title: t('Could not delete the document'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5" data-document={row.code}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex rounded-lg bg-tint-blue p-2 text-salis-blue" aria-hidden>
          <Icon name="FileText" size={16} />
        </span>
        <div className="min-w-0">
          <p className="m-0 truncate text-[13.5px] font-semibold text-heading">{row.title}</p>
          <p className="m-0 flex flex-wrap items-center gap-x-2 text-[11.5px] text-muted">
            <span dir="ltr" className="font-mono">{row.code}</span>
            <span>{formatBytes(row.sizeBytes)}</span>
            <span>{t('Uploaded')} <Instant value={row.uploadedAt} /></span>
            {row.expiresOn ? (
              <span>
                {t('Expires')} <IsoDate value={row.expiresOn} />
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone="navy">{categoryLabel(t, row.category)}</Pill>
        {row.expired ? <Pill tone="orange">{t('Expired')}</Pill> : null}
        <Button size="sm" variant="outline" onClick={() => void download()} disabled={busy} aria-label={`${t('Download')} ${row.title}`}>
          <Icon name="Download" size={14} /> {t('Download')}
        </Button>
        {can('admin', 'd') ? (
          <Button size="sm" variant="ghost" onClick={() => void remove()} disabled={busy} aria-label={`${t('Delete')} ${row.title}`}>
            <Icon name="Trash2" size={14} />
          </Button>
        ) : null}
      </div>
    </li>
  )
}
