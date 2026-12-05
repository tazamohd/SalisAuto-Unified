import { useId, useState } from 'react'
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES, documentUploadQuery, sniffDocumentType } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { adminRemainderApi, type CollectionKey } from '@/data/repository'
import { RepositoryError, useCollection, queryKeys, MAX_PAGE_SIZE } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useQueryClient } from '@tanstack/react-query'
import { rowId } from '../registry/writes'
import { zodIssueMessage } from '@/lib/errorMessage'

export const DOCUMENT_CATEGORY_OPTIONS = [
  { value: 'contract', label: 'Contract' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'registration', label: 'Registration' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'warranty', label: 'Warranty' },
  { value: 'hr', label: 'HR' },
  { value: 'compliance', label: 'Compliance' },
  { value: 'other', label: 'Other' },
] as const

/** The records a document can be filed against, and the collection each is
 *  picked from. The server re-resolves the id under the caller's RLS. */
export const LINK_TYPES: readonly { value: string; label: string; key: CollectionKey }[] = [
  { value: 'customer', label: 'Customer', key: 'customers' },
  { value: 'vehicle', label: 'Vehicle', key: 'vehicles' },
  { value: 'job', label: 'Job', key: 'jobs' },
  { value: 'invoice', label: 'Invoice', key: 'invoices' },
  { value: 'supplier', label: 'Supplier', key: 'suppliers' },
  { value: 'employee', label: 'Employee', key: 'employees' },
]

function recordLabel(row: unknown): string {
  const r = row as Record<string, unknown>
  const parts = [r.name, r.plate, r.code, r.id].filter((v) => typeof v === 'string' && v) as string[]
  return parts[0] ?? rowId(row) ?? ''
}

/** Options for one linked-record type, read from its own collection. Keyed by
 *  type at the call site so switching type mounts a fresh query. */
function LinkedRecordSelect({
  collection,
  value,
  onChange,
  labelId,
}: {
  collection: CollectionKey
  value: string
  onChange: (id: string) => void
  labelId: string
}) {
  const { t } = usePreferences()
  const { data: rows = [], isLoading, isError } = useCollection(collection, { pageSize: MAX_PAGE_SIZE })
  if (isError) return <p className="m-0 text-[12.5px] text-salis-orange">{t('These records could not be loaded for linking.')}</p>
  return (
    <Select aria-labelledby={labelId} value={value} onChange={(e) => onChange(e.target.value)} disabled={isLoading} className="w-full">
      <option value="">{(isLoading ? t('Loading...') : t('Choose a record'))}</option>
      {rows.map((row, index) => {
        const id = rowId(row)
        return id ? (
          <option key={`${id}-${index}`} value={id}>
            {recordLabel(row)}
          </option>
        ) : null
      })}
    </Select>
  )
}

const MB = 1024 * 1024

/** Upload one document. The file's type is checked here from its own first
 *  bytes, the same signature test the server applies — the server's check is
 *  the one that counts; this one only saves a round trip. */
export function DocumentUploadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const ids = { title: useId(), category: useId(), file: useId(), linkType: useId(), link: useId() }
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('other')
  const [linkType, setLinkType] = useState('')
  const [linkId, setLinkId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const reset = () => {
    setTitle('')
    setCategory('other')
    setLinkType('')
    setLinkId('')
    setFile(null)
    setProblem(null)
  }

  const close = () => {
    if (pending) return
    reset()
    onClose()
  }

  const submit = async () => {
    setProblem(null)
    const meta = documentUploadQuery.safeParse({
      title,
      category,
      ...(linkType && linkId ? { entityType: linkType, entityId: linkId } : {}),
    })
    if (!meta.success) {
      setProblem(zodIssueMessage(meta.error.issues[0], language) ?? t('Check the document details.'))
      return
    }
    if (linkType && !linkId) {
      setProblem(t('Choose the record to link, or clear the link type.'))
      return
    }
    if (!file) {
      setProblem(t('Choose a file to upload.'))
      return
    }
    if (file.size > DOCUMENT_MAX_BYTES) {
      setProblem(t('A document may not exceed 10 MB.'))
      return
    }
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
    if (!sniffDocumentType(head)) {
      setProblem(t('Only PDF, PNG, JPEG and WebP files are accepted, and this file is none of them.'))
      return
    }
    if (!adminRemainderApi) return
    setPending(true)
    try {
      await adminRemainderApi.uploadDocument(file, {
        title: meta.data.title,
        category: meta.data.category,
        ...(meta.data.entityType && meta.data.entityId ? { entityType: meta.data.entityType, entityId: meta.data.entityId } : {}),
      })
      await client.invalidateQueries({ queryKey: queryKeys.all('documents') })
      toast.show({ title: t('Document uploaded'), description: meta.data.title })
      reset()
      onClose()
    } catch (cause) {
      setProblem(cause instanceof RepositoryError ? cause.message : String(cause))
    } finally {
      setPending(false)
    }
  }

  const linkCollection = LINK_TYPES.find((type) => type.value === linkType)?.key

  return (
    <Modal
      open={open}
      onClose={close}
      variant="crud"
      icon="Upload"
      title={t('Upload document')}
      dismissible={!pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={close} disabled={pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={pending || !adminRemainderApi}>
            {pending ? t('Uploading...') : t('Upload')}
          </Button>
        </>
      }
    >
      {!adminRemainderApi ? (
        <p className="m-0 rounded border border-border bg-inset px-3 py-2 text-[13px] text-body">
          {t('Uploading needs the API — set VITE_API_URL.')}
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        <label htmlFor={ids.title} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Title')}
          <Input id={ids.title} value={title} onChange={(e) => setTitle(e.target.value)} inputSize="sm" />
        </label>
        <label htmlFor={ids.category} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Category')}
          <Select id={ids.category} value={category} onChange={(e) => setCategory(e.target.value)} className="w-full">
            {DOCUMENT_CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </Select>
        </label>
        <label htmlFor={ids.linkType} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Linked record (optional)')}
          <Select
            id={ids.linkType}
            value={linkType}
            onChange={(e) => {
              setLinkType(e.target.value)
              setLinkId('')
            }}
            className="w-full"
          >
            <option value="">{t('Not linked')}</option>
            {LINK_TYPES.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </Select>
        </label>
        {linkCollection ? (
          <div className="flex flex-col gap-1">
            <span id={ids.link} className="text-[12px] font-medium text-muted">{t('Record')}</span>
            <LinkedRecordSelect key={linkType} collection={linkCollection} value={linkId} onChange={setLinkId} labelId={ids.link} />
          </div>
        ) : null}
        <label htmlFor={ids.file} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('File')}
          <input
            id={ids.file}
            type="file"
            accept={DOCUMENT_MIME_TYPES.join(',')}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-[13px] text-body"
          />
        </label>
        <p className="m-0 flex items-start gap-1.5 text-[11.5px] text-muted">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {t('PDF, PNG, JPEG or WebP, up to 10 MB. The type is checked from the file itself, not its name.')}
        </p>
        {file ? (
          <p className="m-0 text-[12px] text-body">
            <span dir="ltr">{file.name}</span> · <span dir="ltr">{(file.size / MB).toFixed(2)} MB</span>
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
            {problem}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
