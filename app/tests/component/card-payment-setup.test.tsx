import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RepositoryError } from '@/data/repository'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { SystemIntegrations } from '@/screens/admin/SystemIntegrations'
import type { CardAccountsSetup, CardAccountView, IntegrationCenterView } from '@/data/repository'

/** Card payment in the Integration Center: the owner adds the workshop's Moyasar
 *  accounts and links each branch to one; everyone else reads the status. */

const center = vi.hoisted(() => ({ list: vi.fn(), events: vi.fn() }))
const cards = vi.hoisted(() => ({
  setup: vi.fn(),
  add: vi.fn(),
  rename: vi.fn(),
  replaceKeys: vi.fn(),
  check: vi.fn(),
  setEnabled: vi.fn(),
  setClosed: vi.fn(),
  remove: vi.fn(),
  linkBranch: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => ({
  ...(await original<typeof import('@/data/repository')>()),
  integrationCenterApi: center,
  cardAccountsApi: cards,
}))

const row: IntegrationCenterView = {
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

const account = (over: Partial<CardAccountView> = {}): CardAccountView => ({
  id: 'ACC1',
  name: 'Olaya bank',
  enabled: false,
  closed: false,
  ready: false,
  testMode: false,
  blockers: [{ code: 'switched_off', message: { en: 'Not turned on yet.', ar: 'لم يُفعّل بعد.' } }],
  webhookPath: '/api/v1/webhooks/payments/moyasar/01JORG/ACC1',
  verificationCode: null,
  webhookReceivedAt: null,
  keysUpdatedAt: null,
  lastCheck: null,
  hasPayments: false,
  ...over,
})
const setup = (over: Partial<CardAccountsSetup> = {}): CardAccountsSetup => ({
  canManage: true,
  mock: false,
  accounts: [account(), account({ id: 'ACC2', name: 'Malaz bank', ready: true, enabled: true, blockers: [] })],
  branches: [
    { id: 'B1', name: 'Olaya', nameAr: 'العليا', accountId: null, takesCards: false },
    { id: 'B2', name: 'Malaz', nameAr: 'الملز', accountId: 'ACC2', takesCards: true },
  ],
  ...over,
})
const vatMissing = { code: 'vat_missing', message: { en: 'No VAT number.', ar: 'لا يوجد رقم ضريبي.' } }
const panel = async (name: string) => within(await screen.findByRole('region', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  center.list.mockResolvedValue({
    integrations: [row],
    byStatus: { not_connected: 0, needs_credentials: 1, sandbox: 0, live: 0 },
    withAdapter: 1,
  })
  cards.setup.mockResolvedValue(setup())
  for (const write of ['add', 'replaceKeys', 'setEnabled', 'setClosed', 'remove', 'linkBranch', 'check', 'rename'] as const) {
    cards[write].mockResolvedValue(setup())
  }
})

describe('the owner', () => {
  it('sees each account’s own address and code, and turns that account on', async () => {
    cards.setup.mockResolvedValue(setup({ accounts: [account({ verificationCode: '482913' })] }))
    renderWithProviders(<SystemIntegrations />)
    const olaya = await panel('Olaya bank')
    expect(olaya.getByText(/\/moyasar\/01JORG\/ACC1$/)).toBeInTheDocument()
    expect(olaya.getByText('482913')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Run a sync now' })).not.toBeInTheDocument()
    await userEvent.click(olaya.getByRole('switch', { name: 'Turn card payment on or off: Olaya bank' }))
    await waitFor(() => expect(cards.setEnabled).toHaveBeenCalledWith('ACC1', true))
  })

  it('is told the one-company rule, and why an account cannot be turned on', async () => {
    cards.setup.mockResolvedValue(setup({ accounts: [account({ blockers: [vatMissing] })] }))
    renderWithProviders(<SystemIntegrations />)
    const olaya = await panel('Olaya bank')
    expect(olaya.getByText('No VAT number.')).toBeInTheDocument()
    expect(olaya.getByRole('switch')).toBeDisabled()
    expect(screen.getByText(/A branch owned by another company is set up as its own workshop/)).toBeInTheDocument()
  })

  it('adds an account once every field is filled, and the keys leave the page', async () => {
    renderWithProviders(<SystemIntegrations />)
    await userEvent.click(await screen.findByRole('button', { name: 'Add a Moyasar account' }))
    const save = screen.getByRole('button', { name: 'Add account' })
    await userEvent.type(screen.getByLabelText('Account name'), 'New bank')
    await userEvent.type(screen.getByLabelText('MOYASAR_SECRET_KEY'), 'sk')
    await userEvent.type(screen.getByLabelText('MOYASAR_PUBLISHABLE_KEY'), 'pk')
    expect(save).toBeDisabled()
    await userEvent.type(screen.getByLabelText('MOYASAR_WEBHOOK_SECRET'), 'wh')
    await userEvent.click(save)
    await waitFor(() =>
      expect(cards.add).toHaveBeenCalledWith('New bank', {
        MOYASAR_SECRET_KEY: 'sk',
        MOYASAR_PUBLISHABLE_KEY: 'pk',
        MOYASAR_WEBHOOK_SECRET: 'wh',
      }),
    )
    await waitFor(() => expect(screen.queryByLabelText('MOYASAR_SECRET_KEY')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Add a Moyasar account' })).toHaveFocus()
  })

  it('keeps what was typed and marks the field when the save is refused and the page cannot be read again', async () => {
    renderWithProviders(<SystemIntegrations />)
    const olaya = await panel('Olaya bank')
    cards.setup.mockRejectedValue(new RepositoryError('network', 'offline'))
    cards.replaceKeys.mockRejectedValue(
      new RepositoryError('business_rule_violated', 'refused', {
        field: 'MOYASAR_SECRET_KEY',
        messages: { en: 'Use live keys.', ar: 'استخدم المفاتيح الفعلية.' },
      }),
    )
    await userEvent.click(olaya.getByRole('button', { name: 'Replace keys' }))
    expect(olaya.getByLabelText('MOYASAR_SECRET_KEY')).toHaveFocus()
    for (const field of ['MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY', 'MOYASAR_WEBHOOK_SECRET']) {
      await userEvent.type(olaya.getByLabelText(field), 'typed')
    }
    await userEvent.click(olaya.getByRole('button', { name: 'Save keys' }))
    expect(await olaya.findByText('Use live keys.')).toBeInTheDocument()
    expect(await screen.findByText('Could not read the card payment settings')).toBeInTheDocument()
    expect(olaya.getByLabelText('MOYASAR_SECRET_KEY')).toHaveValue('typed')
    expect(olaya.getByLabelText('MOYASAR_SECRET_KEY')).toBeInvalid()
  })

  it('says so when no verification code has arrived', async () => {
    renderWithProviders(<SystemIntegrations />)
    const olaya = await panel('Olaya bank')
    await userEvent.click(olaya.getByRole('button', { name: 'Show the verification code' }))
    expect(await olaya.findByText(/No code has arrived yet/)).toBeInTheDocument()
  })

  it('links a branch only after confirming', async () => {
    renderWithProviders(<SystemIntegrations />)
    const select = await screen.findByRole('combobox', { name: 'Card account: Olaya' })
    await userEvent.selectOptions(select, 'ACC2')
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(cards.linkBranch).not.toHaveBeenCalled()
    await userEvent.selectOptions(select, 'ACC2')
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Change account' }))
    await waitFor(() => expect(cards.linkBranch).toHaveBeenCalledWith('B1', 'ACC2'))
  })

  it('can close an account that has payments, and not remove it', async () => {
    cards.setup.mockResolvedValue(setup({ accounts: [account({ hasPayments: true })] }))
    renderWithProviders(<SystemIntegrations />)
    const olaya = await panel('Olaya bank')
    expect(olaya.queryByRole('button', { name: 'Remove account' })).not.toBeInTheDocument()
    await userEvent.click(olaya.getByRole('button', { name: 'Close account' }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close account' }))
    await waitFor(() => expect(cards.setClosed).toHaveBeenCalledWith('ACC1', true))
  })

  it('reads it in Arabic', async () => {
    cards.setup.mockResolvedValue(setup({ accounts: [account({ blockers: [vatMissing] })] }))
    renderWithProviders(<SystemIntegrations />, { language: 'ar' })
    expect(await screen.findByText('لا يوجد رقم ضريبي.')).toBeInTheDocument()
    expect(screen.getByText(arabic('Webhook address to add in Moyasar'))).toBeInTheDocument()
    expect(screen.getByText('العليا')).toBeInTheDocument()
  })
})

it('shows anyone else the status only', async () => {
  cards.setup.mockResolvedValue(setup({ canManage: false }))
  renderWithProviders(<SystemIntegrations />)
  expect(await screen.findByText('Customers can pay by card')).toBeInTheDocument()
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add a Moyasar account' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Check connection' })).not.toBeInTheDocument()
  expect(screen.queryByText(/webhooks\/payments/)).not.toBeInTheDocument()
})
