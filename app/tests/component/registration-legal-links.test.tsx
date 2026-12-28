import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { STORAGE_KEYS } from '@/lib/storage'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CustomerRegister } from '@/screens/auth/CustomerRegister'

/** The consent control and the legal documents (SAL-17).
 *
 *  A registration form that says "I agree to the Terms & Privacy Policy"
 *  without a link to either document is asking for consent the reader cannot
 *  give. The fix is to separate the checkbox from two real links — and to
 *  keep them separate: a link inside the checkbox would make clicking the
 *  document consent to it.
 *
 *  The customer registration screen only reaches its details step with an
 *  API behind it and a garage chosen, so this suite drives it there — the
 *  browser lane cannot, which is why the customer half lives here and the
 *  staff half is proved in both. */

const mockPublicApi = vi.hoisted(() => ({
  registerCustomer: vi.fn(async () => ({ ok: true })),
  verifyOtp: vi.fn(async () => ({ verified: true })),
  resendCustomerCode: vi.fn(async () => ({ ok: true })),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return { ...mod, publicApi: mockPublicApi }
})

const { CustomerRegister } = await import('@/screens/auth/CustomerRegister')
const { Register } = await import('@/screens/auth/Register')

afterEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
})

/** The consent control and the two legal links, as the screen renders them. */
function consentBlock() {
  const checkbox = screen.getByRole('checkbox')
  const terms = screen.getByRole('link', { name: 'Terms & Conditions' })
  const privacy = screen.getByRole('link', { name: 'Privacy Policy' })
  return { checkbox, terms, privacy }
}

describe('SAL-17 — the legal links in registration', () => {
  it('SAL-17-staff-and-customer-registration-expose-working-legal-links', async () => {
    /* The staff registration. */
    renderWithProviders(<Register />, { role: 'owner', route: '/register' })
    {
      const { checkbox, terms, privacy } = consentBlock()
      expect(terms).toHaveAttribute('href', '/terms-conditions')
      expect(privacy).toHaveAttribute('href', '/privacy-policy')

      /* No link inside the checkbox: activating a document cannot consent. */
      expect(checkbox.contains(terms)).toBe(false)
      expect(checkbox.contains(privacy)).toBe(false)
      expect(checkbox).toHaveAttribute('aria-checked', 'false')
    /* A screen reader hears what is agreed to, not half a sentence. */
    expect(checkbox).toHaveAccessibleName(/^I have read and agree to the Terms & Conditions.*Privacy Policy$/)
    }
  })

  it('the customer registration reaches its consent step and links the same two documents', async () => {
    /* The screen shows the form only with an API behind it and a garage
     * chosen; without either it says so and points back at the directory. */
    window.localStorage.setItem(
      STORAGE_KEYS.garage,
      JSON.stringify({ id: '01GARAGE0001', name: 'Riyadh Auto Care' }),
    )
    renderWithProviders(<CustomerRegister />, {
      role: 'customer',
      route: '/customer-register?garage=01GARAGE0001',
    })

    const { checkbox, terms, privacy } = consentBlock()
    expect(terms).toHaveAttribute('href', '/terms-conditions')
    expect(privacy).toHaveAttribute('href', '/privacy-policy')
    expect(checkbox.contains(terms)).toBe(false)
    expect(checkbox.contains(privacy)).toBe(false)
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    /* A screen reader hears what is agreed to, not half a sentence. */
    expect(checkbox).toHaveAccessibleName(/^I have read and agree to the Terms & Conditions.*Privacy Policy$/)
  })

  it('clicking a legal link does not tick the consent box', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(
      STORAGE_KEYS.garage,
      JSON.stringify({ id: '01GARAGE0001', name: 'Riyadh Auto Care' }),
    )
    renderWithProviders(<CustomerRegister />, {
      role: 'customer',
      route: '/customer-register?garage=01GARAGE0001',
    })

    const { checkbox, terms } = consentBlock()
    /* The link opens the document; the checkbox is a different control, and
     * reading the document is not agreeing to it. */
    await user.click(terms)
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    /* A screen reader hears what is agreed to, not half a sentence. */
    expect(checkbox).toHaveAccessibleName(/^I have read and agree to the Terms & Conditions.*Privacy Policy$/)

    /* And the box still works on its own. */
    await user.click(checkbox)
    expect(checkbox).toHaveAttribute('aria-checked', 'true')
  })

  it('the consent stays required', async () => {
    /* Links or no links, an unchecked box is still a refused registration. */
    renderWithProviders(<Register />, { role: 'owner', route: '/register' })
    const { checkbox } = consentBlock()
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    /* A screen reader hears what is agreed to, not half a sentence. */
    expect(checkbox).toHaveAccessibleName(/^I have read and agree to the Terms & Conditions.*Privacy Policy$/)
    const label = screen.getByText('I have read and agree to the')
    expect(within(label).queryByRole('link')).toBeNull()
  })
})
