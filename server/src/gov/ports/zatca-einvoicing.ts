/** ZATCA e-invoicing (register row G-06), as billing core (C3) reaches it.
 *
 *  The port itself is the existing `ZatcaService` (`server/src/zatca/`):
 *  signing, the hash chain, the durable clearance / reporting queue and the
 *  Fatoora client behind `ZATCA_MODE` (mock in tests, never a guessed
 *  endpoint). This file adds only the explicit refusal billing answers when
 *  the tenant cannot submit — the deployment has no signing key or Fatoora
 *  client, or the org has no active EGS unit — so a submit leaves the invoice
 *  a draft and says why in both languages. Open questions:
 *  `docs/gov-access/zatca-billing-core.md`. */
import { ZATCA_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { GovAccessNotConfigured } from './document-verifier'

export const ZATCA_EINVOICING_INTEGRATION = 'zatca_einvoicing'
export const ZATCA_EINVOICING_DOC = 'docs/gov-access/zatca-billing-core.md'
export const ZATCA_EINVOICING_PORT = 'ZatcaService'

export function zatcaNotConfigured(): GovAccessNotConfigured {
  return new GovAccessNotConfigured({
    integration: ZATCA_EINVOICING_INTEGRATION,
    doc: ZATCA_EINVOICING_DOC,
    port: ZATCA_EINVOICING_PORT,
    messageEn: ZATCA_NOT_CONFIGURED_MESSAGE.en,
    messageAr: ZATCA_NOT_CONFIGURED_MESSAGE.ar,
  })
}
