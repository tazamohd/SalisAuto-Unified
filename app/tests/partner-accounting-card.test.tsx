import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository } from '@/data/repository'
import type { PartnerRow } from '@/data/repository/rows-accounts'
import { PartnerAccountingCard } from '@/screens/registry/PartnerAccountingCard'
import { arabic, renderWithProviders } from './helpers/render'

/** The Accounting card of a customer / supplier (finance F1-05): it reads the
 *  partner by id and sends only the fields the person changed — so a value the
 *  field rules hid from this role (an IBAN arrives null) is never blanked. */

function partner(over: Partial<PartnerRow> = {}): PartnerRow {
  return {
    _id: 'partner-1',
    _version: 3,
    kind: 'customer',
    isCompany: false,
    name: 'Gulf Logistics',
    nameAr: null,
    ref: null,
    active: true,
    customerId: 'customer-1',
    supplierId: null,
    vatNumber: '310123456700003',
    crNumber: null,
    email: null,
    phone: null,
    website: null,
    lang: null,
    buildingNumber: null,
    street: null,
    streetAr: null,
    district: null,
    districtAr: null,
    city: 'Riyadh',
    cityAr: 'الرياض',
    postalCode: null,
    additionalNumber: null,
    unitNumber: null,
    shortAddress: null,
    customerKind: 'fleet',
    receivableAccountId: null,
    creditLimitHalalas: 5_000_000,
    paymentTermId: null,
    payableAccountId: null,
    supplierPaymentTermId: null,
    bankName: null,
    iban: null,
    customerRank: 1,
    supplierRank: 0,
    ...over,
  }
}

const empty = { rows: [], page: { page: 1, pageSize: 200, total: 0, totalPages: 1 } }

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PartnerAccountingCard', () => {
  it('shows the partner’s accounting fields and sends only what changed', async () => {
    const user = userEvent.setup()
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner())
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    const update = vi.spyOn(repository.partners, 'update').mockImplementation(async (_id, patch) => ({ ...partner(), ...patch }))

    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, { role: 'owner' })

    const vat = (await screen.findByLabelText(/VAT Number/)) as HTMLInputElement
    expect(vat.value).toBe('310123456700003')
    expect((screen.getByLabelText(/City \(Arabic\)/) as HTMLInputElement).value).toBe('الرياض')
    expect((screen.getByLabelText(/Credit Limit/) as HTMLInputElement).value).toBe('50000')

    await user.type(screen.getByLabelText(/CR Number/), '1010123456')
    await user.click(screen.getByRole('button', { name: 'Save Accounting Details' }))

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const [id, patch] = update.mock.calls[0]!
    expect(id).toBe('partner-1')
    expect(patch).toEqual({ crNumber: '1010123456' })
  })

  it.each(['abc', '12abc', '1234,50'])('refuses the credit limit "%s"', async (typed) => {
    const user = userEvent.setup()
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner())
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    const update = vi.spyOn(repository.partners, 'update').mockResolvedValue(partner())
    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, { role: 'owner' })
    const limit = await screen.findByLabelText(/Credit Limit/)
    await user.clear(limit)
    await user.type(limit, typed)
    await user.click(screen.getByRole('button', { name: 'Save Accounting Details' }))
    expect((await screen.findAllByText('Enter an amount such as 450 or 450.00, or leave it empty.')).length).toBeGreaterThan(0)
    expect(update).not.toHaveBeenCalled()
  })

  it('is read-only for a role that cannot edit the customer, and bilingual', async () => {
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner())
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)

    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, {
      role: 'technician',
      language: 'ar',
    })

    expect(await screen.findByText(arabic('National Address'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: arabic('Save Accounting Details') })).toBeNull()
  })

  it('leaves out what the role is not given, and saves without naming a field it may not set', async () => {
    const user = userEvent.setup()
    // The server sends the ledger fields as null to an advisor.
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner({ creditLimitHalalas: null }))
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    const update = vi.spyOn(repository.partners, 'update').mockImplementation(async (_id, patch) => ({ ...partner(), ...patch }))

    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, { role: 'advisor' })
    const vat = await screen.findByLabelText(/VAT Number/)
    expect(screen.queryByLabelText(/Credit Limit/)).toBeNull()
    expect(screen.queryByLabelText(/Payment Term/)).toBeNull()
    expect(screen.queryByLabelText(/Receivable Account/)).toBeNull()

    await user.clear(vat)
    await user.type(vat, '310999999900003')
    await user.click(screen.getByRole('button', { name: 'Save Accounting Details' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update.mock.calls[0]![1]).toEqual({ vatNumber: '310999999900003' })
  })

  it('shows the call centre neither the ledger nor the registration numbers', async () => {
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner({ vatNumber: null, creditLimitHalalas: null }))
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="customer" />, { role: 'callcenter' })
    expect(await screen.findByText('National Address')).toBeInTheDocument()
    for (const label of [/VAT Number/, /CR Number/, /Credit Limit/]) expect(screen.queryByLabelText(label)).toBeNull()
  })

  it.each([['procurement', true], ['owner', false], ['accountant', false], ['manager', true]] as const)(
    'gives the %s the supplier’s bank fields read-only: %s',
    async (role, locked) => {
      vi.spyOn(repository.partners, 'get').mockResolvedValue(partner({ kind: 'vendor' }))
      vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
      vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
      renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="supplier" />, { role })
      const iban = await screen.findByLabelText(/IBAN/)
      expect(iban.hasAttribute('readonly')).toBe(locked)
      expect(screen.getByLabelText(/Bank Name/).hasAttribute('readonly')).toBe(locked)
    },
  )

  it('lets the accountant save a supplier’s IBAN and nothing else on the card', async () => {
    const user = userEvent.setup()
    vi.spyOn(repository.partners, 'get').mockResolvedValue(partner({ kind: 'vendor' }))
    vi.spyOn(repository.chartOfAccounts, 'list').mockResolvedValue(empty)
    vi.spyOn(repository.paymentTerms, 'list').mockResolvedValue(empty)
    const update = vi.spyOn(repository.partners, 'update').mockImplementation(async (_id, patch) => ({ ...partner(), ...patch }))
    renderWithProviders(<PartnerAccountingCard partnerId="partner-1" side="supplier" />, { role: 'accountant' })
    await user.type(await screen.findByLabelText(/IBAN/), 'SA0380000000608010167519')
    for (const label of [/VAT Number/, /Building Number/]) expect(screen.getByLabelText(label)).toHaveAttribute('readonly')
    await user.click(screen.getByRole('button', { name: 'Save Accounting Details' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update.mock.calls[0]![1]).toEqual({ iban: 'SA0380000000608010167519' })
  })

  it('says so when no partner is linked', () => {
    renderWithProviders(<PartnerAccountingCard partnerId={null} side="supplier" />, { role: 'owner' })
    expect(screen.getByText('No accounting record is linked yet.')).toBeInTheDocument()
  })
})
