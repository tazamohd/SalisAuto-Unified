import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Customer app · Loans. Reads `GET /customer-app/loans`, the borrower's own
 *  contracts. It used to read the staff `loanContracts` collection, which the
 *  customer role has no grant for, so every real customer got a 403. */

const live = vi.hoisted(() => ({
  api: null as { list: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerLoansApi() {
      return live.api
    },
  }
})

const CONTRACT = {
  id: 'l1',
  contractNumber: 'LN-2026-0001',
  status: 'active',
  principalHalalas: 6_000_000,
  rateBps: 600,
  termMonths: 12,
  startDate: '2026-01-01',
  monthlyInstalmentHalalas: 516_399,
}

async function render() {
  const { CustomerAppLoans } = await import('@/screens/customer-app/CustomerAppLoans')
  return renderWithProviders(<CustomerAppLoans />, { role: 'customer', route: '/customer-app/loans' })
}

beforeEach(() => {
  live.api = { list: vi.fn() }
})

describe('CustomerAppLoans', () => {
  it('shows the borrower\'s contract with its monthly instalment from the server', async () => {
    live.api!.list.mockResolvedValue({ contracts: [CONTRACT] })
    await render()
    expect(await screen.findByText('LN-2026-0001')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('Monthly instalment')).toBeInTheDocument()
    expect(screen.getByText(/5,163\.99/)).toBeInTheDocument()
    expect(screen.getByText(/Finance is arranged with the workshop/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Apply for Finance/i })).not.toBeInTheDocument()
  })

  it('says there is no finance when the borrower has none', async () => {
    live.api!.list.mockResolvedValue({ contracts: [] })
    await render()
    expect(await screen.findByText('No active finance')).toBeInTheDocument()
  })

  it('shows the server\'s refusal instead of an invented contract', async () => {
    live.api!.list.mockRejectedValue(
      new RepositoryError('forbidden', 'This login is not linked to a customer record.', { status: 403 }),
    )
    await render()
    expect(await screen.findByRole('button', { name: /Retry|Try again/ })).toBeInTheDocument()
    expect(screen.queryByText('LN-2026-0001')).not.toBeInTheDocument()
    expect(screen.getByText(/Finance is arranged with the workshop/)).toBeInTheDocument()
  })
})
