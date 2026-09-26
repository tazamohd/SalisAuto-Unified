/** The pure rules pack AH2 put in `@salis/contract`, tested without a
 *  database: the template placeholder allowlist and renderer, the document
 *  signature sniffer, the royalty arithmetic and the time-zone check. Each is
 *  shared by the browser and the server, so a regression here is a regression
 *  on both sides at once.
 */
import { describe, expect, it } from 'vitest'
import {
  checkTemplatePlaceholders,
  isValidTimeZone,
  renderTemplate,
  royaltyDueHalalas,
  sniffDocumentType,
  TEMPLATE_PLACEHOLDERS,
  TEMPLATE_SAMPLE_VALUES,
  templateCreate,
  templateProblem,
} from '@salis/contract'

describe('template placeholders', () => {
  it('sorts names into used, unknown and malformed against the kind allowlist', () => {
    const check = checkTemplatePlaceholders('sms', 'Hi {{customer.name}} {{ vehicle.plate }} {{invoice.vat}} {{customer.name}}')
    expect(check.used).toEqual(['customer.name', 'vehicle.plate', 'invoice.vat'])
    expect(check.unknown).toEqual(['invoice.vat'])
    expect(check.malformed).toEqual([])
  })

  it('reports brace pairs that are not names, and unmatched braces', () => {
    expect(checkTemplatePlaceholders('email', '{{Customer Name}}').malformed).toEqual(['{{Customer Name}}'])
    expect(checkTemplatePlaceholders('email', '{{ }}').malformed).toEqual(['{{ }}'])
    expect(checkTemplatePlaceholders('email', 'Hi {{customer.name}').malformed).toEqual(['{{'])
    expect(checkTemplatePlaceholders('email', 'Hi customer.name}}').malformed).toEqual(['}}'])
  })

  it('names the first problem as a sentence, or null for a clean text', () => {
    expect(templateProblem('invoice', 'VAT {{invoice.vat}}')).toBeNull()
    expect(templateProblem('sms', 'VAT {{invoice.vat}}')).toContain('invoice.vat')
    expect(templateProblem('sms', 'plain text, no placeholders')).toBeNull()
  })

  it('has a labelled sample value, in both languages, for every allowlisted name', () => {
    const names = new Set(Object.values(TEMPLATE_PLACEHOLDERS).flat())
    for (const name of names) {
      expect(TEMPLATE_SAMPLE_VALUES.en[name], name).toMatch(/^\[Sample\] /)
      expect(TEMPLATE_SAMPLE_VALUES.ar[name], name).toMatch(/^\[مثال\] /)
    }
  })

  it('renders known names and leaves a name with no value as written', () => {
    expect(renderTemplate('A {{ x }} B {{y}}', { x: '1' })).toBe('A 1 B {{y}}')
  })

  it('refuses at the contract what the server refuses', () => {
    expect(templateCreate.safeParse({ name: 'n', kind: 'sms', locale: 'en', body: '{{invoice.vat}}' }).success).toBe(false)
    expect(templateCreate.safeParse({ name: 'n', kind: 'sms', locale: 'en', body: 'x', subject: 'y' }).success).toBe(false)
    expect(templateCreate.safeParse({ name: 'n', kind: 'email', locale: 'ar', body: 'x', subject: '{{invoice.number}}' }).success).toBe(true)
  })
})

describe('document signatures', () => {
  const bytes = (...values: number[]) => Uint8Array.from(values)
  it('recognises the four accepted types by their magic bytes', () => {
    expect(sniffDocumentType(new TextEncoder().encode('%PDF-1.4'))).toBe('application/pdf')
    expect(sniffDocumentType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
    expect(sniffDocumentType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(sniffDocumentType(new TextEncoder().encode('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('image/webp')
  })

  it('refuses everything else, including a ZIP and a truncated header', () => {
    expect(sniffDocumentType(bytes(0x50, 0x4b, 0x03, 0x04))).toBeNull()
    expect(sniffDocumentType(new TextEncoder().encode('MZ'))).toBeNull()
    expect(sniffDocumentType(new TextEncoder().encode('%PD'))).toBeNull()
    expect(sniffDocumentType(new TextEncoder().encode('RIFF\u0000\u0000\u0000\u0000WAVE'))).toBeNull()
    expect(sniffDocumentType(new Uint8Array(0))).toBeNull()
  })
})

describe('royalty arithmetic', () => {
  it('is integer halalas, floored, and zero for no revenue or no rate', () => {
    expect(royaltyDueHalalas(100_000, 750)).toBe(7_500)
    expect(royaltyDueHalalas(133_333, 750)).toBe(9_999)
    expect(royaltyDueHalalas(1, 9_999)).toBe(0)
    expect(royaltyDueHalalas(0, 750)).toBe(0)
    expect(royaltyDueHalalas(100_000, 0)).toBe(0)
    expect(royaltyDueHalalas(100_000, 10_000)).toBe(100_000)
  })
})

describe('time zones', () => {
  it('accepts IANA zones the runtime knows and refuses the rest', () => {
    expect(isValidTimeZone('Asia/Riyadh')).toBe(true)
    expect(isValidTimeZone('UTC')).toBe(true)
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false)
    expect(isValidTimeZone('')).toBe(false)
  })
})
