import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { InsuranceClaims } from '@/screens/insurance/InsuranceClaims'
import { renderScreen } from '../helpers/render'
import { server } from '../msw/server'
import { insuranceClaimRow, insurancePolicyRow } from '../msw/handlers'

/** The insurance claims workspace against a real (mocked-network) API.
 *
 *  `tests/insurance-workspace-live.test.tsx` mocks the collection hook and the
 *  bespoke claims accessor directly; this file instead points the repository
 *  at `https://api.test` and lets `useCollection` and `insuranceClaimsApi`
 *  make real `fetch` calls, which MSW answers. */

const API = 'https://api.test'

vi.stubEnv('VITE_API_URL', API)
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    API_URL: 'https://api.test',
    isLive: true,
    repository: actual.createHttpRepository('https://api.test'),
    insuranceClaimsApi: actual.createInsuranceClaimsApi('https://api.test'),
    productReports: actual.createProductReports('https://api.test'),
  }
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('InsuranceClaims against a real MSW-backed API', () => {
  it('lists the claim the server returned, with its claimed amount', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })

    expect(await screen.findByText(insuranceClaimRow.claimNumber)).toBeInTheDocument()
    expect(screen.getByText(insuranceClaimRow.policyNumber)).toBeInTheDocument()
    expect(screen.getByText(insuranceClaimRow.amountClaimed)).toBeInTheDocument()
  })

  it('shows the policies tab as read-only context from the server', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    await screen.findByText(insuranceClaimRow.claimNumber)

    fireEvent.click(screen.getByRole('radio', { name: 'Policies' }))
    expect(await screen.findByText(insurancePolicyRow.policyNumber)).toBeInTheDocument()
  })

  it('approves a claim through the real POST /insurance-claims/:id/approve endpoint', async () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

    fireEvent.change(screen.getByLabelText('Approved amount (SAR)'), {
      target: { value: '12,000.00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('Claim approved')).toBeInTheDocument()
  })

  it('surfaces a server-side rejection of the approval instead of pretending it worked', async () => {
    server.use(
      http.post(`${API}/insurance-claims/:id/approve`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'rule_violated',
              message: 'A claim you submitted must be approved by a different approver.',
            },
          },
          { status: 409 },
        ),
      ),
    )
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(
      await screen.findByText('A claim you submitted must be approved by a different approver.'),
    ).toBeInTheDocument()
  })
})
