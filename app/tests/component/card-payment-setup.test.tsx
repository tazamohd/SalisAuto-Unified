import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { SystemIntegrations } from '@/screens/admin/SystemIntegrations'
import type { CardPaymentsSetupView, IntegrationCenterView } from '@/data/repository'

/** Card payment in the Integration Center: the owner connects the workshop's own
 *  Moyasar account; everyone else reads the status. */

const state = vi.hoisted(() => ({
  list: vi.fn(),
  events: vi.fn(),
  cardPayments: vi.fn(),
  setCardPayments: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => ({
  ...(await original<typeof import('@/data/repository')>()),
  get integrationCenterApi() {
    return state
  },
}))

const card: IntegrationCenterView = {
  providerKey: 'card_gateway',
  nameEn: 'Card payment gateway',
  nameAr: 'بوابة الدفع بالبطاقات',
  category: 'payments',
  icon: 'CreditCard',
  scope: 'tenant',
  status: 'needs_credentials',
  hasAdapter: true,
  unavailableReason: null,
  credentialKeys: ['MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY', 'MOYASAR_WEBHOOK_SECRET'],
  missingCredentialKeys: [],
  credentialsPresent: true,
  credentialsUpdatedAt: null,
  health: null,
  syncEnabled: false,
  lastSyncAt: null,
  lastSyncOutcome: null,
}

const setup = (over: Partial<CardPaymentsSetupView> = {}): CardPaymentsSetupView => ({
  canManage: true,
  mock: false,
  enabled: false,
  offered: false,
  testMode: false,
  blockers: [{ code: 'switched_off', message: { en: 'Not turned on yet.', ar: 'لم يُفعّل بعد.' } }],
  webhookPath: '/api/v1/webhooks/payments/moyasar/01JORG',
  verificationCode: null,
  webhookReceivedAt: null,
  ...over,
})

const vatMissing = { code: 'vat_missing', message: { en: 'No VAT number.', ar: 'لا يوجد رقم ضريبي.' } }
const toggle = () => screen.findByRole('switch', { name: 'Turn card payment on or off' })

beforeEach(() => {
  vi.clearAllMocks()
  state.list.mockResolvedValue({
    integrations: [card],
    byStatus: { not_connected: 0, needs_credentials: 1, sandbox: 0, live: 0 },
    withAdapter: 1,
  })
  state.setCardPayments.mockResolvedValue(setup({ enabled: true }))
})

describe('the owner', () => {
  it('sees the webhook address and turns card payment on; there is no sync control', async () => {
    state.cardPayments.mockResolvedValue(setup({ verificationCode: '482913' }))
    renderWithProviders(<SystemIntegrations />)
    expect(await screen.findByText(/\/api\/v1\/webhooks\/payments\/moyasar\/01JORG$/)).toBeInTheDocument()
    expect(screen.getByText('482913')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Run a sync now' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check this connection' })).toBeInTheDocument()
    await userEvent.click(await toggle())
    await waitFor(() => expect(state.setCardPayments).toHaveBeenCalledWith(true))
  })

  it('is told why it cannot be turned on', async () => {
    state.cardPayments.mockResolvedValue(setup({ blockers: [vatMissing] }))
    renderWithProviders(<SystemIntegrations />)
    expect(await screen.findByText('No VAT number.')).toBeInTheDocument()
    expect(await toggle()).toBeDisabled()
  })

  it('reads it in Arabic', async () => {
    state.cardPayments.mockResolvedValue(setup({ blockers: [vatMissing] }))
    renderWithProviders(<SystemIntegrations />, { language: 'ar' })
    expect(await screen.findByText('لا يوجد رقم ضريبي.')).toBeInTheDocument()
    expect(screen.getByText(arabic('Webhook address to add in Moyasar'))).toBeInTheDocument()
  })
})

it('shows anyone else the status only', async () => {
  state.cardPayments.mockResolvedValue(setup({ canManage: false, offered: true, enabled: true, blockers: [] }))
  renderWithProviders(<SystemIntegrations />)
  expect(await screen.findByText('Customers can pay by card')).toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Turn card payment on or off' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save these credentials' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Check this connection' })).not.toBeInTheDocument()
  expect(screen.queryByText(/webhooks\/payments/)).not.toBeInTheDocument()
})
