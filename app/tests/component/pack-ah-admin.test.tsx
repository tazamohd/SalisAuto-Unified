import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Pack AH (BLK-013 wave 2) — the settings editor and organization profile.
 *
 *  Every accessor these screens read is `null` on a fixture build, with no
 *  mock, so the fixture cases prove each screen shows the live-only notice
 *  rather than inventing an organization or a setting.
 *  The live cases mock the accessors to prove the real reads render and the
 *  real writes are called with server-shaped values (halalas, not SAR; a
 *  month number, not a name). */

type Fn = ReturnType<typeof vi.fn>
const live = vi.hoisted(() => ({
  orgDecisionsEditor: null as null | { list: Fn; set: Fn; clear: Fn },
  organizationProfile: null as null | { profile: Fn; saveProfile: Fn },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgDecisionsEditor() { return live.orgDecisionsEditor },
    get organizationProfile() { return live.organizationProfile },
  }
})

beforeEach(() => {
  for (const key of Object.keys(live) as (keyof typeof live)[]) live[key] = null
})

const setting = (over: Record<string, unknown>) => ({
  key: 'kpi.monthlyRevenueTargetHalalas',
  module: 'settings',
  decision: 'D-010',
  description: 'Revenue the ledger should recognise in a month, in halalas.',
  configured: false,
  value: null,
  updatedAt: null,
  version: null,
  editable: true,
  input: { kind: 'integer', min: 0, max: 9007199254740991, unit: 'halalas' },
  ...over,
})

describe('Advanced Settings — the [D] decisions section', () => {
  it('fixture: says it needs the live API rather than showing invented settings', async () => {
    const { OrgDecisionsSection } = await import('@/screens/admin/OrgDecisions')
    renderWithProviders(<OrgDecisionsSection />, { role: 'owner' })
    expect(await screen.findByText('Organization settings need the live API')).toBeInTheDocument()
  })

  it('live: shows each key with its decision id and "Not configured", and saves SAR as halalas', async () => {
    const saved = setting({ configured: true, value: 1_250_050, version: 1, updatedAt: '2026-09-26T10:00:00.000Z' })
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({
        rows: [
          setting({}),
          setting({ key: 'finance.fiscalYearStartMonth', module: 'accounting', decision: 'D-001', editable: false, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } }),
        ],
      }),
      set: vi.fn().mockResolvedValue(saved),
      clear: vi.fn(),
    }
    const user = userEvent.setup()
    const { OrgDecisionsSection } = await import('@/screens/admin/OrgDecisions')
    renderWithProviders(<OrgDecisionsSection />, { role: 'owner' })

    const card = (await screen.findByText('Monthly revenue target')).closest('[data-setting]') as HTMLElement
    expect(within(card).getByText('D-010')).toBeInTheDocument()
    expect(within(card).getAllByText('Not configured').length).toBeGreaterThan(0)

    await user.type(within(card).getByLabelText('Monthly revenue target'), '12500.50')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.orgDecisionsEditor!.set).toHaveBeenCalledWith('kpi.monthlyRevenueTargetHalalas', 1_250_050))

    /* A key governed by a module the role cannot edit is view-only. */
    const fiscal = screen.getByText('Financial year start month').closest('[data-setting]') as HTMLElement
    expect(within(fiscal).getByText(/View only/)).toBeInTheDocument()
    expect(within(fiscal).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('live: a month key is a month picker that stores the month number, and a configured key can be cleared', async () => {
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({
        rows: [setting({ key: 'finance.fiscalYearStartMonth', module: 'accounting', decision: 'D-001', configured: true, value: 7, version: 2, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } })],
      }),
      set: vi.fn().mockResolvedValue({}),
      clear: vi.fn().mockResolvedValue({}),
    }
    const user = userEvent.setup()
    const { OrgDecisionsSection } = await import('@/screens/admin/OrgDecisions')
    renderWithProviders(<OrgDecisionsSection />, { role: 'test' })

    const card = (await screen.findByText('Financial year start month')).closest('[data-setting]') as HTMLElement
    expect(within(card).getByText('July', { selector: 'span' })).toBeInTheDocument()
    await user.selectOptions(within(card).getByLabelText('Financial year start month'), '4')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(live.orgDecisionsEditor!.set).toHaveBeenCalledWith('finance.fiscalYearStartMonth', 4))

    await user.click(within(card).getByRole('button', { name: /Clear to not configured/ }))
    await waitFor(() => expect(live.orgDecisionsEditor!.clear).toHaveBeenCalledWith('finance.fiscalYearStartMonth'))
  })

  it('live: refuses an out-of-range value before sending it', async () => {
    live.orgDecisionsEditor = {
      list: vi.fn().mockResolvedValue({ rows: [setting({ key: 'kpi.collectionRateTargetBps', decision: 'D-013', input: { kind: 'integer', min: 0, max: 10000, unit: 'bps' } })] }),
      set: vi.fn(),
      clear: vi.fn(),
    }
    const user = userEvent.setup()
    const { OrgDecisionsSection } = await import('@/screens/admin/OrgDecisions')
    renderWithProviders(<OrgDecisionsSection />, { role: 'owner' })
    const card = (await screen.findByText('Collection rate target')).closest('[data-setting]') as HTMLElement
    await user.type(within(card).getByLabelText('Collection rate target'), '150')
    await user.click(within(card).getByRole('button', { name: 'Save' }))
    expect(await within(card).findByText('Outside the allowed range.')).toBeInTheDocument()
    expect(live.orgDecisionsEditor!.set).not.toHaveBeenCalled()
  })
})

const profile = { name: 'SALIS Auto Workshop', nameAr: null, vatNumber: null, crNumber: null, vatRateBps: 1500, vatRateSource: 'deployment-configuration' }

describe('Settings — the organization profile', () => {
  it('fixture: renders nothing, so no invented workshop name', async () => {
    const { OrganizationProfileSection } = await import('@/screens/admin/OrganizationProfile')
    renderWithProviders(<OrganizationProfileSection />, { role: 'owner' })
    expect(screen.queryByText('Organization profile')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Organization VAT registration number')).not.toBeInTheDocument()
  })

  it('live: warns that invoicing is blocked without a VAT number, and the owner records one', async () => {
    live.organizationProfile = { profile: vi.fn().mockResolvedValue(profile), saveProfile: vi.fn().mockResolvedValue({ ...profile, vatNumber: '300000000000003' }) }
    const user = userEvent.setup()
    const { OrganizationProfileSection } = await import('@/screens/admin/OrganizationProfile')
    renderWithProviders(<OrganizationProfileSection />, { role: 'owner' })

    expect(await screen.findByText(/invoices cannot be issued/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Organization VAT registration number'), '300000000000003')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    await waitFor(() =>
      expect(live.organizationProfile!.saveProfile).toHaveBeenCalledWith({ name: 'SALIS Auto Workshop', nameAr: null, vatNumber: '300000000000003', crNumber: null }),
    )
  })

  it('live: a branch manager sees the profile read-only', async () => {
    live.organizationProfile = { profile: vi.fn().mockResolvedValue(profile), saveProfile: vi.fn() }
    const { OrganizationProfileSection } = await import('@/screens/admin/OrganizationProfile')
    renderWithProviders(<OrganizationProfileSection />, { role: 'manager' })
    expect(await screen.findByText('SALIS Auto Workshop')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeInTheDocument()
  })
})
