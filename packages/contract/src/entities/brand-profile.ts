/** Brand identity and the branded document engine (V5-02 · P0-11, P0-12).
 *
 *  An organization brands the documents it hands a customer — its logo, its
 *  names in both languages, its colours and type, a stamp, a signature, a
 *  letterhead, the branch's address — without being able to break the parts of
 *  those documents the law fixes.
 *
 *  **A document is two kinds of block, and only one of them is the brand's.**
 *
 *  - *Locked* blocks carry what a tax document must carry: the document's own
 *    title, the seller's registered identity, the number, the date, the buyer,
 *    the lines, the totals and the ZATCA QR payload. They are named in
 *    `LOCKED_BLOCKS`, they are emitted by `renderBrandedDocument` in that
 *    order and no other, their labels are fixed bilingual text, and their
 *    colours are fixed — no brand colour, font size or template body reaches
 *    them. There is no field in a brand profile, a layout or a template that
 *    names a locked block, so a template edit cannot remove one or move one:
 *    the schemas below are `.strict()`, and `resolveLayout` drops anything
 *    that is not an optional block before the renderer sees it.
 *
 *  - *Optional* blocks are the brand's: logo, letterhead, branch details, the
 *    template's own wording, signature, stamp and a footer note. A layout says
 *    which of them sit above the locked core and which below, and in what
 *    order. Nothing else.
 *
 *  **The seller block is the registered name, not the brand name.** The brand
 *  profile's `nameAr` / `nameEn` are a trade name for the header. The locked
 *  seller block prints the organization's registered names and VAT number as
 *  the system of record holds them (and, on an issued invoice, the VAT number
 *  frozen on the invoice at issue), so a brand edit can never change who the
 *  tax document says issued it.
 *
 *  **Tenant colours are for documents only.** The app UI is held to the SALIS
 *  blue and orange tokens by CI. A brand colour is a hex string stored with the
 *  organization and written into the *document* HTML this module returns; the
 *  app shows that HTML in a sandboxed frame and never lets a brand colour reach
 *  its own stylesheet (`docs/salis/DECISIONS.md`).
 *
 *  **Everything that reaches the markup is escaped or validated.** Text goes
 *  through `esc`; colours must match `HEX_COLOUR`; images must be the
 *  `data:image/(png|jpeg|webp);base64,…` URIs the server builds from stored
 *  documents. A value that fails is replaced by the default, never printed.
 *
 *  Pure: no clock, no I/O. The server and the tests call the same function.
 */
import { z } from 'zod'
import { nonEmpty, ulid, version as versionNumber } from '../primitives'

/* ── what can be branded ───────────────────────────────────────────────── */

/** The template kinds that print as a document. SMS, WhatsApp and email
 *  templates are messages; they carry wording but no layout. */
export const brandedKind = z.enum(['invoice', 'estimate', 'job-card'])
export type BrandedKind = z.infer<typeof brandedKind>

export const brandedLocale = z.enum(['ar', 'en'])
export type BrandedLocale = z.infer<typeof brandedLocale>

/** Fonts are system stacks. A web font would be a network fetch from inside a
 *  document that is archived, printed and emailed; a stack that falls back to
 *  what the machine has keeps the document readable everywhere. */
export const BRAND_FONTS = {
  sans: 'Tahoma, "Segoe UI", Arial, sans-serif',
  serif: '"Times New Roman", "Traditional Arabic", Georgia, serif',
  naskh: '"Traditional Arabic", "Noto Naskh Arabic", "Times New Roman", serif',
  kufi: '"Noto Kufi Arabic", Tahoma, Arial, sans-serif',
} as const
export const brandFont = z.enum(['sans', 'serif', 'naskh', 'kufi'])
export type BrandFont = z.infer<typeof brandFont>

export const brandPaper = z.enum(['a4', 'a5'])
export type BrandPaper = z.infer<typeof brandPaper>

export const brandHeaderAlign = z.enum(['start', 'center'])
export type BrandHeaderAlign = z.infer<typeof brandHeaderAlign>

/* ── colour ────────────────────────────────────────────────────────────── */

export const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/
const hexColour = z.string().regex(HEX_COLOUR, 'Use a six-digit hex colour such as #0B5CAD.')

/** The look an organization gets before it brands anything. */
export const DEFAULT_BRAND_COLOURS = {
  primary: '#0B5CAD',
  accent: '#E8730C',
  text: '#1F2933',
} as const

function channel(value: number): number {
  const s = value / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance of a `#RRGGBB` string. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/** WCAG contrast ratio between two `#RRGGBB` strings, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const WHITE = '#FFFFFF'
/** Contrast against the white paper a document prints on, for the editor's
 *  live hint (the app holds no colour literals of its own). */
export const contrastOnWhite = (hex: string): number => contrastRatio(hex, WHITE)
/** Primary is a table-header fill under white text; text colour is body copy on
 *  white; accent is a rule and a heading marker. */
export const MIN_CONTRAST = { primary: 4.5, text: 4.5, accent: 3 } as const

/* ── layout ────────────────────────────────────────────────────────────── */

/** The blocks a brand may place. Not one of them is a legal field. */
export const OPTIONAL_BLOCKS = ['logo', 'letterhead', 'branch-details', 'body', 'signature', 'stamp', 'footer-note'] as const
export const optionalBlock = z.enum(OPTIONAL_BLOCKS)
export type OptionalBlock = z.infer<typeof optionalBlock>

export const LOCKED_BLOCKS: Readonly<Record<BrandedKind, readonly string[]>> = {
  /* A tax invoice. The order is the order they print in. */
  invoice: ['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'lines', 'totals', 'zatca-qr'],
  /* Not tax documents: no QR, no seller VAT line is *required*, but the
   * identity, number, date, customer, lines and totals are still not the
   * brand's to move. */
  estimate: ['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'lines', 'totals'],
  'job-card': ['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'vehicle'],
}

export const documentLayout = z
  .object({
    /** Above the locked core, in order. */
    before: z.array(optionalBlock).max(OPTIONAL_BLOCKS.length),
    /** Below the locked core, in order. */
    after: z.array(optionalBlock).max(OPTIONAL_BLOCKS.length),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>()
    for (const zone of ['before', 'after'] as const) {
      value[zone].forEach((block, index) => {
        if (seen.has(block)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `"${block}" may appear once.`, path: [zone, index] })
        }
        seen.add(block)
      })
    }
  })
export type DocumentLayout = z.infer<typeof documentLayout>

export const DEFAULT_LAYOUT: DocumentLayout = {
  before: ['logo', 'branch-details'],
  after: ['body', 'signature', 'stamp', 'footer-note'],
}

/** Per-kind layouts. The keys are the three printable kinds and nothing else:
 *  a key naming a locked block is not in this object's shape and is refused. */
export const brandLayouts = z
  .object({
    invoice: documentLayout.optional(),
    estimate: documentLayout.optional(),
    'job-card': documentLayout.optional(),
  })
  .strict()
export type BrandLayouts = z.infer<typeof brandLayouts>

export interface ResolvedLayout {
  before: OptionalBlock[]
  /** The locked core, in print order. Constant per kind. */
  locked: readonly string[]
  after: OptionalBlock[]
}

/** The layout a document is rendered with. Whatever was asked for, the locked
 *  core is `LOCKED_BLOCKS[kind]` in that order; a requested entry that is not an
 *  optional block (a stored layout from before a block was renamed, a hand-made
 *  request) is dropped, and a block named twice keeps its first place. */
export function resolveLayout(kind: BrandedKind, requested?: unknown): ResolvedLayout {
  const raw = (requested ?? DEFAULT_LAYOUT) as { before?: unknown; after?: unknown }
  const seen = new Set<string>()
  const clean = (zone: unknown): OptionalBlock[] => {
    if (!Array.isArray(zone)) return []
    const out: OptionalBlock[] = []
    for (const entry of zone) {
      if (typeof entry !== 'string' || !(OPTIONAL_BLOCKS as readonly string[]).includes(entry) || seen.has(entry)) continue
      seen.add(entry)
      out.push(entry as OptionalBlock)
    }
    return out
  }
  const before = clean(raw.before)
  const after = clean(raw.after)
  return { before, locked: LOCKED_BLOCKS[kind], after }
}

/* ── the profile ───────────────────────────────────────────────────────── */

/** A brand image is a logo, not a photograph. The cap keeps an archived
 *  document and an e-mailed one a size a mail server will carry. */
export const BRAND_IMAGE_MAX_BYTES = 1024 * 1024
export const BRAND_IMAGE_MIME: readonly string[] = ['image/png', 'image/jpeg', 'image/webp']

const image = ulid.nullable().optional()

export const brandProfileFields = {
  nameAr: nonEmpty.max(200),
  nameEn: nonEmpty.max(200),
  taglineAr: z.string().trim().max(200).nullable().optional(),
  taglineEn: z.string().trim().max(200).nullable().optional(),
  primaryColour: hexColour,
  accentColour: hexColour,
  textColour: hexColour,
  fontFamily: brandFont,
  /** Body size in points. Locked blocks never go below `LOCKED_MIN_PT`. */
  baseFontPt: z.number().int().min(8).max(14),
  paper: brandPaper,
  headerAlign: brandHeaderAlign,
  /** Ids of uploaded `documents` rows: PNG, JPEG or WebP, not PDF. */
  logoDocumentId: image,
  stampDocumentId: image,
  signatureDocumentId: image,
  letterheadDocumentId: image,
  signatoryNameAr: z.string().trim().max(120).nullable().optional(),
  signatoryNameEn: z.string().trim().max(120).nullable().optional(),
  signatoryTitleAr: z.string().trim().max(120).nullable().optional(),
  signatoryTitleEn: z.string().trim().max(120).nullable().optional(),
  footerNoteAr: z.string().trim().max(400).nullable().optional(),
  footerNoteEn: z.string().trim().max(400).nullable().optional(),
  layouts: brandLayouts.optional(),
}

/** Locked text is never printed smaller than this, whatever `baseFontPt` says. */
export const LOCKED_MIN_PT = 9

export const brandProfileUpsert = z
  .object({
    ...brandProfileFields,
    /** The version the editor loaded. A stale save is a 409, not a silent
     *  overwrite of a colleague's change. Omitted on the first save. */
    expectedVersion: versionNumber.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const checks: Array<['primaryColour' | 'textColour' | 'accentColour', number, string]> = [
      ['primaryColour', MIN_CONTRAST.primary, 'it is the fill under white table headings'],
      ['textColour', MIN_CONTRAST.text, 'it is the body text on white paper'],
      ['accentColour', MIN_CONTRAST.accent, 'it is drawn as rules and markers on white paper'],
    ]
    for (const [field, min, why] of checks) {
      if (contrastRatio(value[field], WHITE) < min) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `This colour is too light to read: ${why}, and needs a contrast of at least ${min}:1 against white.`,
          path: [field],
        })
      }
    }
  })
export type BrandProfileUpsert = z.infer<typeof brandProfileUpsert>

export const brandBranchUpsert = z
  .object({
    addressAr: z.string().trim().max(300).nullable().optional(),
    addressEn: z.string().trim().max(300).nullable().optional(),
    phone: z.string().trim().max(32).nullable().optional(),
    email: z.string().trim().email().max(254).nullable().optional(),
    hoursAr: z.string().trim().max(200).nullable().optional(),
    hoursEn: z.string().trim().max(200).nullable().optional(),
  })
  .strict()
export type BrandBranchUpsert = z.infer<typeof brandBranchUpsert>

export interface BrandProfileView extends Omit<BrandProfileUpsert, 'expectedVersion' | 'layouts'> {
  id: string
  version: number
  taglineAr: string | null
  taglineEn: string | null
  logoDocumentId: string | null
  stampDocumentId: string | null
  signatureDocumentId: string | null
  letterheadDocumentId: string | null
  signatoryNameAr: string | null
  signatoryNameEn: string | null
  signatoryTitleAr: string | null
  signatoryTitleEn: string | null
  footerNoteAr: string | null
  footerNoteEn: string | null
  layouts: BrandLayouts
}

export interface BrandBranchView extends BrandBranchUpsert {
  branchId: string
  branchName: string
  addressAr: string | null
  addressEn: string | null
  phone: string | null
  email: string | null
  hoursAr: string | null
  hoursEn: string | null
}

/* ── requests ──────────────────────────────────────────────────────────── */

/** `POST /branded-documents/preview` and `POST /branded-documents`. With
 *  `sample: true` there is no record: the document is drawn from labelled
 *  sample values and says so on its face. */
export const brandedDocumentRequest = z
  .object({
    kind: brandedKind,
    locale: brandedLocale,
    /** The invoice, estimate or job card by id or code. Required unless `sample`. */
    record: z.string().trim().min(1).max(64).optional(),
    /** A saved template whose wording goes in the `body` block. */
    templateId: ulid.optional(),
    sample: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.sample === true || v.record !== undefined, {
    message: 'Name the record to print, or ask for a sample.',
    path: ['record'],
  })
export type BrandedDocumentRequest = z.infer<typeof brandedDocumentRequest>

export const brandedDocumentSend = z
  .object({
    to: z.string().trim().email().max(254).optional(),
    locale: brandedLocale.optional(),
  })
  .strict()
export type BrandedDocumentSend = z.infer<typeof brandedDocumentSend>

export interface BrandedDocumentPreview {
  kind: BrandedKind
  locale: BrandedLocale
  /** True for a sample render; the document itself is watermarked. */
  sample: boolean
  /** The finished, self-contained document. Show it in a sandboxed frame. */
  html: string
  /** The locked blocks this document carries, in print order. */
  lockedBlocks: string[]
  /** Optional blocks that were asked for but had nothing to show (no logo
   *  uploaded, no signatory named), so the editor can say why a block is blank. */
  emptyBlocks: OptionalBlock[]
  recordCode: string | null
}

export interface BrandedDocumentArchiveRow {
  id: string
  kind: BrandedKind
  locale: BrandedLocale
  recordCode: string
  title: string
  sha256: string
  brandVersion: number | null
  sizeBytes: number
  createdAt: string
}

/* ── the renderer ──────────────────────────────────────────────────────── */

const IMAGE_URI = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/

export interface BrandedAssets {
  logo: string | null
  stamp: string | null
  signature: string | null
  letterhead: string | null
}

export interface BrandedLine {
  description: string
  descriptionAr: string | null
  qty: number
  unitPriceHalalas: number
}

export interface BrandedDocumentData {
  number: string
  /** ISO 8601 with offset, or null for a document not yet issued. */
  issuedAt: string | null
  /** A short status line ("Draft", "Issued"), already in the document locale. */
  statusLabel: string
  seller: {
    nameAr: string
    nameEn: string
    vatNumber: string | null
    crNumber: string | null
    address: string | null
  }
  buyer: { name: string; vatNumber: string | null }
  vehicle: string | null
  lines: BrandedLine[]
  totals: { subtotalHalalas: number; discountHalalas: number; taxHalalas: number; totalHalalas: number }
  vatRateBps: number
  /** The ZATCA QR payload exactly as stored on the invoice, or null if none
   *  has been assigned (a draft). Printed, never recomputed. */
  qrPayload: string | null
  /** The template's wording with its placeholders already filled. */
  bodyText: string | null
}

export interface BrandedRenderInput {
  kind: BrandedKind
  locale: BrandedLocale
  profile: BrandProfileView | null
  branch: Pick<BrandBranchView, 'addressAr' | 'addressEn' | 'phone' | 'email' | 'hoursAr' | 'hoursEn'> | null
  assets: BrandedAssets
  data: BrandedDocumentData
  /** Marks the page as sample output: a diagonal notice, and no QR payload. */
  sample: boolean
}

export interface BrandedRender {
  html: string
  lockedBlocks: string[]
  emptyBlocks: OptionalBlock[]
}

const HTML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (value: string): string => value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c)

const money = (halalas: number): string => {
  const sign = halalas < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(halalas))
  return `${sign}${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`
}
const qtyText = (qty: number): string => String(Number(qty.toFixed(3)))

const stamp = (iso: string | null): string => {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`
}

/** Fixed, bilingual, and nobody's to edit: every label a locked block prints. */
export const LOCKED_LABELS = {
  title: {
    invoice: { ar: 'فاتورة ضريبية', en: 'Tax Invoice' },
    estimate: { ar: 'عرض سعر', en: 'Estimate' },
    'job-card': { ar: 'أمر عمل', en: 'Job Card' },
  },
  seller: { ar: 'البائع', en: 'Seller' },
  vat: { ar: 'الرقم الضريبي', en: 'VAT Registration No.' },
  cr: { ar: 'السجل التجاري', en: 'Commercial Reg. No.' },
  address: { ar: 'العنوان', en: 'Address' },
  number: { ar: 'رقم المستند', en: 'Document No.' },
  date: { ar: 'تاريخ ووقت الإصدار', en: 'Issue date and time' },
  notIssued: { ar: 'لم يُصدر بعد', en: 'Not issued yet' },
  buyer: { ar: 'العميل', en: 'Customer' },
  buyerVat: { ar: 'الرقم الضريبي للعميل', en: 'Customer VAT No.' },
  vehicle: { ar: 'المركبة', en: 'Vehicle' },
  item: { ar: 'البيان', en: 'Description' },
  qty: { ar: 'الكمية', en: 'Qty' },
  unit: { ar: 'سعر الوحدة', en: 'Unit price' },
  net: { ar: 'الصافي', en: 'Net' },
  subtotal: { ar: 'المجموع قبل الضريبة', en: 'Subtotal (excl. VAT)' },
  discount: { ar: 'الخصم', en: 'Discount' },
  taxable: { ar: 'الخاضع للضريبة', en: 'Taxable amount' },
  vatAmount: { ar: 'ضريبة القيمة المضافة', en: 'VAT' },
  total: { ar: 'الإجمالي شامل الضريبة', en: 'Total (incl. VAT)' },
  currency: { ar: 'ريال سعودي', en: 'SAR' },
  qr: { ar: 'رمز الاستجابة السريعة (هيئة الزكاة والضريبة والجمارك)', en: 'ZATCA QR payload' },
  qrNone: { ar: 'يُسند الرمز عند إصدار الفاتورة.', en: 'The QR payload is assigned when the invoice is issued.' },
  draft: { ar: 'مسودة — ليست فاتورة ضريبية', en: 'Draft — not a tax invoice' },
  sample: { ar: 'عيّنة للمعاينة', en: 'Sample preview' },
} as const

type Bilingual = { ar: string; en: string }
const both = (label: Bilingual): string => `<span lang="ar">${esc(label.ar)}</span> <span class="sep">/</span> <span lang="en">${esc(label.en)}</span>`

const pick = (locale: BrandedLocale, ar: string | null | undefined, en: string | null | undefined): string =>
  ((locale === 'ar' ? ar || en : en || ar) ?? '').trim()

/** Renders the document. The locked core is built from `data` and constants
 *  only; `profile`, `layout` and `bodyText` reach the optional blocks and the
 *  page's colours and fonts, and nothing else. */
export function renderBrandedDocument(input: BrandedRenderInput, requestedLayout?: unknown): BrandedRender {
  const { kind, locale, profile, branch, data, sample } = input
  const layout = resolveLayout(kind, requestedLayout ?? profile?.layouts?.[kind])

  const colour = (value: string | undefined, fallback: string): string => (value && HEX_COLOUR.test(value) ? value : fallback)
  const primary = colour(profile?.primaryColour, DEFAULT_BRAND_COLOURS.primary)
  const accent = colour(profile?.accentColour, DEFAULT_BRAND_COLOURS.accent)
  const text = colour(profile?.textColour, DEFAULT_BRAND_COLOURS.text)
  const font = BRAND_FONTS[profile?.fontFamily ?? 'sans'] ?? BRAND_FONTS.sans
  const basePt = Math.min(14, Math.max(8, profile?.baseFontPt ?? 10))
  const lockedPt = Math.max(LOCKED_MIN_PT, basePt)
  const paper = profile?.paper === 'a5' ? 'A5' : 'A4'
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const align = profile?.headerAlign === 'center' ? 'center' : 'start'

  const img = (uri: string | null): string | null => (uri && IMAGE_URI.test(uri) ? uri : null)
  const empty: OptionalBlock[] = []

  /* ── optional blocks ── */
  const optional = (block: OptionalBlock): string => {
    switch (block) {
      case 'logo': {
        const logo = img(input.assets.logo)
        const name = pick(locale, profile?.nameAr, profile?.nameEn)
        const other = pick(locale === 'ar' ? 'en' : 'ar', profile?.nameAr, profile?.nameEn)
        const tagline = pick(locale, profile?.taglineAr, profile?.taglineEn)
        if (!logo && !name) {
          empty.push(block)
          return ''
        }
        return `<header class="brand brand-${align}">${logo ? `<img class="logo" src="${logo}" alt="${esc(name)}">` : ''}<div class="brand-names">${
          name ? `<div class="brand-name">${esc(name)}</div>` : ''
        }${other && other !== name ? `<div class="brand-name-alt">${esc(other)}</div>` : ''}${
          tagline ? `<div class="tagline">${esc(tagline)}</div>` : ''
        }</div></header>`
      }
      case 'letterhead': {
        const uri = img(input.assets.letterhead)
        if (!uri) {
          empty.push(block)
          return ''
        }
        return `<div class="letterhead"><img src="${uri}" alt=""></div>`
      }
      case 'branch-details': {
        const address = pick(locale, branch?.addressAr, branch?.addressEn)
        const hours = pick(locale, branch?.hoursAr, branch?.hoursEn)
        const rows = [address, branch?.phone ?? '', branch?.email ?? '', hours].filter((v) => v.length > 0)
        if (rows.length === 0) {
          empty.push(block)
          return ''
        }
        return `<div class="branch-details">${rows.map((r) => `<div>${esc(r)}</div>`).join('')}</div>`
      }
      case 'body': {
        if (!data.bodyText || data.bodyText.trim().length === 0) {
          empty.push(block)
          return ''
        }
        return `<div class="body-text">${esc(data.bodyText)}</div>`
      }
      case 'signature': {
        const uri = img(input.assets.signature)
        const name = pick(locale, profile?.signatoryNameAr, profile?.signatoryNameEn)
        const title = pick(locale, profile?.signatoryTitleAr, profile?.signatoryTitleEn)
        if (!uri && !name) {
          empty.push(block)
          return ''
        }
        return `<div class="signature">${uri ? `<img src="${uri}" alt="">` : '<div class="sign-line"></div>'}${
          name ? `<div>${esc(name)}</div>` : ''
        }${title ? `<div class="muted">${esc(title)}</div>` : ''}</div>`
      }
      case 'stamp': {
        const uri = img(input.assets.stamp)
        if (!uri) {
          empty.push(block)
          return ''
        }
        return `<div class="stamp"><img src="${uri}" alt=""></div>`
      }
      case 'footer-note': {
        const note = pick(locale, profile?.footerNoteAr, profile?.footerNoteEn)
        if (!note) {
          empty.push(block)
          return ''
        }
        return `<footer class="footer-note">${esc(note)}</footer>`
      }
    }
  }

  /* ── locked blocks: constants and `data`, nothing from the brand ── */
  const L = LOCKED_LABELS
  const issued = data.issuedAt !== null
  const lockedHtml: Record<string, string> = {
    'document-title': `<h1>${both(L.title[kind])}</h1>${
      kind === 'invoice' && !issued && !sample ? `<div class="notice">${both(L.draft)}</div>` : ''
    }<div class="status">${esc(data.statusLabel)}</div>`,
    'seller-identity': `<div class="kv"><div class="k">${both(L.seller)}</div><div class="v"><div lang="ar">${esc(data.seller.nameAr)}</div><div lang="en">${esc(
      data.seller.nameEn,
    )}</div></div></div>${
      data.seller.vatNumber
        ? `<div class="kv"><div class="k">${both(L.vat)}</div><div class="v num">${esc(data.seller.vatNumber)}</div></div>`
        : ''
    }${
      data.seller.crNumber
        ? `<div class="kv"><div class="k">${both(L.cr)}</div><div class="v num">${esc(data.seller.crNumber)}</div></div>`
        : ''
    }${data.seller.address ? `<div class="kv"><div class="k">${both(L.address)}</div><div class="v">${esc(data.seller.address)}</div></div>` : ''}`,
    'document-number': `<div class="kv"><div class="k">${both(L.number)}</div><div class="v num">${esc(data.number)}</div></div>`,
    'issue-date': `<div class="kv"><div class="k">${both(L.date)}</div><div class="v num">${
      sample ? esc(L.sample[locale]) : issued ? esc(stamp(data.issuedAt)) : both(L.notIssued)
    }</div></div>`,
    buyer: `<div class="kv"><div class="k">${both(L.buyer)}</div><div class="v">${esc(data.buyer.name)}</div></div>${
      data.buyer.vatNumber
        ? `<div class="kv"><div class="k">${both(L.buyerVat)}</div><div class="v num">${esc(data.buyer.vatNumber)}</div></div>`
        : ''
    }`,
    vehicle: data.vehicle ? `<div class="kv"><div class="k">${both(L.vehicle)}</div><div class="v">${esc(data.vehicle)}</div></div>` : '',
    lines: `<table class="lines"><thead><tr><th class="start">${both(L.item)}</th><th>${both(L.qty)}</th><th>${both(L.unit)}</th><th>${both(
      L.net,
    )}</th></tr></thead><tbody>${data.lines
      .map((line) => {
        const description = locale === 'ar' ? line.descriptionAr || line.description : line.description
        const net = Math.round(line.qty * line.unitPriceHalalas)
        return `<tr><td class="start">${esc(description)}</td><td class="num">${esc(qtyText(line.qty))}</td><td class="num">${money(
          line.unitPriceHalalas,
        )}</td><td class="num">${money(net)}</td></tr>`
      })
      .join('')}</tbody></table>`,
    totals: (() => {
      const net = data.totals.subtotalHalalas - data.totals.discountHalalas
      const rate = `${Number((data.vatRateBps / 100).toFixed(2))}%`
      const row = (label: Bilingual, value: string, strong = false) =>
        `<tr${strong ? ' class="grand"' : ''}><th class="start">${both(label)}</th><td class="num">${value} <span class="cur">${esc(L.currency[locale])}</span></td></tr>`
      return `<table class="totals"><tbody>${row(L.subtotal, money(data.totals.subtotalHalalas))}${
        data.totals.discountHalalas > 0 ? row(L.discount, `-${money(data.totals.discountHalalas)}`) : ''
      }${row(L.taxable, money(net))}<tr><th class="start">${both(L.vatAmount)} <span class="num">${esc(rate)}</span></th><td class="num">${money(
        data.totals.taxHalalas,
      )} <span class="cur">${esc(L.currency[locale])}</span></td></tr>${row(L.total, money(data.totals.totalHalalas), true)}</tbody></table>`
    })(),
    'zatca-qr': `<div class="kv"><div class="k">${both(L.qr)}</div><div class="v">${
      data.qrPayload && !sample ? `<code class="qr" dir="ltr">${esc(data.qrPayload)}</code>` : `<span class="muted">${both(L.qrNone)}</span>`
    }</div></div>`,
  }

  const lockedBlocks: string[] = []
  const core = layout.locked
    .map((name) => {
      const html = lockedHtml[name] ?? ''
      if (html === '') return ''
      lockedBlocks.push(name)
      return `<section class="locked" data-locked="${name}">${html}</section>`
    })
    .join('\n')

  const before = layout.before.map(optional).join('\n')
  const after = layout.after.map(optional).join('\n')

  const css = `
@page { size: ${paper}; margin: 14mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; background: #FFFFFF; color: ${text}; font-family: ${font}; font-size: ${basePt}pt; line-height: 1.5; }
main { position: relative; padding: 8mm; max-width: ${paper === 'A5' ? '148mm' : '210mm'}; margin: 0 auto; }
.brand { display: flex; align-items: center; gap: 12px; margin-block-end: 10px; }
.brand-center { flex-direction: column; text-align: center; }
.logo { max-height: 64px; max-width: 180px; object-fit: contain; }
.brand-name { font-size: ${basePt + 4}pt; font-weight: 700; color: ${primary}; }
.brand-name-alt, .tagline, .muted { color: ${text}; opacity: .75; }
.letterhead img { width: 100%; display: block; margin-block-end: 8px; }
.branch-details { margin-block-end: 8px; border-inline-start: 3px solid ${accent}; padding-inline-start: 8px; }
.body-text { white-space: pre-wrap; margin-block: 10px; }
.signature, .stamp { display: inline-block; margin-block: 12px; margin-inline-end: 24px; vertical-align: top; }
.signature img, .stamp img { max-height: 70px; max-width: 160px; object-fit: contain; display: block; }
.sign-line { width: 160px; border-block-end: 1px solid ${text}; height: 40px; }
.footer-note { margin-block-start: 14px; padding-block-start: 6px; border-block-start: 1px solid ${accent}; font-size: ${Math.max(8, basePt - 1)}pt; }
.locked { color: #111111; background: #FFFFFF; font-size: ${lockedPt}pt; margin-block: 8px; }
.locked h1 { margin: 0; font-size: ${lockedPt + 7}pt; border-block-end: 2px solid ${accent}; padding-block-end: 4px; }
.status { font-size: ${lockedPt}pt; }
.notice { margin-block: 6px; padding: 4px 8px; border: 1px solid #111111; font-weight: 700; }
.kv { display: flex; gap: 12px; padding-block: 2px; }
.kv .k { flex: 0 0 38%; font-weight: 700; }
.kv .v { flex: 1; }
.num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
.sep { opacity: .6; }
table { width: 100%; border-collapse: collapse; }
.lines th { background: ${primary}; color: #FFFFFF; padding: 4px 6px; font-size: ${lockedPt}pt; }
.lines td, .totals th, .totals td { padding: 4px 6px; border-block-end: 1px solid #BBBBBB; }
.lines .start, .totals .start { text-align: start; }
.lines td.num, .totals td.num { text-align: end; }
.totals { margin-inline-start: auto; width: 62%; }
.totals .grand th, .totals .grand td { font-weight: 700; border-block-end: 2px solid #111111; }
.qr { display: block; word-break: break-all; font-size: ${Math.max(7, lockedPt - 2)}pt; background: #FFFFFF; color: #000000; border: 1px solid #000000; padding: 6px; }
.sample-mark { position: absolute; inset-block-start: 40%; inset-inline: 0; text-align: center; font-size: 40pt; font-weight: 700; color: #111111; opacity: .12; transform: rotate(-20deg); pointer-events: none; }
`

  const html = `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${esc(`${L.title[kind].en} ${data.number}`)}</title>
<style>${css}</style>
</head>
<body>
<main data-document-kind="${kind}">
${sample ? `<div class="sample-mark">${esc(L.sample[locale])}</div>` : ''}
${before}
${core}
${after}
</main>
</body>
</html>`

  return { html, lockedBlocks, emptyBlocks: empty }
}

/** Sample values for the editor's live preview. Obviously not a real record:
 *  every text is bracketed, the number is not a real number, no QR is shown. */
export function sampleBrandedData(kind: BrandedKind, locale: BrandedLocale): BrandedDocumentData {
  const s = locale === 'ar' ? '[مثال]' : '[Sample]'
  return {
    number: `${s} ${kind === 'invoice' ? 'INV' : kind === 'estimate' ? 'EST' : 'JOB'}-0000`,
    issuedAt: null,
    statusLabel: locale === 'ar' ? 'عيّنة' : 'Sample',
    seller: {
      nameAr: `${s} اسم المنشأة المسجل`,
      nameEn: `${s} Registered business name`,
      vatNumber: `${s} ${locale === 'ar' ? 'الرقم الضريبي' : 'VAT number'}`,
      crNumber: null,
      address: null,
    },
    buyer: { name: `${s} ${locale === 'ar' ? 'اسم العميل' : 'Customer name'}`, vatNumber: null },
    vehicle: kind === 'job-card' ? `${s} ${locale === 'ar' ? 'المركبة' : 'Vehicle'}` : null,
    lines: [
      { description: `${s} Labour`, descriptionAr: `${s} أجور عمل`, qty: 2, unitPriceHalalas: 15_000 },
      { description: `${s} Part`, descriptionAr: `${s} قطعة`, qty: 1, unitPriceHalalas: 42_500 },
    ],
    totals: { subtotalHalalas: 72_500, discountHalalas: 0, taxHalalas: 10_875, totalHalalas: 83_375 },
    vatRateBps: 1500,
    qrPayload: null,
    bodyText: locale === 'ar' ? 'هذا نص القالب كما سيظهر في المستند.' : 'This is the template wording as it will appear on the document.',
  }
}
