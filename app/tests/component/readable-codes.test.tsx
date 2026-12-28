import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { QcAuditTrail } from '@/screens/workshop/QcAuditTrail'
import { PurchaseAgentOrders } from '@/screens/portals/purchase/PurchaseAgentOrders'
import { repository } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Codes and instants are for the server. The quality-control history and the
 *  purchasing portal printed `transition`, `qc` and an ISO time. */

const AT = '2026-12-20T09:05:00.000Z'

describe('the quality-control history', () => {
  const trail = {
    isLoading: false,
    isError: false,
    data: { entries: [{ id: 'a', action: 'transition', actorId: 'u', actorRole: 'qc', at: AT, activities: [] }] },
  } as never

  it('says what happened, who did it by role name, and when', () => {
    const { container } = renderWithProviders(<QcAuditTrail trail={trail} conflictActorIds={new Set()} />)
    expect(screen.getByText('Stage changed')).toBeInTheDocument()
    expect(container).toHaveTextContent(/Dec/)
    expect(container).not.toHaveTextContent(AT)
    expect(screen.queryByText(/^qc/)).toBeNull()
  })

  it('names the role in Arabic', () => {
    const { container } = renderWithProviders(<QcAuditTrail trail={trail} conflictActorIds={new Set()} />, { language: 'ar' })
    expect(container.textContent).not.toMatch(/transition|\bqc\b/)
  })
})

describe('the purchasing portal orders', () => {
  it('dates an order for a reader and counts the approved ones', async () => {
    const row = { supplierName: 'Supplier', totalHalalas: 1000, orderedAt: AT, status: 'approved' }
    const spy = vi.spyOn(repository.purchaseOrders, 'list').mockResolvedValue({
      rows: [{ ...row, id: 'PO-1', code: 'PO-1' }, { ...row, id: 'PO-2', code: 'PO-2' }],
      page: { page: 1, pageSize: 25, total: 2, totalPages: 1, totalIsLowerBound: false },
    } as never)
    const { container } = renderWithProviders(<PurchaseAgentOrders />, { role: 'procurement' })
    await screen.findByText('PO-1')
    expect(container).not.toHaveTextContent(AT)
    expect(container).toHaveTextContent(/Dec/)
    /* The tile, and a chip on each of the two rows. */
    expect(screen.getAllByText('Approved')).toHaveLength(3)
    spy.mockRestore()
  })
})
