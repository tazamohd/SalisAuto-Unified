/** Opt-in: runs the whole Phase-2 pipeline against ZATCA's real Fatoora
 *  sandbox — key, CSR, compliance CSID, the six compliance checks, production
 *  CSID, then one simplified invoice reported and one standard invoice
 *  cleared. It touches no database and prints no secret.
 *
 *  It is never run by CI or by `npm test`: it needs outbound network to
 *  gw-fatoora.zatca.gov.sa and an explicit confirmation.
 *
 *      ZATCA_SANDBOX_CONFIRM=yes npm run zatca:sandbox
 *
 *  Environment:
 *    ZATCA_SANDBOX_ENV   sandbox (default, the developer portal) | simulation
 *    ZATCA_SANDBOX_OTP   the OTP. The developer portal documents a fixed test
 *                        OTP (123345, the default here); `simulation` needs a
 *                        real one from the Fatoora portal — that is the
 *                        human step ([H] in the design doc).
 *    ZATCA_SANDBOX_VAT   the 15-digit VAT number in the CSR (default a
 *                        developer-portal test number)
 *
 *  A caution the design doc repeats (§10.3): the developer portal answers
 *  every CSR with a fixed *test* certificate that does not certify our key,
 *  so it may report signature or certificate warnings that the simulation
 *  environment — which issues a certificate for the CSR's own key — does not.
 *  Read the printed validation messages, not only the pass/fail line. */
import { randomBytes } from 'node:crypto'
import { FATOORA_BASE } from '../src/integrations/config'
import { createFatooraClient } from '../src/zatca/fatoora'
import { buildCsr, certificateFacts, certificateFromToken, generateEgsKeyPair, privateKeyFrom } from '../src/zatca/keys'
import { complianceSamples } from '../src/zatca/samples'
import type { ZatcaSeller } from '../src/zatca/ubl'

if (process.env.ZATCA_SANDBOX_CONFIRM !== 'yes') {
  console.error('Refusing to call the real ZATCA sandbox without ZATCA_SANDBOX_CONFIRM=yes.')
  process.exit(2)
}
const environment = (process.env.ZATCA_SANDBOX_ENV ?? 'sandbox') as 'sandbox' | 'simulation'
if (environment !== 'sandbox' && environment !== 'simulation') {
  console.error('ZATCA_SANDBOX_ENV must be sandbox or simulation — never production from this script.')
  process.exit(2)
}
const otp = process.env.ZATCA_SANDBOX_OTP ?? '123345'
const vat = process.env.ZATCA_SANDBOX_VAT ?? '399999999900003'

const seller: ZatcaSeller = {
  name: 'SalisAuto Sandbox Workshop',
  vatNumber: vat,
  crNumber: '1010010000',
  address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
}

const client = createFatooraClient({ baseUrl: FATOORA_BASE[environment], timeoutMs: 30_000 })
const { privateKeyPem } = generateEgsKeyPair()
const key = privateKeyFrom(privateKeyPem)
const csr = buildCsr(
  {
    commonName: 'SalisAuto-Sandbox-EGS',
    organization: seller.name,
    organizationalUnit: 'Riyadh Main',
    egsSerialNumber: `1-SalisAuto|2-Server|3-${randomBytes(4).toString('hex')}`,
    vatNumber: vat,
    invoiceType: '1100',
    location: 'Riyadh',
    industry: 'Automotive',
    environment,
  },
  key,
)
console.log(`→ ${environment}: ${client.baseUrl}`)
console.log('✓ secp256k1 key and CSR generated (the key never leaves this process)')

const compliance = await client.complianceCsid(csr.fatoora, otp)
const complianceCert = certificateFromToken(compliance.token)
console.log(`✓ compliance CSID issued (request ${compliance.requestId}); certificate issuer: ${certificateFacts(complianceCert).issuerName}`)

const samples = complianceSamples(seller, '1100', { privateKey: key, certificate: complianceCert })
let passed = true
for (const sample of samples) {
  const result = await client.complianceCheck(
    { token: compliance.token, secret: compliance.secret },
    { invoiceHash: sample.signed.invoiceHash, uuid: sample.uuid, xml: sample.signed.xml },
  )
  passed &&= result.outcome === 'accepted'
  console.log(`${result.outcome === 'accepted' ? '✓' : '✗'} compliance ${sample.label}: ${result.status} (HTTP ${result.httpStatus})`)
  for (const w of result.warnings) console.log(`    warning  ${w}`)
  for (const e of result.errors) console.log(`    error    ${e}`)
}
if (!passed) {
  console.error('Compliance checks did not all pass; not requesting a production CSID.')
  process.exit(1)
}

const production = await client.productionCsid({ token: compliance.token, secret: compliance.secret }, compliance.requestId)
console.log(`✓ production CSID issued (request ${production.requestId})`)
console.log('Done. Nothing was stored; the key and secrets are discarded with this process.')
