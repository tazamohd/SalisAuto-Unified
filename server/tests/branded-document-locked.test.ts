/** The locked ZATCA blocks (V5-02 · P0-12).
 *
 *  A brand can change how a document looks. It cannot remove, move, reword or
 *  recolour the parts a tax document must carry, and no template wording,
 *  layout request, colour or image can reach them. These tests draw the
 *  document with `renderBrandedDocument` — the same function the routes call —
 *  across many hostile profiles, layouts and templates, and hold the locked
 *  sections to the same bytes every time.
 *
 *  Pure: no database is touched. (The suite's global setup still wants one,
 *  like every file here.)
 */
import { describe, expect, it } from 'vitest'
import {
  brandLayouts,
  brandProfileUpsert,
  contrastRatio,
  LOCKED_BLOCKS,
  OPTIONAL_BLOCKS,
  renderBrandedDocument,
  resolveLayout,
  type BrandedAssets,
  type BrandedDocumentData,
  type BrandedKind,
  type BrandProfileView,
} from '@salis/contract'

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

const NO_ASSETS: BrandedAssets = { logo: null, stamp: null, signature: null, letterhead: null }
const ALL_ASSETS: BrandedAssets = { logo: PIXEL, stamp: PIXEL, signature: PIXEL, letterhead: PIXEL }

const DATA: BrandedDocumentData = {
  number: 'INV-2026-0142',
  issuedAt: '2026-07-26T09:30:00+03:00',
  statusLabel: 'Unpaid',
  seller: {
    nameAr: 'ورشة سالس المسجلة',
    nameEn: 'Salis Registered Workshop',
    vatNumber: '399999999900003',
    crNumber: '1010000000',
    address: 'King Fahd Rd, Riyadh',
  },
  buyer: { name: 'Ahmed Al-Rashid', vatNumber: '300000000000003' },
  vehicle: null,
  lines: [
    { description: 'Brake pads', descriptionAr: 'فحمات فرامل', qty: 2, unitPriceHalalas: 18_500 },
    { description: 'Labour', descriptionAr: null, qty: 1.5, unitPriceHalalas: 10_000 },
  ],
  totals: { subtotalHalalas: 52_000, discountHalalas: 2_000, taxHalalas: 7_500, totalHalalas: 57_500 },
  vatRateBps: 1500,
  qrPayload: 'AQpTYWxpcyBUZXN0AhAzOTk5OTk5OTk5OTAwMDAz',
  bodyText: 'Thank you for your business.',
}

function profile(over: Partial<BrandProfileView> = {}): BrandProfileView {
  return {
    id: '01JAAAAAAAAAAAAAAAAAAAAAB1',
    version: 3,
    nameAr: 'علامتي',
    nameEn: 'My Brand',
    taglineAr: null,
    taglineEn: 'Fast and fair',
    primaryColour: '#0B5CAD',
    accentColour: '#E8730C',
    textColour: '#1F2933',
    fontFamily: 'sans',
    baseFontPt: 10,
    paper: 'a4',
    headerAlign: 'start',
    logoDocumentId: null,
    stampDocumentId: null,
    signatureDocumentId: null,
    letterheadDocumentId: null,
    signatoryNameAr: null,
    signatoryNameEn: 'A. Manager',
    signatoryTitleAr: null,
    signatoryTitleEn: 'Branch manager',
    footerNoteAr: null,
    footerNoteEn: 'Open 8–6',
    layouts: {},
    ...over,
  }
}

const draw = (kind: BrandedKind, p: BrandProfileView | null, opts: { layout?: unknown; data?: Partial<BrandedDocumentData>; assets?: BrandedAssets; sample?: boolean } = {}) =>
  renderBrandedDocument(
    { kind, locale: 'en', profile: p, branch: { addressAr: null, addressEn: '1 Main St', phone: '0110000000', email: null, hoursAr: null, hoursEn: null }, assets: opts.assets ?? NO_ASSETS, data: { ...DATA, ...opts.data }, sample: opts.sample ?? false },
    opts.layout,
  )

/** The locked sections, in document order: `[name, innerHtml]`. */
function lockedSections(html: string): Array<[string, string]> {
  return [...html.matchAll(/<section class="locked" data-locked="([a-z-]+)">([\s\S]*?)<\/section>/g)].map((m) => [m[1] as string, m[2] as string])
}

const HOSTILE_LAYOUTS: unknown[] = [
  undefined,
  {},
  { before: [], after: [] },
  { before: ['body', 'footer-note', 'signature'], after: ['logo'] },
  { before: ['zatca-qr', 'lines', 'totals'], after: ['seller-identity', 'document-number'] },
  { before: ['document-title', 'document-title'], after: ['issue-date', 'buyer'] },
  { before: [{ toString: () => 'zatca-qr' }, 7, null, '<script>'], after: 'zatca-qr' },
  { before: 'lines', after: { 0: 'totals' } },
  OPTIONAL_BLOCKS.slice().reverse().reduce((acc, b, i) => ({ ...acc, [i % 2 ? 'before' : 'after']: [...((acc as Record<string, string[]>)[i % 2 ? 'before' : 'after'] ?? []), b] }), {}),
]

describe('the locked core', () => {
  for (const kind of ['invoice', 'estimate', 'job-card'] as const) {
    it(`${kind}: every locked block is present exactly once, in the contract's order, whatever layout is asked for`, () => {
      const data = kind === 'job-card' ? { vehicle: 'Toyota Camry — ABC 1234' } : {}
      for (const layout of HOSTILE_LAYOUTS) {
        const { html, lockedBlocks } = draw(kind, profile(), { layout, data, assets: ALL_ASSETS })
        const names = lockedSections(html).map(([n]) => n)
        expect(names, JSON.stringify(layout)).toEqual([...LOCKED_BLOCKS[kind]])
        expect(lockedBlocks).toEqual([...LOCKED_BLOCKS[kind]])
      }
    })
  }

  it('the locked sections are byte-identical across every brand, layout, font, paper and template', () => {
    const baseline = lockedSections(draw('invoice', null).html)
    expect(baseline.length).toBe(LOCKED_BLOCKS.invoice.length)

    const variants: Array<ReturnType<typeof draw>> = [
      draw('invoice', profile()),
      draw('invoice', profile({ primaryColour: '#111111', accentColour: '#222222', textColour: '#000000', fontFamily: 'kufi', baseFontPt: 14, paper: 'a5', headerAlign: 'center' }), { assets: ALL_ASSETS }),
      draw('invoice', profile({ baseFontPt: 8, nameEn: 'Totally Different Trading Co.', nameAr: 'شركة أخرى' })),
      draw('invoice', profile(), { layout: { before: ['body'], after: ['footer-note', 'stamp', 'signature', 'logo'] } }),
      draw('invoice', profile(), { data: { bodyText: 'Line one\n<b>bold</b> {{invoice.total}} </section><section data-locked="zatca-qr">' } }),
    ]
    for (const v of variants) expect(lockedSections(v.html)).toEqual(baseline)
  })

  it('the seller block is the registered name and VAT number, never the brand name', () => {
    const { html } = draw('invoice', profile({ nameEn: 'Evil Trading', nameAr: 'تجارة وهمية' }))
    const seller = lockedSections(html).find(([n]) => n === 'seller-identity')?.[1] ?? ''
    expect(seller).toContain('Salis Registered Workshop')
    expect(seller).toContain('ورشة سالس المسجلة')
    expect(seller).toContain('399999999900003')
    expect(seller).not.toContain('Evil Trading')
    /* The brand name is still the header's — it just is not the seller. */
    expect(html).toContain('Evil Trading')
  })

  it('prints the stored QR payload verbatim, and none on a draft or a sample', () => {
    const issued = lockedSections(draw('invoice', profile()).html).find(([n]) => n === 'zatca-qr')?.[1] ?? ''
    expect(issued).toContain(DATA.qrPayload)

    const draft = draw('invoice', profile(), { data: { issuedAt: null, qrPayload: null } }).html
    expect(draft).toContain('Draft — not a tax invoice')
    expect(draft).toContain('The QR payload is assigned when the invoice is issued.')

    const sample = draw('invoice', profile(), { sample: true }).html
    expect(sample).not.toContain(DATA.qrPayload)
    expect(sample).toContain('Sample preview')
  })

  it('totals come from the record: net, VAT and total are printed as given', () => {
    const totals = lockedSections(draw('invoice', profile()).html).find(([n]) => n === 'totals')?.[1] ?? ''
    expect(totals).toContain('520.00') // subtotal
    expect(totals).toContain('-20.00') // discount
    expect(totals).toContain('500.00') // taxable = subtotal − discount
    expect(totals).toContain('75.00') // VAT
    expect(totals).toContain('575.00') // total
    expect(totals).toContain('15%')
  })

  it('locked text is never below the floor, however small the brand sets its type', () => {
    const css = draw('invoice', profile({ baseFontPt: 8 })).html
    expect(css).toMatch(/\.locked \{[^}]*font-size: 9pt/)
    expect(css).toMatch(/body \{[^}]*font-size: 8pt/)
  })

  it('locked colours are fixed: no brand colour appears inside a locked section or sets its text colour', () => {
    const html = draw('invoice', profile({ primaryColour: '#AA0000', accentColour: '#00AA00', textColour: '#0000AA' })).html
    for (const [, inner] of lockedSections(html)) {
      expect(inner).not.toMatch(/#[0-9a-fA-F]{6}/)
      expect(inner).not.toMatch(/style=/)
    }
    expect(html).toMatch(/\.locked \{[^}]*color: #111111/)
    expect(html).toMatch(/\.qr \{[^}]*color: #000000/)
  })
})

describe('nothing a brand or a template supplies can reach the markup', () => {
  it('escapes template wording and every brand string', () => {
    const attack = `"><script>alert(1)</script><img src=x onerror=alert(2)>`
    const { html } = draw('invoice', profile({ nameEn: attack, taglineEn: attack, signatoryNameEn: attack, footerNoteEn: attack }), {
      data: { bodyText: attack },
      layout: { before: ['logo', 'branch-details'], after: ['body', 'signature', 'footer-note'] },
    })
    expect(html).not.toContain('<script')
    expect(html).not.toMatch(/<img[^>]*onerror/i)
    expect(html).toContain('&lt;script&gt;')
  })

  it('a colour that is not #RRGGBB falls back to the default instead of reaching the stylesheet', () => {
    const { html } = draw('invoice', profile({ primaryColour: '#000;}</style><script>x</script>', accentColour: 'red', textColour: 'url(//evil)' }))
    expect(html).not.toContain('<script>x')
    expect(html).not.toContain('url(//evil)')
    expect(html).toContain('background: #0B5CAD')
  })

  it('only png/jpeg/webp data URIs are drawn as images', () => {
    for (const bad of ['javascript:alert(1)', 'https://evil.example/logo.png', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'data:text/html;base64,PGI+', `${PIXEL}"onload="x`]) {
      const { html } = draw('invoice', profile(), { assets: { logo: bad, stamp: bad, signature: bad, letterhead: bad }, layout: { before: ['logo', 'letterhead'], after: ['stamp', 'signature'] } })
      expect(html, bad).not.toContain(bad)
      expect(html).not.toMatch(/<img[^>]*src="(?!data:image\/(?:png|jpeg|webp);base64,)/)
    }
    const { html } = draw('invoice', profile(), { assets: ALL_ASSETS, layout: { before: ['logo', 'letterhead'], after: ['stamp', 'signature'] } })
    expect(html.match(/<img /g)?.length).toBe(4)
  })

  it('the document carries a CSP that allows no script, no network and no remote image', () => {
    const { html } = draw('invoice', profile())
    expect(html).toContain(`default-src 'none'; img-src data:; style-src 'unsafe-inline'`)
  })
})

describe('the schemas have no way to name a locked block', () => {
  const base = {
    nameAr: 'علامتي',
    nameEn: 'My Brand',
    primaryColour: '#0B5CAD',
    accentColour: '#E8730C',
    textColour: '#1F2933',
    fontFamily: 'sans',
    baseFontPt: 10,
    paper: 'a4',
    headerAlign: 'start',
  }

  it('accepts a normal profile', () => {
    expect(brandProfileUpsert.safeParse(base).success).toBe(true)
  })

  it.each(OPTIONAL_BLOCKS)('accepts the optional block %s in a layout', (block) => {
    expect(brandProfileUpsert.safeParse({ ...base, layouts: { invoice: { before: [block], after: [] } } }).success).toBe(true)
  })

  it.each(LOCKED_BLOCKS.invoice)('refuses the locked block %s in a layout', (block) => {
    expect(brandProfileUpsert.safeParse({ ...base, layouts: { invoice: { before: [block], after: [] } } }).success).toBe(false)
    expect(brandProfileUpsert.safeParse({ ...base, layouts: { invoice: { before: [], after: [block] } } }).success).toBe(false)
  })

  it('refuses a layout for a kind that is not printable, and any field that would carry a legal value', () => {
    expect(brandLayouts.safeParse({ 'zatca-qr': { before: [], after: [] } }).success).toBe(false)
    expect(brandLayouts.safeParse({ sms: { before: [], after: [] } }).success).toBe(false)
    for (const extra of [{ vatNumber: '300000000000003' }, { sellerName: 'x' }, { qr: 'x' }, { lockedBlocks: [] }, { hideZatca: true }]) {
      expect(brandProfileUpsert.safeParse({ ...base, ...extra }).success, JSON.stringify(extra)).toBe(false)
    }
  })

  it('refuses a block placed twice', () => {
    expect(brandLayouts.safeParse({ invoice: { before: ['logo'], after: ['logo'] } }).success).toBe(false)
  })

  it('resolveLayout always returns the contract locked core, and drops what is not an optional block', () => {
    const resolved = resolveLayout('invoice', { before: ['zatca-qr', 'logo'], after: ['totals', 'footer-note', 'logo'] })
    expect(resolved.locked).toEqual([...LOCKED_BLOCKS.invoice])
    expect(resolved.before).toEqual(['logo'])
    expect(resolved.after).toEqual(['footer-note'])
  })

  it('refuses colours too light to read on white paper', () => {
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1)
    for (const field of ['primaryColour', 'textColour', 'accentColour'] as const) {
      const result = brandProfileUpsert.safeParse({ ...base, [field]: '#FEFEFE' })
      expect(result.success, field).toBe(false)
    }
    expect(brandProfileUpsert.safeParse({ ...base, primaryColour: 'blue' }).success).toBe(false)
  })
})
