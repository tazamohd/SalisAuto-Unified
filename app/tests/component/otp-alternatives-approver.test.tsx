import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { SignOnBehalfAction } from '@/screens/workshop/SignOnBehalfDialog'
import { renderWithProviders } from '../helpers/render'

/** The server answers 403 when the approver also signs for the customer, so
 *  the action is not offered to them. Demo sessions have no user id, so the
 *  session is stubbed here. */
vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return { ...mod, useSession: () => ({ ...mod.useSession(), can: () => true, user: { id: 'U-APPROVER' } }) }
})
vi.mock('@/lib/customerSigning', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/customerSigning')>()),
  signingApi: { signOnBehalf: vi.fn() },
}))

const base = { id: 'EST-1', status: 'approved', validUntil: null, customerSignedAt: null }

describe('SignOnBehalfAction — the approver', () => {
  it('is hidden from the user who approved the estimate', () => {
    renderWithProviders(<SignOnBehalfAction estimate={{ ...base, approvedBy: 'U-APPROVER' }} onSigned={vi.fn()} />)
    expect(screen.queryByRole('button', { name: "Sign on the customer's behalf" })).toBeNull()
  })

  it('is offered to a different user', () => {
    renderWithProviders(<SignOnBehalfAction estimate={{ ...base, approvedBy: 'U-OTHER' }} onSigned={vi.fn()} />)
    expect(screen.getByRole('button', { name: "Sign on the customer's behalf" })).toBeInTheDocument()
  })
})
