import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  brandProfileUpsert,
  contrastOnWhite,
  MIN_CONTRAST,
  BRAND_IMAGE_MAX_BYTES,
  BRAND_IMAGE_MIME,
} from '@contract'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  adminRemainderApi,
  brandingApi,
  RepositoryError,
  type BrandBranchView,
  type BrandedKind,
  type BrandedLocale,
  type BrandProfileState,
  type DocumentLayout,
  type OptionalBlock,
} from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiRequiredNotice } from '../marketing/crm-loyalty-ui'
import { BrandedDocumentModal } from './BrandedDocumentModal'
import { zodIssueMessage } from '@/lib/errorMessage'

const KEY = ['brand-profile'] as const
const KINDS: readonly BrandedKind[] = ['invoice', 'estimate', 'job-card']
const KIND_LABEL: Record<BrandedKind, string> = { invoice: 'Invoice', estimate: 'Estimate', 'job-card': 'Job Card' }

const OPTIONAL_LABEL: Record<OptionalBlock, string> = {
  logo: 'Logo and names',
  letterhead: 'Letterhead image',
  'branch-details': 'Branch details',
  body: 'Template wording',
  signature: 'Signature',
  stamp: 'Stamp',
  'footer-note': 'Footer note',
}

const LOCKED_LABEL: Record<string, string> = {
  'document-title': 'Document title',
  'seller-identity': 'Seller name and VAT number',
  'document-number': 'Document number',
  'issue-date': 'Issue date and time',
  buyer: 'Customer',
  lines: 'Line items',
  totals: 'Totals and VAT',
  'zatca-qr': 'ZATCA QR payload',
  vehicle: 'Vehicle',
}

/** Everything the form edits, as strings, so an empty field is `''` and the
 *  save turns it into `null`. */
interface Draft {
  nameAr: string
  nameEn: string
  taglineAr: string
  taglineEn: string
  primaryColour: string
  accentColour: string
  textColour: string
  fontFamily: string
  baseFontPt: number
  paper: string
  headerAlign: string
  logoDocumentId: string | null
  stampDocumentId: string | null
  signatureDocumentId: string | null
  letterheadDocumentId: string | null
  signatoryNameAr: string
  signatoryNameEn: string
  signatoryTitleAr: string
  signatoryTitleEn: string
  footerNoteAr: string
  footerNoteEn: string
  layouts: Record<BrandedKind, DocumentLayout>
}

function draftFrom(state: BrandProfileState): Draft {
  const p = state.profile
  const layout = (kind: BrandedKind): DocumentLayout => p?.layouts[kind] ?? state.defaults.layout
  return {
    nameAr: p?.nameAr ?? '',
    nameEn: p?.nameEn ?? '',
    taglineAr: p?.taglineAr ?? '',
    taglineEn: p?.taglineEn ?? '',
    primaryColour: p?.primaryColour ?? state.defaults.colours.primary,
    accentColour: p?.accentColour ?? state.defaults.colours.accent,
    textColour: p?.textColour ?? state.defaults.colours.text,
    fontFamily: p?.fontFamily ?? 'sans',
    baseFontPt: p?.baseFontPt ?? 10,
    paper: p?.paper ?? 'a4',
    headerAlign: p?.headerAlign ?? 'start',
    logoDocumentId: p?.logoDocumentId ?? null,
    stampDocumentId: p?.stampDocumentId ?? null,
    signatureDocumentId: p?.signatureDocumentId ?? null,
    letterheadDocumentId: p?.letterheadDocumentId ?? null,
    signatoryNameAr: p?.signatoryNameAr ?? '',
    signatoryNameEn: p?.signatoryNameEn ?? '',
    signatoryTitleAr: p?.signatoryTitleAr ?? '',
    signatoryTitleEn: p?.signatoryTitleEn ?? '',
    footerNoteAr: p?.footerNoteAr ?? '',
    footerNoteEn: p?.footerNoteEn ?? '',
    layouts: {
      invoice: layout('invoice'),
      estimate: layout('estimate'),
      'job-card': layout('job-card'),
    },
  }
}

const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim())

function upsertFrom(draft: Draft, version: number | undefined) {
  return {
    nameAr: draft.nameAr.trim(),
    nameEn: draft.nameEn.trim(),
    taglineAr: orNull(draft.taglineAr),
    taglineEn: orNull(draft.taglineEn),
    primaryColour: draft.primaryColour,
    accentColour: draft.accentColour,
    textColour: draft.textColour,
    fontFamily: draft.fontFamily,
    baseFontPt: draft.baseFontPt,
    paper: draft.paper,
    headerAlign: draft.headerAlign,
    logoDocumentId: draft.logoDocumentId,
    stampDocumentId: draft.stampDocumentId,
    signatureDocumentId: draft.signatureDocumentId,
    letterheadDocumentId: draft.letterheadDocumentId,
    signatoryNameAr: orNull(draft.signatoryNameAr),
    signatoryNameEn: orNull(draft.signatoryNameEn),
    signatoryTitleAr: orNull(draft.signatoryTitleAr),
    signatoryTitleEn: orNull(draft.signatoryTitleEn),
    footerNoteAr: orNull(draft.footerNoteAr),
    footerNoteEn: orNull(draft.footerNoteEn),
    layouts: draft.layouts,
    ...(version !== undefined ? { expectedVersion: version } : {}),
  }
}

const messageOf = (cause: unknown): string => (cause instanceof RepositoryError ? cause.message : String(cause))

function Labeled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12.5px] text-muted">
      <span>{label}</span>
      {children}
      {hint ? <span className="text-[11.5px]">{hint}</span> : null}
    </label>
  )
}

function ColourField({
  label,
  value,
  floor,
  disabled,
  onChange,
}: {
  label: string
  value: string
  floor: number
  disabled: boolean
  onChange: (value: string) => void
}) {
  const { t } = usePreferences()
  const ratio = contrastOnWhite(value)
  const ok = ratio >= floor
  return (
    <Labeled label={label}>
      <span className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={value.toLowerCase()}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-14 cursor-pointer rounded border border-border bg-card"
        />
        <span dir="ltr" className="font-mono text-[12px] text-body">
          {value}
        </span>
        <span className={ok ? 'text-[11.5px] text-salis-blue' : 'text-[11.5px] text-salis-orange-ink'}>
          <Icon name={ok ? 'Check' : 'AlertTriangle'} size={12} className="me-1 inline" />
          {ok ? t('Readable on white') : t('Too light to read on white paper')}{' '}
          <span dir="ltr">{ratio.toFixed(1)}:1</span>
        </span>
      </span>
    </Labeled>
  )
}

function ImageSlot({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: string | null
  disabled: boolean
  onChange: (id: string | null) => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file || !adminRemainderApi) return
    if (!BRAND_IMAGE_MIME.includes(file.type)) {
      toast.show({ title: t('Use a PNG, JPEG or WebP image.'), error: true })
      return
    }
    if (file.size > BRAND_IMAGE_MAX_BYTES) {
      toast.show({ title: t('The image may not exceed 1 MB.'), error: true })
      return
    }
    setBusy(true)
    try {
      const row = await adminRemainderApi.uploadDocument(file, { title: label, category: 'other' })
      const id = (row as { _id?: string })._id
      if (id) onChange(id)
    } catch (cause) {
      toast.show({ title: t('Upload failed'), description: messageOf(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Labeled label={label}>
      <span className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          aria-label={label}
          accept={BRAND_IMAGE_MIME.join(',')}
          disabled={disabled || busy}
          onChange={(e) => {
            void pick(e.target.files?.[0])
            e.target.value = ''
          }}
          className="max-w-[16rem] text-[12px]"
        />
        {busy ? <span>{t('Uploading...')}</span> : null}
        {value ? (
          <>
            <span className="inline-flex items-center gap-1 text-salis-blue">
              <Icon name="Check" size={12} />
              {t('Image attached')}
            </span>
            <Button size="sm" variant="subtle" disabled={disabled} onClick={() => onChange(null)}>
              <Icon name="X" size={12} />
              {t('Remove')}
            </Button>
          </>
        ) : (
          <span>{t('No image')}</span>
        )}
      </span>
    </Labeled>
  )
}

function LayoutEditor({
  kind,
  layout,
  locked,
  disabled,
  onChange,
}: {
  kind: BrandedKind
  layout: DocumentLayout
  locked: string[]
  disabled: boolean
  onChange: (next: DocumentLayout) => void
}) {
  const { t } = usePreferences()
  const used = new Set<OptionalBlock>([...layout.before, ...layout.after])
  const unused = (Object.keys(OPTIONAL_LABEL) as OptionalBlock[]).filter((b) => !used.has(b))

  const move = (zone: 'before' | 'after', index: number, by: -1 | 1) => {
    const list = [...layout[zone]]
    const target = index + by
    if (target < 0 || target >= list.length) return
    const [item] = list.splice(index, 1)
    list.splice(target, 0, item as OptionalBlock)
    onChange({ ...layout, [zone]: list })
  }
  const remove = (zone: 'before' | 'after', index: number) =>
    onChange({ ...layout, [zone]: layout[zone].filter((_, i) => i !== index) })
  const flip = (zone: 'before' | 'after', index: number) => {
    const block = layout[zone][index]
    if (!block) return
    const other = zone === 'before' ? 'after' : 'before'
    onChange({ ...layout, [zone]: layout[zone].filter((_, i) => i !== index), [other]: [...layout[other], block] })
  }
  const add = (block: OptionalBlock, zone: 'before' | 'after') => onChange({ ...layout, [zone]: [...layout[zone], block] })

  const zoneList = (zone: 'before' | 'after') => (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {layout[zone].length === 0 ? <li className="text-[12px] text-muted">{t('Nothing placed here')}</li> : null}
      {layout[zone].map((block, index) => (
        <li key={block} className="flex flex-wrap items-center justify-between gap-1 rounded border border-border bg-inset px-2 py-1 text-[12.5px]">
          <span className="text-heading">{t(OPTIONAL_LABEL[block])}</span>
          <span className="flex gap-1">
            <Button size="sm" variant="ghost" disabled={disabled || index === 0} aria-label={t('Move up')} onClick={() => move(zone, index, -1)}>
              <Icon name="ArrowUp" size={12} />
            </Button>
            <Button size="sm" variant="ghost" disabled={disabled || index === layout[zone].length - 1} aria-label={t('Move down')} onClick={() => move(zone, index, 1)}>
              <Icon name="ArrowDown" size={12} />
            </Button>
            <Button size="sm" variant="ghost" disabled={disabled} onClick={() => flip(zone, index)}>
              {zone === 'before' ? t('Move below') : t('Move above')}
            </Button>
            <Button size="sm" variant="ghost" disabled={disabled} aria-label={t('Remove')} onClick={() => remove(zone, index)}>
              <Icon name="X" size={12} />
            </Button>
          </span>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="flex flex-col gap-3">
      <h3 className="m-0 text-[13.5px] font-semibold text-heading">{t(KIND_LABEL[kind])}</h3>
      <div>
        <p className="m-0 mb-1 text-[12px] font-semibold text-muted">{t('Above the legal section')}</p>
        {zoneList('before')}
      </div>
      <div className="flex items-start gap-2 rounded border border-salis-blue/40 bg-tint-blue px-3 py-2 text-[12.5px] text-heading">
        <Icon name="Lock" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <div>
          <p className="m-0 font-semibold">{t('Locked by law — cannot be moved, hidden or restyled')}</p>
          <p className="m-0 mt-0.5 text-muted">{locked.map((b) => t(LOCKED_LABEL[b] ?? b)).join(' · ')}</p>
        </div>
      </div>
      <div>
        <p className="m-0 mb-1 text-[12px] font-semibold text-muted">{t('Below the legal section')}</p>
        {zoneList('after')}
      </div>
      {unused.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-muted">{t('Add a block:')}</span>
          {unused.map((block) => (
            <span key={block} className="inline-flex gap-1">
              <Button size="sm" variant="subtle" disabled={disabled} onClick={() => add(block, 'before')}>
                <Icon name="Plus" size={12} />
                {t(OPTIONAL_LABEL[block])} ↑
              </Button>
              <Button size="sm" variant="subtle" disabled={disabled} onClick={() => add(block, 'after')}>
                ↓
              </Button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function BranchCard({ branch, disabled }: { branch: BrandBranchView; disabled: boolean }) {
  const { t } = usePreferences()
  const toast = useToast()
  const qc = useQueryClient()
  const [form, setForm] = useState({
    addressAr: branch.addressAr ?? '',
    addressEn: branch.addressEn ?? '',
    phone: branch.phone ?? '',
    email: branch.email ?? '',
    hoursAr: branch.hoursAr ?? '',
    hoursEn: branch.hoursEn ?? '',
  })
  const save = useMutation({
    mutationFn: () =>
      brandingApi!.saveBranch(branch.branchId, {
        addressAr: orNull(form.addressAr),
        addressEn: orNull(form.addressEn),
        phone: orNull(form.phone),
        email: orNull(form.email),
        hoursAr: orNull(form.hoursAr),
        hoursEn: orNull(form.hoursEn),
      }),
    onSuccess: () => {
      toast.show({ title: t('Branch details saved'), description: branch.branchName })
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (cause) => toast.show({ title: t('Could not save'), description: messageOf(cause), error: true }),
  })
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h3 className="m-0 text-[13.5px] font-semibold text-heading">{branch.branchName}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Labeled label={t('Address (Arabic)')}>
          <Input inputSize="sm" dir="rtl" value={form.addressAr} disabled={disabled} onChange={set('addressAr')} />
        </Labeled>
        <Labeled label={t('Address (English)')}>
          <Input inputSize="sm" dir="ltr" value={form.addressEn} disabled={disabled} onChange={set('addressEn')} />
        </Labeled>
        <Labeled label={t('Phone')}>
          <Input inputSize="sm" dir="ltr" value={form.phone} disabled={disabled} onChange={set('phone')} />
        </Labeled>
        <Labeled label={t('Email')}>
          <Input inputSize="sm" type="email" dir="ltr" value={form.email} disabled={disabled} onChange={set('email')} />
        </Labeled>
        <Labeled label={t('Opening hours (Arabic)')}>
          <Input inputSize="sm" dir="rtl" value={form.hoursAr} disabled={disabled} onChange={set('hoursAr')} />
        </Labeled>
        <Labeled label={t('Opening hours (English)')}>
          <Input inputSize="sm" dir="ltr" value={form.hoursEn} disabled={disabled} onChange={set('hoursEn')} />
        </Labeled>
      </div>
      <div>
        <Button size="md" variant="subtle" disabled={disabled || save.isPending} onClick={() => save.mutate()}>
          <Icon name="Save" size={14} />
          {save.isPending ? t('Saving...') : t('Save branch details')}
        </Button>
      </div>
    </Card>
  )
}

/** Brand identity (V5-02 · P0-11).
 *
 *  An organization's logo, names in both languages, colours, type, stamp,
 *  signature, letterhead, branch details and the layout of its documents.
 *
 *  **The legal blocks are shown, not offered.** Each layout editor draws the
 *  locked ZATCA blocks as one fixed panel between the "above" and "below"
 *  zones: they have no controls because the contract gives a layout no way to
 *  name them. The editor can order the optional blocks around them and nothing
 *  else.
 *
 *  **Tenant colours stay in the document.** The colour fields here are the
 *  organization's own colours for its printed documents. The preview is the
 *  server's finished HTML in a script-less frame; no brand colour is ever
 *  written into the app's own styles, which remain the SALIS blue and orange
 *  tokens (docs/salis/DECISIONS.md).
 *
 *  Reading is `admin:v`; saving is `admin:e` and an organization-wide role.
 */
export function BrandIdentity() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const qc = useQueryClient()
  const { can } = useSession()
  const mayEdit = can('admin', 'e')

  const state = useQuery({ queryKey: KEY, queryFn: () => brandingApi!.state(), enabled: brandingApi !== null })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [previewKind, setPreviewKind] = useState<BrandedKind>('invoice')
  const [previewLocale, setPreviewLocale] = useState<BrandedLocale>('ar')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)

  const version = state.data?.profile?.version
  useEffect(() => {
    if (state.data) setDraft(draftFrom(state.data))
    // A saved version replaces the draft; edits in progress are not clobbered by a refetch of the same version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, state.data?.profile === null])

  const refreshPreview = async () => {
    if (!brandingApi) return
    setPreviewError(null)
    try {
      setPreviewHtml((await brandingApi.preview({ kind: previewKind, locale: previewLocale, sample: true })).html)
    } catch (cause) {
      setPreviewHtml(null)
      setPreviewError(messageOf(cause))
    }
  }
  useEffect(() => {
    void refreshPreview()
    // The preview shows the *saved* brand, so it follows the saved version, kind and language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, previewKind, previewLocale])

  const save = useMutation({
    mutationFn: (input: ReturnType<typeof upsertFrom>) => brandingApi!.saveProfile(input as never),
    onSuccess: () => {
      setProblem(null)
      toast.show({ title: t('Brand identity saved') })
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (cause) => setProblem(messageOf(cause)),
  })

  const upsert = useMemo(() => (draft ? upsertFrom(draft, version ?? undefined) : null), [draft, version])
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))
  const text = (key: keyof Draft) => (e: { target: { value: string } }) => set(key, e.target.value as never)

  const onSave = () => {
    if (!upsert) return
    const parsed = brandProfileUpsert.safeParse(upsert)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      setProblem(`${issue?.path.join('.') ?? ''}: ${zodIssueMessage(issue, language) || t('Invalid')}`)
      return
    }
    setProblem(null)
    save.mutate(upsert)
  }

  const header = isMobile ? (
    <MobilePageHeader icon="Palette" title={t('Brand Identity')} subtitle={t('Your brand on every document')} />
  ) : (
    <PageHeader icon="Palette" title={t('Brand Identity')} subtitle={t('Your brand on every document')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (brandingApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Palette"
          title="Brand identity needs the live API"
          description="The brand profile, its images and the archive of branded documents are stored on the server, so there is nothing honest to show without it."
          endpoint="brand-profile"
        />
      </div>
    )
  }
  if (state.isLoading || !draft || !state.data) {
    return (
      <div className={shell}>
        {header}
        {state.isError ? <ErrorState description={messageOf(state.error)} onRetry={() => void state.refetch()} /> : <Loading />}
      </div>
    )
  }

  const locked = state.data.defaults.lockedBlocks
  const disabled = !mayEdit || save.isPending

  return (
    <div className={shell}>
      {header}

      <Card className="flex items-start gap-3 p-4">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="ShieldCheck" size={16} />
        </span>
        <p className="m-0 text-[13px] text-body">
          {t('Your brand changes how a document looks. It never changes the seller’s registered name and VAT number, the document number and date, the customer, the lines, the totals or the ZATCA QR payload — those are fixed by law and are printed exactly as the record holds them.')}
        </p>
      </Card>

      {!mayEdit ? (
        <p className="m-0 text-[12.5px] text-muted">{t('You can view the brand identity. Changing it needs an owner.')}</p>
      ) : null}

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Names')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label={t('Brand name (Arabic)')}>
            <Input inputSize="sm" dir="rtl" value={draft.nameAr} disabled={disabled} onChange={text('nameAr')} />
          </Labeled>
          <Labeled label={t('Brand name (English)')}>
            <Input inputSize="sm" dir="ltr" value={draft.nameEn} disabled={disabled} onChange={text('nameEn')} />
          </Labeled>
          <Labeled label={t('Tagline (Arabic)')}>
            <Input inputSize="sm" dir="rtl" value={draft.taglineAr} disabled={disabled} onChange={text('taglineAr')} />
          </Labeled>
          <Labeled label={t('Tagline (English)')}>
            <Input inputSize="sm" dir="ltr" value={draft.taglineEn} disabled={disabled} onChange={text('taglineEn')} />
          </Labeled>
        </div>
        <p className="m-0 text-[11.5px] text-muted">
          {t('The brand name is the document’s header. The seller block below it always carries the registered name.')}
        </p>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Colours and type')}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <ColourField label={t('Primary colour (table headings)')} value={draft.primaryColour} floor={MIN_CONTRAST.primary} disabled={disabled} onChange={(v) => set('primaryColour', v)} />
          <ColourField label={t('Accent colour (rules and markers)')} value={draft.accentColour} floor={MIN_CONTRAST.accent} disabled={disabled} onChange={(v) => set('accentColour', v)} />
          <ColourField label={t('Text colour')} value={draft.textColour} floor={MIN_CONTRAST.text} disabled={disabled} onChange={(v) => set('textColour', v)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Labeled label={t('Typeface')}>
            <Select size="md" value={draft.fontFamily} disabled={disabled} onChange={text('fontFamily')}>
              <option value="sans">{t('Sans-serif')}</option>
              <option value="serif">{t('Serif')}</option>
              <option value="naskh">{t('Naskh')}</option>
              <option value="kufi">{t('Kufi')}</option>
            </Select>
          </Labeled>
          <Labeled label={t('Body size (pt)')} hint={t('Locked text is never printed below 9 pt.')}>
            <Input inputSize="sm" type="number" min={8} max={14} dir="ltr" value={draft.baseFontPt} disabled={disabled} onChange={(e) => set('baseFontPt', Number(e.target.value))} />
          </Labeled>
          <Labeled label={t('Paper')}>
            <Select size="md" value={draft.paper} disabled={disabled} onChange={text('paper')}>
              <option value="a4">A4</option>
              <option value="a5">A5</option>
            </Select>
          </Labeled>
          <Labeled label={t('Header alignment')}>
            <Select size="md" value={draft.headerAlign} disabled={disabled} onChange={text('headerAlign')}>
              <option value="start">{t('Start')}</option>
              <option value="center">{t('Centre')}</option>
            </Select>
          </Labeled>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Images')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <ImageSlot label={t('Logo')} value={draft.logoDocumentId} disabled={disabled} onChange={(v) => set('logoDocumentId', v)} />
          <ImageSlot label={t('Letterhead')} value={draft.letterheadDocumentId} disabled={disabled} onChange={(v) => set('letterheadDocumentId', v)} />
          <ImageSlot label={t('Stamp')} value={draft.stampDocumentId} disabled={disabled} onChange={(v) => set('stampDocumentId', v)} />
          <ImageSlot label={t('Signature')} value={draft.signatureDocumentId} disabled={disabled} onChange={(v) => set('signatureDocumentId', v)} />
        </div>
        <p className="m-0 text-[11.5px] text-muted">{t('PNG, JPEG or WebP, at most 1 MB each.')}</p>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Signatory and footer')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label={t('Signatory name (Arabic)')}>
            <Input inputSize="sm" dir="rtl" value={draft.signatoryNameAr} disabled={disabled} onChange={text('signatoryNameAr')} />
          </Labeled>
          <Labeled label={t('Signatory name (English)')}>
            <Input inputSize="sm" dir="ltr" value={draft.signatoryNameEn} disabled={disabled} onChange={text('signatoryNameEn')} />
          </Labeled>
          <Labeled label={t('Signatory title (Arabic)')}>
            <Input inputSize="sm" dir="rtl" value={draft.signatoryTitleAr} disabled={disabled} onChange={text('signatoryTitleAr')} />
          </Labeled>
          <Labeled label={t('Signatory title (English)')}>
            <Input inputSize="sm" dir="ltr" value={draft.signatoryTitleEn} disabled={disabled} onChange={text('signatoryTitleEn')} />
          </Labeled>
          <Labeled label={t('Footer note (Arabic)')}>
            <Textarea rows={2} dir="rtl" value={draft.footerNoteAr} disabled={disabled} onChange={text('footerNoteAr')} />
          </Labeled>
          <Labeled label={t('Footer note (English)')}>
            <Textarea rows={2} dir="ltr" value={draft.footerNoteEn} disabled={disabled} onChange={text('footerNoteEn')} />
          </Labeled>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-4">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Document layouts')}</h2>
        <div className="grid gap-6 lg:grid-cols-3">
          {KINDS.map((kind) => (
            <LayoutEditor
              key={kind}
              kind={kind}
              layout={draft.layouts[kind]}
              locked={locked[kind]}
              disabled={disabled}
              onChange={(next) => set('layouts', { ...draft.layouts, [kind]: next })}
            />
          ))}
        </div>
      </Card>

      {problem ? (
        <p role="alert" className="m-0 text-[13px] text-salis-orange-ink">
          {problem}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={onSave} disabled={disabled}>
          <Icon name="Save" size={16} />
          {save.isPending ? t('Saving...') : t('Save brand identity')}
        </Button>
        <Button size="lg" variant="subtle" onClick={() => setPrinting(true)}>
          <Icon name="Printer" size={16} />
          {t('Print a document')}
        </Button>
      </div>

      <section aria-label={t('Branch details')} className="flex flex-col gap-3">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Branch details')}</h2>
        <p className="m-0 text-[12.5px] text-muted">
          {t('Shown in the “Branch details” block of a document issued from that branch.')}
        </p>
        {state.data.branches.map((branch) => (
          <BranchCard key={`${branch.branchId}-${branch.phone ?? ''}-${branch.addressEn ?? ''}`} branch={branch} disabled={!mayEdit} />
        ))}
      </section>

      <section aria-label={t('Saved brand preview')} className="flex flex-col gap-3">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Preview of the saved brand')}</h2>
        <div className="flex flex-wrap items-end gap-3">
          <Labeled label={t('Document kind')}>
            <Select size="md" value={previewKind} onChange={(e) => setPreviewKind(e.target.value as BrandedKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(KIND_LABEL[k])}
                </option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={t('Language')}>
            <Select size="md" value={previewLocale} onChange={(e) => setPreviewLocale(e.target.value as BrandedLocale)}>
              <option value="ar">{t('Arabic')}</option>
              <option value="en">{t('English')}</option>
            </Select>
          </Labeled>
          <Button size="md" variant="subtle" onClick={() => void refreshPreview()}>
            <Icon name="RefreshCw" size={14} />
            {t('Refresh preview')}
          </Button>
        </div>
        <p className="m-0 text-[11.5px] text-muted">
          {t('A sample, drawn from labelled placeholder text, with the saved brand. Save to see your changes here.')}
        </p>
        {previewError ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange-ink">{previewError}</p> : null}
        {previewHtml ? (
          <iframe
            title={t('Sample document preview')}
            sandbox=""
            srcDoc={previewHtml}
            className="h-[70vh] w-full rounded-lg border border-border bg-card"
          />
        ) : null}
      </section>

      <BrandedDocumentModal open={printing} onClose={() => setPrinting(false)} />
    </div>
  )
}
