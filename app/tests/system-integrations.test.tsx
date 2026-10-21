import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { arabic } from './helpers/render'

/** `SystemIntegrations` renders only what `GET /diagnostics/integrations`
 *  reports — never the seeded `integrations` collection, whose rows claimed
 *  "connected" for connectors no adapter backed. */
let integrations: () => Promise<unknown> = () => Promise.resolve({ integrations: [] })

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  diagnostics: { integrations: () => integrations() },
}))

const { SystemIntegrations } = await import('@/screens/admin/SystemIntegrations')

const status = (over: Record<string, unknown>) => ({
  id: 'obd',
  configured: false,
  requires: ['OBD_BRIDGE_URL'],
  state: 'unconfigured: device commands refuse with 503 until a bridge is deployed',
  dependency: 'on-prem OBD bridge service',
  ...over,
})

describe('SystemIntegrations', () => {
  it('shows unconfigured, mock and live states honestly, and never "connected"', async () => {
    integrations = () => Promise.resolve({
      integrations: [
        status({}),
        status({ id: 'push', configured: false, requires: [], state: 'mock transport: records only' }),
        status({ id: 'payments', configured: true, requires: ['MOYASAR_SECRET_KEY'], state: 'live: moyasar' }),
      ],
    })
    renderScreen(SystemIntegrations, { role: 'owner' })
    expect(await screen.findByText('OBD bridge')).toBeInTheDocument()
    expect(screen.getByText('Unconfigured')).toBeInTheDocument()
    expect(screen.getByText('Mock')).toBeInTheDocument()
    expect(screen.getByText('Live')).toBeInTheDocument()
    expect(screen.getByText('OBD_BRIDGE_URL')).toBeInTheDocument()
    expect(screen.queryByText(/connected/i)).toBeNull()
  })

  it('renders the Arabic copy', async () => {
    integrations = () => Promise.resolve({ integrations: [status({})] })
    renderScreen(SystemIntegrations, { role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic('OBD bridge'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Unconfigured'))).toBeInTheDocument()
  })

  it('shows the empty state when the server reports no adapters', async () => {
    integrations = () => Promise.resolve({ integrations: [] })
    renderScreen(SystemIntegrations, { role: 'owner' })
    expect(await screen.findByText('No integrations found')).toBeInTheDocument()
  })

  /* The screen labels adapters from its own vocabulary, so the two lists can
   * drift: the server sends an id the screen does not know and the row falls
   * back to the raw id — "otp_sms" in Latin script, untranslated in Arabic,
   * where the whole screen is Arabic. The ids below are the ones
   * `GET /diagnostics/integrations` actually returns:
   *   server/src/routes/obd.ts          → obd, otp_sms, messaging, push
   *   server/src/app.ts (extraStatuses) → payments, email, storage
   * A new adapter therefore has to be named here in the same change, and this
   * case fails until it is. */
  const SERVER_IDS: ReadonlyArray<[string, string]> = [
    ['obd', 'OBD bridge'],
    ['otp_sms', 'One-time codes (OTP)'],
    ['messaging', 'SMS / WhatsApp messaging'],
    ['push', 'Push notifications'],
    ['payments', 'Payment gateway'],
    ['email', 'Email'],
    ['storage', 'Media storage'],
  ]

  it('names every adapter the server reports, and shows no raw id', async () => {
    integrations = () =>
      Promise.resolve({
        integrations: SERVER_IDS.map(([id]) => status({ id })),
      })
    renderScreen(SystemIntegrations, { role: 'owner' })

    for (const [, label] of SERVER_IDS) {
      expect(await screen.findByText(label), label).toBeInTheDocument()
    }
    // The id itself is not a label: a row that falls back to it is a row the
    // screen cannot name.
    for (const [id] of SERVER_IDS) {
      expect(screen.queryByText(id), id).not.toBeInTheDocument()
    }
  })

  it('names every adapter in Arabic too', async () => {
    integrations = () =>
      Promise.resolve({
        integrations: SERVER_IDS.map(([id]) => status({ id })),
      })
    renderScreen(SystemIntegrations, { role: 'owner', language: 'ar' })

    for (const [, label] of SERVER_IDS) {
      expect(await screen.findByText(arabic(label)), label).toBeInTheDocument()
    }
  })

  it('shows the loading state, then an error with a retry', async () => {
    integrations = () => Promise.reject(new Error('boom'))
    renderScreen(SystemIntegrations, { role: 'owner' })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
  })
})
