import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { AccountingIntegration } from '@/screens/accounting/AccountingIntegration'
import type { IntegrationCenterView } from '@/data/repository'

const { list } = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('@/data/repository', async (original) => ({
  ...await original<typeof import('@/data/repository')>(),
  integrationCenterApi: { list },
}))

function connector(overrides: Partial<IntegrationCenterView> = {}): IntegrationCenterView {
  return {
    providerKey: 'erp_suite', nameEn: 'ERP suite', nameAr: 'نظام تخطيط الموارد',
    category: 'accounting', icon: 'Database', scope: 'tenant', status: 'not_connected',
    hasAdapter: false,
    unavailableReason: { en: 'No accounting adapter is configured.', ar: 'لم تتم تهيئة مهايئ محاسبي.' },
    credentialKeys: [], missingCredentialKeys: [], credentialsPresent: false,
    credentialsUpdatedAt: null, health: null, syncEnabled: false,
    lastSyncAt: null, lastSyncOutcome: null, ...overrides,
  }
}

beforeEach(() => {
  setViewportWidth(1280)
  list.mockReset().mockResolvedValue({
    integrations: [connector(), connector({ providerKey: 'other', category: 'government', nameEn: 'Not accounting' })],
    byStatus: { not_connected: 2, needs_credentials: 0, sandbox: 0, live: 0 }, withAdapter: 0,
  })
})

describe('Accounting Integration uses server capability evidence, not a seeded ERP status', () => {
  it('renders the authoritative catalog, explicit unconfigured reason, and no connect or sync action', async () => {
    renderScreen(AccountingIntegration, { role: 'owner' })
    expect(await screen.findByText('ERP suite')).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(1)
    expect(screen.getByText('No accounting adapter is configured.')).toBeInTheDocument()
    expect(screen.getByText(/Select a provider and obtain authorized access/)).toBeInTheDocument()
    expect(screen.queryByText('Not accounting')).not.toBeInTheDocument()
    expect(screen.queryByText('QuickBooks')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /connect|sync/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Live$/)).not.toBeInTheDocument()
  })

  it.each([320, 390])('keeps the unconfigured reason in Arabic on a %ipx mobile viewport', async (width) => {
    setViewportWidth(width)
    renderScreen(AccountingIntegration, { role: 'owner', language: 'ar' })
    expect(await screen.findByText('نظام تخطيط الموارد')).toBeInTheDocument()
    expect(screen.getByText('لم تتم تهيئة مهايئ محاسبي.')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.queryByText('No accounting adapter is configured.')).not.toBeInTheDocument()
  })

  it('shows loading rather than an invented unconfigured catalog', async () => {
    list.mockReturnValue(new Promise(() => {}))
    renderScreen(AccountingIntegration, { role: 'owner' })
    expect(await screen.findByText('Loading integrations...')).toBeInTheDocument()
    expect(screen.queryByText('ERP suite')).not.toBeInTheDocument()
  })

  it('offers keyboard-operable retry after a read failure', async () => {
    list.mockRejectedValueOnce(new Error('Service unavailable'))
    renderScreen(AccountingIntegration, { role: 'owner' })
    const retry = await screen.findByRole('button', { name: /retry|try again/i })
    retry.focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('ERP suite')).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('preserves the explicit unconfigured explanation for an empty accounting catalog', async () => {
    list.mockResolvedValue({ integrations: [], byStatus: {}, withAdapter: 0 })
    renderScreen(AccountingIntegration, { role: 'owner' })
    expect(await screen.findByText('No integrations found')).toBeInTheDocument()
    expect(screen.getByText(/Select a provider and obtain authorized access/)).toBeInTheDocument()
    expect(screen.queryByText('QuickBooks')).not.toBeInTheDocument()
  })

  it('does not read a stale successful check on an entry with no adapter as a connection', async () => {
    /* A row restored from a build that had an accounting adapter can still
     * carry a successful check. The server refuses to call it connected
     * (hasAdapter: false ⇒ not_connected, always), and the screen must not
     * print the stale check beside "Not connected" as if it were one. */
    list.mockResolvedValue({
      integrations: [
        connector({
          health: {
            ok: true,
            mode: 'live',
            checkedAt: '2026-11-20T10:00:00.000Z',
            detail: { en: 'The provider answered the check.', ar: 'أجاب المزوّد عن الفحص.' },
          },
        }),
      ],
      byStatus: { not_connected: 1, needs_credentials: 0, sandbox: 0, live: 0 },
      withAdapter: 0,
    })
    renderScreen(AccountingIntegration, { role: 'owner' })

    expect(await screen.findByText('ERP suite')).toBeInTheDocument()
    expect(screen.queryByText('Live')).not.toBeInTheDocument()
    expect(screen.queryByText('The provider answered the check.')).not.toBeInTheDocument()
    expect(screen.getByText('No accounting adapter is configured.')).toBeInTheDocument()
  })
})
