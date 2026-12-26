import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { queryKeys } from '@/data/useCollection'

/** The invoice figures are the server's, and a payment or an issued invoice
 *  changes them. Every screen that does either refreshes the invoices
 *  collection, so the figures must be refreshed by exactly that. */

const invoicesSummary = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return { ...actual, financeReports: { ...actual.financeReports, invoicesSummary } }
})

const { useInvoicesSummary } = await import('@/screens/accounting/useFinanceReports')

describe('the invoice summary', () => {
  it('is read again when the invoices are refreshed, even while still fresh', async () => {
    invoicesSummary.mockResolvedValueOnce({ payableCount: 5 }).mockResolvedValue({ payableCount: 4 })
    /* The app's own setting: nothing goes stale by itself for a minute. */
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useInvoicesSummary({}), { wrapper })
    await waitFor(() => expect(result.current.data?.payableCount).toBe(5))

    await client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
    await waitFor(() => expect(result.current.data?.payableCount).toBe(4))
  })
})
