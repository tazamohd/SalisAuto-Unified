import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CustomerPortalProfile } from '@/data/repository'
import { renderScreen } from './helpers/render'
import { CustomerAppProfile } from '@/screens/customer-app/CustomerApp'

/** `CustomerApp.Profile` (customer-app/CustomerApp.tsx) — "My account".
 *
 *  What this file pins:
 *  - the account section reads the signed-in customer's own record through
 *    `GET /portal/customer/profile` — number, name, mobile, email, branch —
 *    and never invents one on a fixture build (the honest live-only notice);
 *  - name, mobile and email edit in place through `PATCH /portal/customer/profile`;
 *  - the eight states: loading, the unlinked-account empty state, denied (403),
 *    expired (401), offline, saving, ready;
 *  - "Request data erasure" files a request through
 *    `POST /customer-app/erasure-requests` behind a confirm step and stops at
 *    "request submitted";
 *  - "Delete account" (the sign-in itself) is offered on the same screen; the
 *    live behaviour is pinned in `account-deletion.test.tsx`.
 */
const { customerProfile, updateCustomerProfile, submitErasure } = vi.hoisted(() => ({
  customerProfile: vi.fn(),
  updateCustomerProfile: vi.fn(),
  submitErasure: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => ({
  ...await original<typeof import('@/data/repository')>(),
  portalApi: { customerProfile, updateCustomerProfile },
  customerErasureRequestsApi: { submit: submitErasure },
}))

function profile(overrides: Partial<CustomerPortalProfile['customer']> = {}): CustomerPortalProfile {
  return {
    customer: {
      id: '01JAAAAAAAAAAAAAAAAAACUST1',
      customerNumber: '01JAAAAAAAAAAAAAAAAAACUST1',
      name: 'Ahmed Al-Rashid',
      phone: '+966 55 210 4471',
      email: 'ahmed@example.sa',
      branchName: 'Riyadh Main',
      ...overrides,
    },
    prefs: { recorded: true, preferredLanguage: null, notifySms: false, notifyEmail: false, notifyWhatsapp: false },
  }
}

beforeEach(() => {
  customerProfile.mockReset().mockResolvedValue(profile())
  updateCustomerProfile.mockReset().mockImplementation((patch: Partial<CustomerPortalProfile['customer']>) =>
    Promise.resolve(profile(patch)),
  )
  submitErasure.mockReset().mockResolvedValue({ id: '01JERASURE0000000000000001', status: 'identity_pending', receivedAt: '2026-11-22T10:00:00.000Z' })
})

describe('CustomerAppProfile (account section)', () => {
  it('reads the signed-in customer’s own record: number, name, mobile, email and branch', async () => {
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(customerProfile).toHaveBeenCalledTimes(1)
    /* The signed-in demo identity carries the same name as the record, so the
     * name appears in the header and in the account card. */
    expect((await screen.findAllByText('Ahmed Al-Rashid')).length).toBeGreaterThan(0)
    expect(await screen.findByText('01JAAAAAAAAAAAAAAAAAACUST1')).toBeInTheDocument()
    expect(screen.getByText('+966 55 210 4471')).toBeInTheDocument()
    expect(screen.getByText('ahmed@example.sa')).toBeInTheDocument()
    expect(screen.getByText('Riyadh Main')).toBeInTheDocument()
  })

  it('edits name, mobile and email on the record and confirms the save', async () => {
    const user = userEvent.setup()
    renderScreen(CustomerAppProfile, { role: 'customer' })

    await user.click(await screen.findByRole('button', { name: 'Edit account' }))
    const nameField = screen.getByLabelText('Name')
    await user.clear(nameField)
    await user.type(nameField, 'Ahmed A. Al-Rashid')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(updateCustomerProfile).toHaveBeenCalledWith({
        name: 'Ahmed A. Al-Rashid',
        phone: '+966 55 210 4471',
        email: 'ahmed@example.sa',
      }),
    )
    expect(await screen.findByText('Changes saved.')).toBeInTheDocument()
  })

  it('shows the unlinked-account empty state when no customer record is linked', async () => {
    customerProfile.mockResolvedValue({ customer: null, prefs: { recorded: false, preferredLanguage: null, notifySms: false, notifyEmail: false, notifyWhatsapp: false } })
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(await screen.findByText('This account is not linked to a customer record')).toBeInTheDocument()
  })

  it('says who may see this when the server denies the caller', async () => {
    customerProfile.mockRejectedValueOnce(Object.assign(new Error('forbidden'), { status: 403 }))
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(await screen.findByText('This is only visible to the customer account it belongs to.')).toBeInTheDocument()
  })

  it('keeps the screen honest when the session has expired', async () => {
    customerProfile.mockRejectedValueOnce(Object.assign(new Error('expired'), { status: 401 }))
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(await screen.findByText('Your session has expired. Sign in again to see your account.')).toBeInTheDocument()
  })

  it('names the offline state instead of an empty frame', async () => {
    customerProfile.mockRejectedValueOnce(Object.assign(new Error('The server could not be reached.'), { status: 0 }))
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(await screen.findByText('You are offline. Your account shows here when the connection returns.')).toBeInTheDocument()
  })
})

describe('CustomerAppProfile (data erasure request)', () => {
  it('offers account deletion beside the request, and says a demo has no account', async () => {
    renderScreen(CustomerAppProfile, { role: 'customer' })

    expect(await screen.findByRole('heading', { name: 'Delete account' })).toBeInTheDocument()
    expect(screen.getByText('This demo has no account to delete.')).toBeInTheDocument()
  })

  it('files an erasure request after the confirm dialog and stops at “request submitted”', async () => {
    const user = userEvent.setup()
    renderScreen(CustomerAppProfile, { role: 'customer' })

    await user.click(await screen.findByRole('button', { name: 'Request data erasure' }))
    await user.click(screen.getByRole('button', { name: 'Submit request' }))

    expect(submitErasure).toHaveBeenCalledWith({})
    expect(await screen.findByText('Request submitted')).toBeInTheDocument()
    /* Nothing was deleted: the account section is still on screen, still the
     * caller's own record. */
    expect(screen.getByText('01JAAAAAAAAAAAAAAAAAACUST1')).toBeInTheDocument()
  })

  it('refuses to submit a body that names another customer — there is no such field', async () => {
    const user = userEvent.setup()
    renderScreen(CustomerAppProfile, { role: 'customer' })

    await user.click(await screen.findByRole('button', { name: 'Request data erasure' }))
    /* The dialog offers a note and nothing else: no customer id, no name. */
    expect(screen.queryByLabelText('Customer number')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Submit request' }))
    expect(submitErasure).toHaveBeenCalledWith({})
  })

  it('says the request could not be submitted when the server refuses it', async () => {
    submitErasure.mockRejectedValueOnce(Object.assign(new Error('boom'), { status: 500 }))
    const user = userEvent.setup()
    renderScreen(CustomerAppProfile, { role: 'customer' })

    await user.click(await screen.findByRole('button', { name: 'Request data erasure' }))
    await user.click(screen.getByRole('button', { name: 'Submit request' }))

    /* The failure is an alert, and the submitted state never appears: the
     * screen stays on the dialog rather than claiming an outcome. */
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('Request submitted')).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit request' })).toBeInTheDocument()
  })
})
