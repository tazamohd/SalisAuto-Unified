/** The `SupplierEInvoiceSubmitter` port (Partner Portals · supplier,
 *  register row PS-1).
 *
 *  A **port** is our own interface, not an authority's. What a supplier's
 *  invoice has to carry to be sent to the tax authority is decided here, so the
 *  day a supplier can be onboarded as an e-invoicing taxpayer the change is one
 *  adapter, not a rewrite of the route or the finance screen.
 *
 *  This is **not** the workshop's ZATCA service (`server/src/zatca/`, register
 *  G-06). That service signs, chains and clears documents for an organization's
 *  own EGS unit, and a supplier partner's home organization has none. Whether a
 *  supplier is onboarded through the same adapter, with its own unit, or
 *  through another channel is a question for the authority and for a human, not
 *  something this repository can answer: it is written down in
 *  `docs/gov-access/supplier-einvoicing.md`.
 *
 *  No adapter is registered. Asking for a submission raises
 *  `GovAccessNotConfigured`, the route turns that into a 503 with the message
 *  in both languages, and no code path returns `cleared` or `reported` without
 *  a source behind it.
 */
import { SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const SUPPLIER_EINVOICE_INTEGRATION = 'supplier_einvoice'
export const SUPPLIER_EINVOICE_DOC = 'docs/gov-access/supplier-einvoicing.md'
export const SUPPLIER_EINVOICE_PORT = 'SupplierEInvoiceSubmitter'

/** What we would submit: one issued invoice, in halalas. */
export interface SupplierEInvoiceRequest {
  invoiceId: string
  invoiceNumber: string
  supplierPartnerId: string
  /** The buyer: the workshop organization the invoice is addressed to. */
  buyerOrgId: string
  issueDate: string
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
}

/** The authority's verdict. An adapter that cannot reach its source throws; it
 *  never returns a made-up verdict. */
export interface SupplierEInvoiceOutcome {
  status: 'cleared' | 'reported' | 'rejected'
  /** The authority's own reference for the answer. */
  providerReference: string
  checkedAt: string
}

export interface SupplierEInvoiceSubmitter {
  submit(request: SupplierEInvoiceRequest): Promise<SupplierEInvoiceOutcome>
}

/** The explicit refusal: nobody has been asked and nothing was invented. */
export function supplierEInvoiceNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: SUPPLIER_EINVOICE_INTEGRATION,
    doc: SUPPLIER_EINVOICE_DOC,
    port: SUPPLIER_EINVOICE_PORT,
    messageEn: SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE.en,
    messageAr: SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE.ar,
  })
}

/** The configured submitter, or the explicit refusal. No adapter exists. */
export function supplierEInvoiceSubmitter(): SupplierEInvoiceSubmitter {
  throw supplierEInvoiceNotConfigured()
}
