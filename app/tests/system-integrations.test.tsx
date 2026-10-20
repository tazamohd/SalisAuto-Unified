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

  it('shows the loading state, then an error with a retry', async () => {
    integrations = () => Promise.reject(new Error('boom'))
    renderScreen(SystemIntegrations, { role: 'owner' })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
  })
})
