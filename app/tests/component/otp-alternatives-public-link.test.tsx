import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { EstimateApproval } from '@/screens/public/EstimateApproval'
import { renderWithProviders } from '../helpers/render'

/** The public approval link is a bearer token in a URL, opened by whoever holds
 *  it, with no account. The server accepts a one-time code there and nothing
 *  else, so the page must never offer a passkey or a PIN: neither means
 *  anything to a visitor who is not signed in. */
const pending = {
  estimate: {
    id: 'id-EST-7002',
    code: 'EST-7002',
    version: 1,
    status: 'sent',
    subtotalHalalas: 125_000,
    taxHalalas: 18_750,
    discountHalalas: 0,
    totalHalalas: 143_750,
    notes: null,
    validUntil: null,
  },
  customer: { name: 'Noura Al-Qahtani', phone: '+966508872201' },
  vehicle: { label: 'Toyota Camry 2022', plate: null },
  advisor: { name: 'Salem' },
  lines: [
    { id: 'l1', description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 125_000, lineTotalHalalas: 125_000, sort: 1 },
  ],
  hoursLeft: 40,
  expiresAt: '2026-12-10T00:00:00.000Z',
}

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    publicEstimateApi: {
      load: () => Promise.resolve(pending),
      requestOtp: () => Promise.resolve({ challengeId: 'c1', expiresAt: '2026-12-06', destination: '••• 2201' }),
      verifyOtp: () => Promise.resolve({ verified: true, challengeId: 'c1' }),
      sign: () => Promise.reject(new Error('not used')),
      quote: () => Promise.reject(new Error('not used')),
    },
  }
})

describe('EstimateApproval — the public link signs with a one-time code only', () => {
  it('offers the code and no passkey, PIN or method choice', async () => {
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval?token=abc123' })
    expect(await screen.findByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'How to sign' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Passkey' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'PIN' })).toBeNull()
    expect(screen.queryByText(/passkey/i)).toBeNull()
    expect(screen.queryByLabelText('PIN')).toBeNull()
    expect(screen.queryByRole('button', { name: /on the customer's behalf/ })).toBeNull()
  })
})
