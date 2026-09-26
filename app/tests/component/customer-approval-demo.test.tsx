import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { renderWithProviders } from '../helpers/render'

/** CustomerApproval on the fixture build (no `VITE_API_URL`, so `estimateOtp`
 *  is null), with an estimate link. Nothing can be signed without a server, so
 *  the step must say so — a disabled button and an explicit note — and must not
 *  so much as attempt the OTP endpoints. The live half is in
 *  workshop-live-wiring.test.tsx. No repository mock here: this is the real
 *  demo build. */

let fetchSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchSpy = vi.fn(() => Promise.reject(new Error('no network in the demo build')))
  vi.stubGlobal('fetch', fetchSpy)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CustomerApproval — demo build refuses to sign', () => {
  it('shows a disabled send button and the no-API note, and never calls the OTP endpoints', async () => {
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-NO-SUCH',
    })
    expect(
      await screen.findByText(
        'This build has no API configured, so no one-time code can be sent and nothing can be signed. Set VITE_API_URL to sign for real.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Verify and sign/ })).toBeNull()
    const otpCalls = fetchSpy.mock.calls.filter(([url]) => String(url).includes('approval-otp'))
    expect(otpCalls).toEqual([])
  })
})
