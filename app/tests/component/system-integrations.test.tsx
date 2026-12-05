import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { SystemIntegrations } from '@/screens/admin/SystemIntegrations'
import { RepositoryError, type IntegrationCenterView } from '@/data/repository'

/** The Integration Center (`/system-integrations`) — D-SystemIntegrations.
 *
 *  The screen renders what the server decided and computes none of it. The
 *  server's own rule (`integrationStatusFor`) has four refusals and one
 *  grant, and this suite pins the three states a reader can actually be in:
 *
 *   - **unconfigured** — nothing on record (`not_connected`);
 *   - **configured with unknown health** — a credential set on record and no
 *     check that observed the provider (`needs_credentials`);
 *   - **observed health** — a check that ran, and said which mode it saw
 *     (`sandbox` / `live`).
 *
 *  The load-bearing case is the fourth: a row restored from a build that *had*
 *  an adapter can still carry a successful health check. The server refuses to
 *  read it as connected (`hasAdapter: false` ⇒ `not_connected`, always), and
 *  this screen must not undo that server decision by printing the stale check
 *  beside "Not connected" — a stale success event must not make an absent
 *  adapter look usable.
 *
 *  Nothing here contacts a provider: the whole list is a payload the server
 *  sent. */

const state = vi.hoisted(() => ({
  list: vi.fn(),
  events: vi.fn(),
  healthCheck: vi.fn(),
  setSync: vi.fn(),
  runSync: vi.fn(),
  saveCredentials: vi.fn(),
  clearCredentials: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => {
  const actual = await original<typeof import('@/data/repository')>()
  return {
    ...actual,
    get integrationCenterApi() {
      return {
        list: state.list,
        events: state.events,
        healthCheck: state.healthCheck,
        setSync: state.setSync,
        runSync: state.runSync,
        saveCredentials: state.saveCredentials,
        clearCredentials: state.clearCredentials,
      }
    },
  }
})

const { SystemIntegrations } = await import('@/screens/admin/SystemIntegrations')

/** One catalog entry as the server presents it. The defaults are the
 *  unconfigured state; each case names the evidence it is standing on. */
function entry(overrides: Partial<IntegrationCenterView> = {}): IntegrationCenterView {
  return {
    providerKey: 'zatca',
    nameEn: 'ZATCA e-invoicing (Fatoora)',
    nameAr: 'الفاتورة الإلكترونية (زاتكا)',
    category: 'government',
    icon: 'Receipt',
    scope: 'tenant',
    status: 'not_connected',
    hasAdapter: true,
    unavailableReason: null,
    credentialKeys: [],
    missingCredentialKeys: [],
    credentialsPresent: false,
    credentialsUpdatedAt: null,
    health: null,
    syncEnabled: false,
    lastSyncAt: null,
    lastSyncOutcome: null,
    ...overrides,
  }
}

/** The three states, each with the evidence the server's rule reads. */
const STATES = [
  /* Unconfigured: nothing on record. */
  entry({
    providerKey: 'unconfigured',
    nameEn: 'Unconfigured provider',
    nameAr: 'مزوّد غير مهيّأ',
    status: 'not_connected',
    credentialKeys: ['client_id'],
    missingCredentialKeys: ['client_id'],
  }),
  /* Configured, health unknown: a credential set on record and no check that
     observed the provider. The server refuses to call this connected. */
  entry({
    providerKey: 'configured',
    nameEn: 'Configured provider',
    nameAr: 'مزوّد مهيّأ',
    status: 'needs_credentials',
    credentialKeys: ['client_id'],
    missingCredentialKeys: [],
    credentialsPresent: true,
    credentialsUpdatedAt: '2026-11-20T08:00:00.000Z',
    health: null,
  }),
  /* Observed health: a check ran and reported the mode it saw. */
  entry({
    providerKey: 'observed',
    nameEn: 'Observed provider',
    nameAr: 'مزوّد تم فحصه',
    status: 'sandbox',
    credentialKeys: ['client_id'],
    missingCredentialKeys: [],
    credentialsPresent: true,
    health: {
      ok: true,
      mode: 'sandbox',
      checkedAt: '2026-11-24T09:00:00.000Z',
      detail: { en: 'The sandbox answered the check.', ar: 'أجابت بيئة الاختبار على الفحص.' },
    },
  }),
]

/** The card the screen drew for one provider. */
const card = async (name: string): Promise<HTMLElement> => {
  const found = (await screen.findByText(name)).closest('[data-provider]')
  if (!(found instanceof HTMLElement)) throw new Error(`expected a card listing ${name}`)
  return found
}

beforeEach(() => {
  setViewportWidth(1280)
  state.list.mockReset().mockResolvedValue({
    integrations: STATES,
    byStatus: { not_connected: 1, needs_credentials: 1, sandbox: 1, live: 0 },
    withAdapter: 3,
  })
  state.events.mockReset().mockResolvedValue({ providerKey: 'observed', events: [] })
  state.healthCheck.mockReset().mockResolvedValue({})
  state.setSync.mockReset().mockResolvedValue({})
  state.runSync.mockReset().mockResolvedValue({})
  state.saveCredentials.mockReset().mockResolvedValue({})
  state.clearCredentials.mockReset().mockResolvedValue({})
})

describe('SystemIntegrations — the three states the server decides', () => {
  it('shows an unconfigured entry as not connected, with what it still needs', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    const row = await card('Unconfigured provider')
    expect(within(row).getByText('Not connected')).toBeInTheDocument()
    expect(within(row).getByText(/Still needed/)).toHaveTextContent('client_id')
    expect(within(row).queryByText('Live')).not.toBeInTheDocument()
  })

  it('shows a configured entry whose health nobody has observed as needing credentials', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    const row = await card('Configured provider')
    expect(within(row).getByText('Needs credentials')).toBeInTheDocument()
    /* No check has observed this provider, and the screen says so rather than
     * reading the stored credential as a working connection. */
    expect(
      within(row).getByText('No connection check has been run for this integration yet.'),
    ).toBeInTheDocument()
    expect(within(row).queryByText('Live')).not.toBeInTheDocument()
  })

  it('shows an observed entry with the check\'s own words and the mode it saw', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    const row = await card('Observed provider')
    expect(within(row).getByText('Sandbox')).toBeInTheDocument()
    expect(within(row).getByText('The sandbox answered the check.')).toBeInTheDocument()
    expect(
      within(row).queryByText('No connection check has been run for this integration yet.'),
    ).not.toBeInTheDocument()
  })

  it('counts each state in the KPI tiles the way the server counted them', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })
    await screen.findByText('Unconfigured provider')

    expect(within(screen.getByRole('group', { name: 'Not connected' })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Needs credentials' })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Sandbox' })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Live' })).getByText('0')).toBeInTheDocument()
  })
})

describe('SystemIntegrations — a stale success event does not make an absent adapter usable', () => {
  beforeEach(() => {
    /* A row restored from a build that had an adapter: a successful check is
     * still on it. The server refuses to read this as connected. */
    state.list.mockResolvedValue({
      integrations: [
        entry({
          providerKey: 'erp_suite',
          nameEn: 'ERP suite',
          nameAr: 'نظام تخطيط الموارد',
          category: 'accounting',
          icon: 'Database',
          status: 'not_connected',
          hasAdapter: false,
          unavailableReason: {
            en: 'No accounting adapter is configured.',
            ar: 'لم تتم تهيئة مهايئ محاسبي.',
          },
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
  })

  it('reads the server\'s word, not the stale check beside it', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    const row = await card('ERP suite')
    expect(within(row).getByText('Not connected')).toBeInTheDocument()
    expect(within(row).queryByText('Live')).not.toBeInTheDocument()
    expect(within(row).queryByText('Sandbox')).not.toBeInTheDocument()
    /* The stale success is not printed as this entry's evidence either. */
    expect(within(row).queryByText('The provider answered the check.')).not.toBeInTheDocument()
    /* The server's own reason for the entry being unusable is shown. */
    expect(within(row).getByText('No accounting adapter is configured.')).toBeInTheDocument()
  })

  it('offers no control that would drive an adapter this build does not ship', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    const row = await card('ERP suite')
    expect(within(row).getByRole('button', { name: 'Check this connection' })).toBeDisabled()
    expect(within(row).getByRole('button', { name: 'Run a sync now' })).toBeDisabled()
  })

  it('records the provider access this build does not have', async () => {
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })
    await screen.findByText('ERP suite')

    const headline = screen.getByText(/Adapters in this build/)
    expect(headline).toHaveTextContent('Adapters in this build: 0 / 1')
    expect(
      screen.getByText(
        /This is a catalog of integrations, not a list of what is available today/,
      ),
    ).toBeInTheDocument()
  })
})

describe('SystemIntegrations — a refusal is explicit, and it is in the reader\'s language', () => {
  const refusal = () =>
    new RepositoryError(
      'external_dependency_unavailable',
      'The OBD scan-tool bridge is not deployed.',
      {
        status: 503,
        messages: {
          en: 'The OBD scan-tool bridge is not deployed in this environment.',
          ar: 'جسر أجهزة فحص OBD غير منشور في هذه البيئة.',
        },
      },
    )

  it('shows the server\'s English refusal rather than swallowing it', async () => {
    state.healthCheck.mockRejectedValue(refusal())
    const user = userEvent.setup()
    renderWithProviders(<SystemIntegrations />, { role: 'owner' })

    await screen.findByText('Observed provider')
    await user.click(
      within(await card('Observed provider')).getByRole('button', { name: 'Check this connection' }),
    )

    expect(
      await screen.findByText('The OBD scan-tool bridge is not deployed in this environment.'),
    ).toBeInTheDocument()
    expect(state.healthCheck).toHaveBeenCalledWith('observed')
  })

  it('shows the server\'s Arabic refusal in an Arabic session', async () => {
    state.healthCheck.mockRejectedValue(refusal())
    const user = userEvent.setup()
    renderWithProviders(<SystemIntegrations />, { role: 'owner', language: 'ar' })

    await screen.findByText('مزوّد تم فحصه')
    await user.click(
      within(await card('مزوّد تم فحصه')).getByRole('button', { name: arabic('Check this connection') }),
    )

    expect(await screen.findByText('جسر أجهزة فحص OBD غير منشور في هذه البيئة.')).toBeInTheDocument()
    expect(
      screen.queryByText('The OBD scan-tool bridge is not deployed in this environment.'),
    ).not.toBeInTheDocument()
  })
})
