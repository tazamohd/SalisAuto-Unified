/** Pure mapping from SALIS AUTO's own records to the payloads the Odoo sync
 *  sends — pure so the arithmetic is testable without a database or a server.
 *
 *  Two decisions are made here and documented in `docs/integrations/odoo.md`:
 *
 *  - **Everything lands in Odoo as a draft.** The exported invoice is created
 *    as a draft customer invoice (`account.move` of type `out_invoice`, which
 *    Odoo creates in draft state) for an accountant to review and post. SALIS
 *    AUTO's statutory document is the ZATCA-signed invoice (register row
 *    G-06); the Odoo copy is bookkeeping, never a second tax document.
 *  - **No tax line is fabricated.** Line prices are sent **net of VAT**
 *    (SALIS stores net unit prices and computes VAT at the document level),
 *    and no `tax_ids` are set — which taxes apply in the tenant's Odoo chart
 *    of accounts is that chart's configuration, not something this side can
 *    assert. The narration carries SALIS's own subtotal, VAT and gross so the
 *    reviewing accountant can reconcile to the signed document.
 */

/** The slice of an invoice the export reads. Matches the columns the sync
 *  selects — integer halalas, ISO dates. */
export interface ExportableInvoice {
  id: string
  code: string
  customerId: string | null
  customerName: string
  issuedAt: string
  subtotalHalalas: number
  taxHalalas: number
  discountHalalas: number
  totalHalalas: number
}

export interface ExportableInvoiceLine {
  description: string
  descriptionAr: string | null
  qty: number
  unitPriceHalalas: number
  sort: number
}

/** Halalas → a SAR decimal with exactly two places, as a number. Odoo stores
 *  monetary fields as floats rounded to the currency's precision; two-place
 *  division of an integer is exact in binary for the comparison Odoo makes. */
export function halalasToSar(halalas: number): number {
  return Math.round(halalas) / 100
}

/** The `ref` an exported invoice carries in Odoo, and the key idempotency
 *  searches on. The SALIS invoice code is already unique per organization. */
export function odooInvoiceRef(invoiceCode: string): string {
  return `SALIS ${invoiceCode}`
}

/** The `ref` a SALIS customer carries on their Odoo partner row, so a repeat
 *  export finds the same partner instead of minting one per invoice. */
export function odooPartnerRef(customerId: string): string {
  return `salis:${customerId}`
}

/** The partner payload for a customer the export has not seen in Odoo yet. */
export function partnerPayload(input: { customerId: string; name: string; phone?: string | null; email?: string | null }): Record<string, unknown> {
  return {
    name: input.name,
    ref: odooPartnerRef(input.customerId),
    ...(input.phone ? { phone: input.phone } : {}),
    ...(input.email ? { email: input.email } : {}),
  }
}

/** The draft customer-invoice payload for one issued SALIS invoice. */
export function invoicePayload(
  invoice: ExportableInvoice,
  lines: readonly ExportableInvoiceLine[],
  partnerId: number,
): Record<string, unknown> {
  const ordered = [...lines].sort((a, b) => a.sort - b.sort)
  const exported: Array<[number, number, { name: string; quantity: number; price_unit: number }]> = ordered.map(
    (line) => [
      0,
      0,
      {
        name: line.descriptionAr ? `${line.description} / ${line.descriptionAr}` : line.description,
        quantity: line.qty,
        price_unit: halalasToSar(line.unitPriceHalalas),
      },
    ],
  )
  /* A document-level discount is part of what the invoice *charges*, so it
   * has to land in the exported amounts, not only in the narration: a draft
   * whose lines sum to the undiscounted subtotal can never reconcile to the
   * signed document, whatever VAT the chart applies. Exported the way SALIS
   * stores it — one document-level allowance — as one negative line. */
  if (invoice.discountHalalas > 0) {
    exported.push([
      0,
      0,
      {
        name: 'Document-level discount / خصم على مستوى الفاتورة',
        quantity: 1,
        price_unit: -halalasToSar(invoice.discountHalalas),
      },
    ])
  }
  return {
    move_type: 'out_invoice',
    partner_id: partnerId,
    ref: odooInvoiceRef(invoice.code),
    invoice_date: invoice.issuedAt.slice(0, 10),
    narration: narrationFor(invoice),
    invoice_line_ids: exported,
  }
}

/** What the reviewing accountant reads on the draft: SALIS's own document
 *  totals, in both languages, so the draft can be reconciled to the signed
 *  invoice before it is posted. */
export function narrationFor(invoice: ExportableInvoice): string {
  const net = halalasToSar(invoice.subtotalHalalas - invoice.discountHalalas).toFixed(2)
  const vat = halalasToSar(invoice.taxHalalas).toFixed(2)
  const gross = halalasToSar(invoice.totalHalalas).toFixed(2)
  return [
    `Exported from SALIS AUTO as a draft for review. Source invoice ${invoice.code}: net ${net} SAR, VAT ${vat} SAR, total ${gross} SAR. Taxes are not set on the lines — apply this company's own VAT configuration and reconcile to the ZATCA-signed document before posting.`,
    `صُدّرت من SALIS AUTO كمسودة للمراجعة. الفاتورة المصدر ${invoice.code}: الصافي ${net} ر.س، الضريبة ${vat} ر.س، الإجمالي ${gross} ر.س. لم تُحدَّد الضرائب على البنود — طبّق إعدادات ضريبة القيمة المضافة لهذه الشركة وطابِق المسودة مع المستند الموقّع لدى زاتكا قبل الترحيل.`,
  ].join('\n')
}
