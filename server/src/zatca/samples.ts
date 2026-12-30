/** The documents an EGS unit submits for ZATCA's compliance checks during
 *  onboarding: for each profile the CSR's invoice-type flag enables
 *  (`1100` = both), a tax invoice, a credit note and a debit note.
 *
 *  They are real signed documents — signed with the *compliance* CSID — but
 *  they are samples: not the org's invoices, not in the org's chain. They
 *  carry their own ICV 1..n and PIH chain from the initial PIH, as a fresh
 *  EGS unit's first documents would. */
import { randomUUID } from 'node:crypto'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { INITIAL_PIH, type ZatcaDocument, type ZatcaDocumentKind, type ZatcaProfile, type ZatcaSeller } from './ubl'
import { signDocument, type EgsSigner, type SignedDocument } from './xades'

const SAMPLE_LINES = [
  { name: 'Engine oil 5W-30 (sample)', qty: 4, unitPriceHalalas: 3_750 },
  { name: 'Oil filter (sample)', qty: 1, unitPriceHalalas: 2_900 },
]

const SAMPLE_BUYER = {
  name: 'Compliance Check Buyer Co',
  vatNumber: '300000000000003',
  address: { street: 'Prince Sultan Street', buildingNumber: '2322', district: 'Al-Murabba', city: 'Riyadh', postalCode: '23333' },
}

export interface ComplianceSample {
  label: string
  profile: ZatcaProfile
  kind: ZatcaDocumentKind
  signed: SignedDocument
  uuid: string
}

export function complianceSamples(seller: ZatcaSeller, invoiceType: string, signer: EgsSigner): ComplianceSample[] {
  const profiles: ZatcaProfile[] = []
  if (invoiceType[0] === '1') profiles.push('standard')
  if (invoiceType[1] === '1') profiles.push('simplified')
  const header = computeInvoiceTotals(SAMPLE_LINES, 0)
  const samples: ComplianceSample[] = []
  let pih = INITIAL_PIH
  let icv = 0
  for (const profile of profiles) {
    /* The invoice of THIS profile — the first document in it — is what the
     * credit note and the debit note correct (BG-3), so its code is held and
     * referenced. It cannot be a constant: the samples share one chain, so
     * the second profile's invoice is not "-0001", and a note that named a
     * document the chain does not contain is refused by the authority. */
    let invoiceCode = ''
    for (const kind of ['invoice', 'credit', 'debit'] as const) {
      icv += 1
      const uuid = randomUUID()
      const prefix = kind === 'invoice' ? 'SME' : kind === 'credit' ? 'SMC' : 'SMD'
      const code = `${prefix}-${profile === 'standard' ? 'S' : 'B'}-${String(icv).padStart(4, '0')}`
      if (kind === 'invoice') invoiceCode = code
      const doc: ZatcaDocument = {
        kind,
        profile,
        code,
        uuid,
        issuedAt: new Date(),
        icv,
        pih,
        seller,
        buyer: profile === 'standard' ? SAMPLE_BUYER : { name: null, vatNumber: null, address: null },
        lines: SAMPLE_LINES,
        header,
        ...(kind === 'invoice'
          ? {}
          : {
              billingReference: { code: invoiceCode, issuedAt: null },
              reason: kind === 'credit' ? 'Returned goods (compliance sample)' : 'Additional charge (compliance sample)',
            }),
      }
      const signed = signDocument(doc, signer)
      samples.push({ label: `${profile} ${kind}`, profile, kind, signed, uuid })
      pih = signed.invoiceHash
    }
  }
  return samples
}
