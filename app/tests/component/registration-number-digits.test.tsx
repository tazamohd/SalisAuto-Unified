import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository } from '@/data/repository'
import type { PartnerRow } from '@/data/repository/rows-accounts'
import { OrganizationProfileSection } from '@/screens/admin/OrganizationProfile'
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { PartnerAccountingCard } from '@/screens/registry/PartnerAccountingCard'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** VAT and commercial registration numbers typed on an Arabic keyboard, in an
 *  Arabic session on a phone (390 px). Either Arabic digit script is accepted
 *  and sent as ASCII; a number of the wrong shape still shows the screen's own
 *  message. Every number here is made up. */

const live = vi.hoisted(() => ({
  organizationProfile: { profile: vi.fn(), saveProfile: vi.fn() },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, organizationProfile: live.organizationProfile }
})

const PROFILE = {
  name: 'Example Workshop',
  nameAr: null,
  vatNumber: null,
  crNumber: null,
  vatRateBps: 1500,
  vatRateSource: 'deployment-configuration',
}

const VAT_LABEL = arabic('Organization VAT registration number')
const CR_LABEL = arabic('Organization commercial registration number')
const VAT_ERROR = arabic('15 digits, starting and ending with 3.')
const CR_ERROR = arabic('10 digits.')

beforeEach(() => {
  setViewportWidth(390)
  live.organizationProfile.profile.mockReset().mockResolvedValue(PROFILE)
  live.organizationProfile.saveProfile.mockReset().mockResolvedValue(PROFILE)
})

afterEach(() => {
  setViewportWidth(1280)
  vi.restoreAllMocks()
})

describe('Organization profile, in Arabic on a phone', () => {
  const open = async () => {
    renderWithProviders(<OrganizationProfileSection />, { role: 'owner', language: 'ar' })
    const vat = await screen.findByLabelText(new RegExp(VAT_LABEL))
    return { vat, cr: screen.getByLabelText(new RegExp(CR_LABEL)), save: screen.getByRole('button', { name: arabic('Save profile') }) }
  }

  it('is showing the Arabic labels and messages', () => {
    for (const text of [VAT_LABEL, CR_LABEL, VAT_ERROR, CR_ERROR]) expect(text).toMatch(/[\u0600-\u06FF]/)
  })

  it('accepts either Arabic digit script and sends ASCII', async () => {
    const user = userEvent.setup()
    const { vat, cr, save } = await open()
    await user.type(vat, '٣٠٠٠٠٠١١١٠٠٠٠٠٣')
    await user.type(cr, '۴۰۳۰۰۰۰۰۰۱')
    expect(screen.queryByText(VAT_ERROR)).not.toBeInTheDocument()
    expect(screen.queryByText(CR_ERROR)).not.toBeInTheDocument()

    await user.click(save)
    await waitFor(() =>
      expect(live.organizationProfile.saveProfile).toHaveBeenCalledWith({
        name: 'Example Workshop',
        nameAr: null,
        vatNumber: '300000111000003',
        crNumber: '4030000001',
      }),
    )
  })

  it('shows the existing messages for a wrong number, and does not save it', async () => {
    const user = userEvent.setup()
    const { vat, cr, save } = await open()
    await user.type(vat, '٢٠٠٠٠٠١١١٠٠٠٠٠٣')
    await user.type(cr, '٤٠٣٠')
    expect(screen.getByText(VAT_ERROR)).toBeInTheDocument()
    expect(screen.getByText(CR_ERROR)).toBeInTheDocument()
    expect(save).toBeDisabled()
    expect(live.organizationProfile.saveProfile).not.toHaveBeenCalled()
  })
})

describe('the shared VAT form field', () => {
  it('reads Arabic digits as they are typed instead of dropping them', async () => {
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'owner', language: 'ar', route: '/invoice-create' })
    const vat = await screen.findByLabelText(new RegExp(arabic('VAT registration')))
    await user.type(vat, '٣٠٠٠٠٠١١١٠٠٠۰۰۳')
    expect(vat).toHaveValue('300000111000003')
  })

  it('sends a partner’s VAT and CR numbers as ASCII', async () => {
    const partner = {
      _id: 'partner-1',
      kind: 'customer',
      isCompany: true,
      name: 'Example Fleet',
      active: true,
      customerId: 'customer-1',
      vatNumber: null,
      crNumber: null,
    } as unknown as PartnerRow
    const empty = { rows: [], page: { page: 1, pageSize: 200, total: 0, totalPages: 1 } }
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner)
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    const update = vi.spyOn(repository.partners, 'update').mockResolvedValue(partner)

    const user = userEvent.setup()
    const { container } = renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, { role: 'owner', language: 'ar' })
    const card = within(container)
    await user.type(await card.findByLabelText(new RegExp(arabic('VAT Number'))), '٣٠٠٠٠٠٢٢٢٠٠٠٠٠٣')
    await user.type(card.getByLabelText(new RegExp(arabic('CR Number'))), '١٠١٠٠٠٠٠٠٢')
    await user.click(card.getByRole('button', { name: arabic('Save Accounting Details') }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update.mock.calls[0]![1]).toMatchObject({ vatNumber: '300000222000003', crNumber: '1010000002' })
  })
})
