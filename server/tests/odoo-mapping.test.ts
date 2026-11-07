/** The pure mapping the Odoo sync sends — money conversion, idempotency refs,
 *  the draft payload and the reconciliation narration. Pure functions, no
 *  server and no fake: this file is the arithmetic's proof.
 */
import { describe, expect, it } from 'vitest'
import {
  halalasToSar,
  invoicePayload,
  narrationFor,
  odooInvoiceRef,
  odooPartnerRef,
  partnerPayload,
  type ExportableInvoice,
} from '../src/integrations/odoo/mapping'

const INVOICE: ExportableInvoice = {
  id: '01JTESTINVOICE0000000000',
  code: 'INV-000123',
  customerId: '01JTESTCUSTOMER000000000',
  customerName: 'ورشة الاختبار',
  issuedAt: '2026-10-30T09:15:00.000Z',
  subtotalHalalas: 35_000,
  taxHalalas: 5_250,
  discountHalalas: 0,
  totalHalalas: 40_250,
}

describe('money', () => {
  it('converts integer halalas to a two-place SAR number exactly', () => {
    expect(halalasToSar(35_000)).toBe(350)
    expect(halalasToSar(5_250)).toBe(52.5)
    expect(halalasToSar(1)).toBe(0.01)
    expect(halalasToSar(0)).toBe(0)
  })
})

describe('idempotency refs', () => {
  it('derives the move ref from the invoice code, which is unique per org', () => {
    expect(odooInvoiceRef('INV-000123')).toBe('SALIS INV-000123')
  })

  it('derives the partner ref from the customer id', () => {
    expect(odooPartnerRef('01JTESTCUSTOMER000000000')).toBe('salis:01JTESTCUSTOMER000000000')
  })
})

describe('the partner payload', () => {
  it('carries name, ref and only the contact fields that exist', () => {
    expect(partnerPayload({ customerId: 'c1', name: 'عميل', phone: '+9665…', email: null })).toEqual({
      name: 'عميل',
      ref: 'salis:c1',
      phone: '+9665…',
    })
  })
})

describe('the draft invoice payload', () => {
  const lines = [
    { description: 'Oil filter', descriptionAr: 'فلتر زيت', qty: 2, unitPriceHalalas: 2_500, sort: 1 },
    { description: 'Labour', descriptionAr: null, qty: 1.5, unitPriceHalalas: 20_000, sort: 0 },
  ]

  it('is an out_invoice with the ref, the date and the lines in sort order', () => {
    const payload = invoicePayload(INVOICE, lines, 42)
    expect(payload.move_type).toBe('out_invoice')
    expect(payload.partner_id).toBe(42)
    expect(payload.ref).toBe('SALIS INV-000123')
    expect(payload.invoice_date).toBe('2026-10-30')
    const invoiceLines = payload.invoice_line_ids as Array<[number, number, Record<string, unknown>]>
    expect(invoiceLines).toHaveLength(2)
    /* Sorted by `sort`, so labour (sort 0) first, and halalas became SAR. */
    expect(invoiceLines[0]?.[2]).toEqual({ name: 'Labour', quantity: 1.5, price_unit: 200 })
    expect(invoiceLines[1]?.[2]).toEqual({ name: 'Oil filter / فلتر زيت', quantity: 2, price_unit: 25 })
  })

  it('sets no tax on any line — the tenant’s own Odoo chart decides VAT', () => {
    const payload = invoicePayload(INVOICE, lines, 42)
    for (const [, , line] of payload.invoice_line_ids as Array<[number, number, Record<string, unknown>]>) {
      expect('tax_ids' in line).toBe(false)
    }
  })

  it('exports a document-level discount as its own negative line, so the amounts carry it', () => {
    const discounted = { ...INVOICE, discountHalalas: 5_000 }
    const payload = invoicePayload(discounted, lines, 42)
    const exported = payload.invoice_line_ids as Array<[number, number, { name: string; quantity: number; price_unit: number }]>
    expect(exported).toHaveLength(3)
    const allowance = exported[2]?.[2]
    expect(allowance).toEqual({
      name: 'Document-level discount / خصم على مستوى الفاتورة',
      quantity: 1,
      price_unit: -50,
    })
    /* The lines now sum to the discounted net the narration states. */
    const untaxed = exported.reduce((sum, [, , line]) => sum + line.quantity * line.price_unit, 0)
    expect(untaxed).toBe(300)
    /* And an undiscounted invoice gets no allowance line at all. */
    expect((invoicePayload(INVOICE, lines, 42).invoice_line_ids as unknown[]).length).toBe(2)
  })
})

describe('the narration', () => {
  it('carries SALIS’s own net, VAT and gross, in both languages, and says the draft must be reviewed', () => {
    const narration = narrationFor(INVOICE)
    expect(narration).toContain('INV-000123')
    expect(narration).toContain('350.00')
    expect(narration).toContain('52.50')
    expect(narration).toContain('402.50')
    expect(narration).toContain('draft for review')
    expect(narration).toContain('مسودة للمراجعة')
  })

  it('nets a document-level discount out of the subtotal it reports', () => {
    const discounted = { ...INVOICE, discountHalalas: 5_000 }
    expect(narrationFor(discounted)).toContain('net 300.00 SAR')
  })
})
