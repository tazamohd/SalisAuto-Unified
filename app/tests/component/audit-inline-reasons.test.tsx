/** Live audit Sprint 3 — M7 and M5.
 *
 *  M7: an invalid number used to only disable the submit button, with no
 *  message. The estimate line editor and the employee form now say the reason
 *  inline, next to the offending field, in orange ink wired through
 *  `aria-describedby` — so the test asserts the words, not just the colour.
 *
 *  M5: a sell price below cost gets a WARNING — worded, orange, with an icon
 *  — and saving stays allowed: a clearance price is sometimes meant, so these
 *  cases also assert the button is NOT disabled by the warning.
 */
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EstimateLinesEditor } from '@/screens/workshop/EstimateLinesEditor'
import { CreateEmployee } from '@/screens/hr/staff-modals'
import { AddPartModal } from '@/screens/feature/inventory/part-modals'
import { PriceChangeModal } from '@/screens/parts/pricing-kit'
import type { PricingRow } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

const QTY_REASON = 'Enter a quantity above zero — up to three decimals, with no minus sign.'
const PRICE_REASON = 'Enter a unit price of zero or more, like 125.50.'
const SALARY_REASON = 'Enter a monthly salary of zero or more, like 4500.00.'

describe('M7 · estimate line editor says why a number is refused', () => {
  function mount() {
    return renderWithProviders(
      <EstimateLinesEditor estimateRef="EST-TEST-01" lines={[]} onSaved={() => {}} />,
      { role: 'advisor' },
    )
  }

  it('names the negative quantity inline and marks the field invalid', async () => {
    mount()
    const qty = screen.getByLabelText(/Quantity/)
    await userEvent.clear(qty)
    await userEvent.type(qty, '-2')
    expect(await screen.findByText(QTY_REASON)).toBeInTheDocument()
    expect(qty).toHaveAttribute('aria-invalid', 'true')
    expect(qty).toHaveAttribute('aria-describedby', 'estimate-line-qty-reason')
  })

  it('names the negative unit price inline, and clears the message once fixed', async () => {
    mount()
    const price = screen.getByLabelText(/Unit price/)
    await userEvent.type(price, '-50')
    expect(await screen.findByText(PRICE_REASON)).toBeInTheDocument()
    expect(price).toHaveAttribute('aria-invalid', 'true')

    await userEvent.clear(price)
    await userEvent.type(price, '125.50')
    expect(screen.queryByText(PRICE_REASON)).not.toBeInTheDocument()
    expect(price).not.toHaveAttribute('aria-invalid')
  })

  it('shows no complaint on an untouched form', () => {
    mount()
    expect(screen.queryByText(QTY_REASON)).not.toBeInTheDocument()
    expect(screen.queryByText(PRICE_REASON)).not.toBeInTheDocument()
  })
})

describe('M7 · employee form says why the salary is refused', () => {
  it('names a negative salary inline instead of only disabling the button', async () => {
    renderWithProviders(<CreateEmployee onClose={() => {}} />, { role: 'hr' })
    const salary = screen.getByLabelText(/Monthly salary/)
    await userEvent.type(salary, '-4500')
    expect(await screen.findByText(SALARY_REASON)).toBeInTheDocument()
    expect(salary).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: /Add employee/ })).toBeDisabled()
  })

  it('names unreadable text too — it is no longer silently read as zero', async () => {
    renderWithProviders(<CreateEmployee onClose={() => {}} />, { role: 'hr' })
    const salary = screen.getByLabelText(/Monthly salary/)
    await userEvent.type(salary, 'four thousand')
    expect(await screen.findByText(SALARY_REASON)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add employee/ })).toBeDisabled()
  })

  it('accepts an ordinary salary with no message, enabling the button once the name is set', async () => {
    renderWithProviders(<CreateEmployee onClose={() => {}} />, { role: 'hr' })
    await userEvent.type(screen.getByLabelText(/Name/), 'Noura Al-Qahtani')
    await userEvent.type(screen.getByLabelText(/Monthly salary/), '4500')
    expect(screen.queryByText(SALARY_REASON)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add employee/ })).toBeEnabled()
  })
})

const BELOW_COST_ADD_PART =
  'The sell price is below the cost price, so every sale of this part loses money. You can still save it if that is intended.'

describe('M5 · a sell price below cost warns without refusing', () => {
  it('warns on the add-part form when price < cost, and Add Part stays enabled', async () => {
    renderWithProviders(<AddPartModal onClose={() => {}} />, { role: 'parts' })
    await userEvent.type(screen.getByLabelText(/Sell Price/), '10')
    await userEvent.type(screen.getByLabelText(/Cost Price/), '20')
    const warning = await screen.findByText(BELOW_COST_ADD_PART)
    expect(warning).toBeInTheDocument()
    /* A warning, not a refusal: the submit is not disabled by it. */
    expect(screen.getByRole('button', { name: /Add Part/ })).toBeEnabled()
  })

  it('stays silent when the price covers the cost', async () => {
    renderWithProviders(<AddPartModal onClose={() => {}} />, { role: 'parts' })
    await userEvent.type(screen.getByLabelText(/Sell Price/), '25')
    await userEvent.type(screen.getByLabelText(/Cost Price/), '20')
    expect(screen.queryByText(BELOW_COST_ADD_PART)).not.toBeInTheDocument()
  })

  it('warns on the price-change modal against the stored cost, Save still enabled', async () => {
    const part: PricingRow = {
      _id: '01HZZZZZZZZZZZZZZZZZZZZZZZ',
      sku: 'OF-TY-118',
      name: 'Oil Filter (Toyota)',
      version: 1,
      priceHalalas: 5_000,
      costHalalas: 4_000,
      marginBps: 2_000,
      invoiced: {
        lines: 0,
        qty: 0,
        minUnitPriceHalalas: null,
        maxUnitPriceHalalas: null,
        lastUnitPriceHalalas: null,
        lastInvoicedAt: null,
      },
      position: 'within',
      suggestedPriceHalalas: null,
    }
    renderWithProviders(<PriceChangeModal part={part} onClose={() => {}} />, { role: 'manager' })
    const input = screen.getByLabelText(/New sell price/)
    await userEvent.clear(input)
    await userEvent.type(input, '30')
    expect(await screen.findByText(/below the part’s cost/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save price/ })).toBeEnabled()

    await userEvent.clear(input)
    await userEvent.type(input, '45')
    expect(screen.queryByText(/below the part’s cost/)).not.toBeInTheDocument()
  })
})
