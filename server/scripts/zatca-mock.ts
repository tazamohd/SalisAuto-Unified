/** Runs the local Fatoora mock (`src/zatca/mock/fatoora.ts`) for development.
 *
 *      npm run zatca:mock                 listens on 127.0.0.1:7443
 *      ZATCA_MOCK_PORT=9000 npm run zatca:mock
 *
 *  Then start the API with ZATCA_MODE=mock and ZATCA_API_BASE set to the URL
 *  this prints. The mock's CA key lives in memory: restarting the mock
 *  invalidates every CSID it issued, so re-onboard after a restart. It is a
 *  development tool; nothing it issues is trusted anywhere else. */
import { MockFatoora } from '../src/zatca/mock/fatoora'

const port = Number(process.env.ZATCA_MOCK_PORT ?? 7443)
const mock = new MockFatoora()
const base = await mock.start(port)
console.log(`Fatoora mock listening. Set ZATCA_MODE=mock ZATCA_API_BASE=${base}`)
console.log('Any six-digit OTP except 000000 is accepted at /compliance.')

const stop = async () => {
  await mock.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
