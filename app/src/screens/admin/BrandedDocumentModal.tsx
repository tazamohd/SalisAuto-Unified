import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import {
  brandingApi,
  RepositoryError,
  type BrandedDocumentArchiveRow,
  type BrandedDocumentPreview,
  type BrandedKind,
  type BrandedLocale,
} from '@/data/repository'
import { usePagedCollection, MAX_PAGE_SIZE } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'

/** Preview, print, download, archive and send a branded document (V5-02 · P0-12).
 *
 *  The server draws the document — brand applied, the legally fixed blocks
 *  untouched — and returns finished HTML. This modal shows that HTML in a frame
 *  that can run no script, prints that frame, and saves that same HTML; it
 *  builds no markup of its own, so what is printed, downloaded, archived and
 *  e-mailed is what was previewed.
 *
 *  A tenant's brand colours exist only inside that returned document. The frame
 *  is the boundary: nothing here lets one reach the app's own stylesheet, which
 *  stays on the SALIS blue and orange tokens.
 *
 *  Archive keeps the bytes that were drawn and the database refuses to change
 *  them. An invoice is archived only once it has been issued; the server says
 *  so if it has not. Send goes through the organization's mailer and reports
 *  plainly when none is configured.
 */
export interface BrandedDocumentModalProps {
  open: boolean
  onClose: () => void
  /** Presets, when opened from a template row. */
  initial?: { kind?: BrandedKind; locale?: BrandedLocale; templateId?: string }
}

const KIND_OPTIONS: ReadonlyArray<{ value: BrandedKind; label: string }> = [
  { value: 'invoice', label: 'Invoice' },
  { value: 'estimate', label: 'Estimate' },
  { value: 'job-card', label: 'Job Card' },
]

const messageOf = (cause: unknown): string => (cause instanceof RepositoryError ? cause.message : String(cause))

function saveHtml(html: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function BrandedDocumentModal({ open, onClose, initial }: BrandedDocumentModalProps) {
  const { t } = usePreferences()
  const toast = useToast()
  const { can } = useSession()
  const frame = useRef<HTMLIFrameElement>(null)

  const [kind, setKind] = useState<BrandedKind>(initial?.kind ?? 'invoice')
  const [locale, setLocale] = useState<BrandedLocale>(initial?.locale ?? 'ar')
  const [templateId, setTemplateId] = useState(initial?.templateId ?? '')
  const [record, setRecord] = useState('')
  const [preview, setPreview] = useState<BrandedDocumentPreview | null>(null)
  const [archive, setArchive] = useState<BrandedDocumentArchiveRow[]>([])
  const [sendTo, setSendTo] = useState('')
  const [busy, setBusy] = useState<null | 'preview' | 'archive' | 'send'>(null)
  const [error, setError] = useState<string | null>(null)

  /* Reopening from another template row starts from that row's presets. */
  useEffect(() => {
    if (!open) return
    setKind(initial?.kind ?? 'invoice')
    setLocale(initial?.locale ?? 'ar')
    setTemplateId(initial?.templateId ?? '')
    setRecord('')
    setPreview(null)
    setArchive([])
    setSendTo('')
    setError(null)
  }, [open, initial?.kind, initial?.locale, initial?.templateId])

  const templates = usePagedCollection('documentTemplates', { pageSize: MAX_PAGE_SIZE })
  const choices = useMemo(
    () => (templates.data?.rows ?? []).filter((r) => r.kind === kind && r.locale === locale && r.status !== 'archived'),
    [templates.data, kind, locale],
  )
  const chosenTemplate = choices.some((r) => rowId(r) === templateId) ? templateId : ''

  const moduleOfKind = kind === 'invoice' ? 'invoices' : kind === 'estimate' ? 'estimates' : 'jobcards'
  const mayArchive = can(moduleOfKind, 'c')

  const request = () => ({
    kind,
    locale,
    record: record.trim(),
    ...(chosenTemplate ? { templateId: chosenTemplate } : {}),
  })

  const loadArchive = async (code: string) => {
    if (!brandingApi) return
    try {
      setArchive((await brandingApi.archived({ kind, record: code })).rows)
    } catch {
      setArchive([])
    }
  }

  const runPreview = async () => {
    if (!brandingApi || record.trim() === '') return
    setBusy('preview')
    setError(null)
    try {
      const drawn = await brandingApi.preview(request())
      setPreview(drawn)
      await loadArchive(drawn.recordCode ?? record.trim())
    } catch (cause) {
      setPreview(null)
      setError(messageOf(cause))
    } finally {
      setBusy(null)
    }
  }

  const runArchive = async () => {
    if (!brandingApi) return
    setBusy('archive')
    setError(null)
    try {
      const row = await brandingApi.archive(request())
      toast.show({ title: t('Document archived'), description: row.title })
      await loadArchive(row.recordCode)
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setBusy(null)
    }
  }

  const runSend = async (row: BrandedDocumentArchiveRow) => {
    if (!brandingApi) return
    setBusy('send')
    setError(null)
    try {
      const result = await brandingApi.send(row.id, { ...(sendTo.trim() ? { to: sendTo.trim() } : {}), locale })
      toast.show({
        title: result.mock ? t('Recorded by the test mailer — not delivered') : t('Document sent'),
        description: row.title,
      })
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setBusy(null)
    }
  }

  const download = async (row: BrandedDocumentArchiveRow) => {
    if (!brandingApi) return
    try {
      saveHtml(await brandingApi.archivedHtml(row.id), `${row.recordCode}.html`)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  const print = () => {
    const win = frame.current?.contentWindow
    if (!win) return
    win.focus()
    win.print()
  }

  const body = !brandingApi ? (
    <p className="m-0 text-[13px] text-muted">{t('Branded documents need the API — set VITE_API_URL.')}</p>
  ) : (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[12.5px] text-muted">
          <span>{t('Document kind')}</span>
          <Select
            size="md"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as BrandedKind)
              setTemplateId('')
              setPreview(null)
            }}
          >
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] text-muted">
          <span>{t('Language')}</span>
          <Select
            size="md"
            value={locale}
            onChange={(e) => {
              setLocale(e.target.value as BrandedLocale)
              setTemplateId('')
              setPreview(null)
            }}
          >
            <option value="ar">{t('Arabic')}</option>
            <option value="en">{t('English')}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] text-muted">
          <span>{t('Record number')}</span>
          <Input
            inputSize="md"
            value={record}
            dir="ltr"
            placeholder={t('The number printed on the document')}
            onChange={(e) => setRecord(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runPreview()
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-[12.5px] text-muted">
          <span>{t('Template wording')}</span>
          <Select size="md" value={chosenTemplate} onChange={(e) => setTemplateId(e.target.value)}>
            <option value="">{t('No template wording')}</option>
            {choices.map((r) => (
              <option key={rowId(r) ?? r.name} value={rowId(r) ?? ''}>
                {r.name}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" onClick={() => void runPreview()} disabled={busy !== null || record.trim() === ''}>
          <Icon name="Eye" size={14} />
          {busy === 'preview' ? t('Drawing the document...') : t('Preview')}
        </Button>
        <Button size="md" variant="subtle" onClick={print} disabled={!preview}>
          <Icon name="Printer" size={14} />
          {t('Print')}
        </Button>
        <Button
          size="md"
          variant="subtle"
          onClick={() => preview && saveHtml(preview.html, `${preview.recordCode ?? 'document'}.html`)}
          disabled={!preview}
        >
          <Icon name="Download" size={14} />
          {t('Download')}
        </Button>
        {mayArchive ? (
          <Button size="md" variant="subtle" onClick={() => void runArchive()} disabled={!preview || busy !== null}>
            <Icon name="Archive" size={14} />
            {busy === 'archive' ? t('Archiving...') : t('Archive')}
          </Button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="m-0 text-[12.5px] text-salis-orange-ink">
          {error}
        </p>
      ) : null}

      {preview ? (
        <section aria-label={t('Document preview')} className="flex flex-col gap-2">
          <p className="m-0 flex items-center gap-1.5 text-[11.5px] text-muted">
            <Icon name="Lock" size={12} className="text-salis-blue" />
            {t('Locked by law, in this order:')} <span dir="ltr">{preview.lockedBlocks.join(' · ')}</span>
          </p>
          {preview.emptyBlocks.length > 0 ? (
            <p className="m-0 text-[11.5px] text-muted">
              {t('Blocks in the layout with nothing to show yet:')} <span dir="ltr">{preview.emptyBlocks.join(', ')}</span>
            </p>
          ) : null}
          {/* No script runs in this frame; `allow-same-origin` is only so Print can reach it. */}
          <iframe
            ref={frame}
            title={t('Document preview')}
            sandbox="allow-same-origin allow-modals"
            srcDoc={preview.html}
            className="h-[60vh] w-full rounded-lg border border-border bg-card"
          />
        </section>
      ) : null}

      {preview && archive.length > 0 ? (
        <Card className="flex flex-col gap-2 p-3">
          <p className="m-0 text-[13px] font-semibold text-heading">{t('Archived copies of this document')}</p>
          <label className="flex flex-col gap-1 text-[12.5px] text-muted">
            <span>{t('Send to (leave empty to use the customer’s email on file)')}</span>
            <Input inputSize="sm" type="email" dir="ltr" value={sendTo} onChange={(e) => setSendTo(e.target.value)} />
          </label>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {archive.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="text-body">
                  {row.title} <span dir="ltr" className="font-mono text-muted">{row.createdAt.slice(0, 16).replace('T', ' ')}</span>
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="subtle" onClick={() => void download(row)}>
                    <Icon name="FileDown" size={13} />
                    {t('Download archived copy')}
                  </Button>
                  {mayArchive ? (
                    <Button size="sm" variant="subtle" onClick={() => void runSend(row)} disabled={busy !== null}>
                      <Icon name="Send" size={13} />
                      {busy === 'send' ? t('Sending...') : t('Send')}
                    </Button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="data"
      icon="FileText"
      title={t('Branded document')}
      description={t('Your brand on the document; the legal fields stay exactly as the law requires.')}
      footer={
        <Button variant="subtle" size="lg" onClick={onClose}>
          {t('Close')}
        </Button>
      }
    >
      {body}
    </Modal>
  )
}
