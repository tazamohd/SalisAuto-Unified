import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 3: the estimate's customer-approval panel.
 *
 *  Repair waits for the shop's approval and the customer's signature; the
 *  panel shows both, sends the customer their link and reports what the
 *  messaging boundary answered — an acceptance at best, never a delivery.
 */
const { issue, updateEstimate } = vi.hoisted(() => ({ issue: vi.fn(), updateEstimate: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    approvalLinks: { issue, revoke: vi.fn() },
    repository: { ...actual.repository, estimates: { ...actual.repository.estimates, update: updateEstimate } },
  }
})

const { EstimateCustomerPanel } = await import('@/screens/workshop/EstimateCustomerPanel')

const link = (outcome: string) => ({
  id: '01LINK0000000000000000000A',
  token: 'tok',
  url: 'https://example.test/estimate-approval?token=tok',
  expiresAt: '2026-10-31T00:00:00Z',
  estimateVersion: 2,
  delivery: { channel: 'whatsapp', outcome },
})

describe('EstimateCustomerPanel', () => {
  it('shows what repair is still waiting for', () => {
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'advisor' })
    expect(screen.getAllByText('Waiting')).toHaveLength(2)
    expect(screen.getByText(/Repair starts once the shop has approved the estimate and the customer has signed it/)).toBeInTheDocument()
  })

  it('sends the link on the chosen channel and says the provider accepted it', async () => {
    issue.mockResolvedValueOnce(link('accepted'))
    renderWithProviders(<EstimateCustomerPanel estimate={{ _id: '01EST', id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'advisor' })

    await userEvent.click(screen.getByRole('radio', { name: 'SMS' }))
    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))

    expect(issue).toHaveBeenCalledWith('01EST', { channel: 'sms' })
    // Already sent: nothing to put forward.
    expect(updateEstimate).not.toHaveBeenCalled()
    expect(await screen.findByText('Sent. The provider accepted the message.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveValue('https://example.test/estimate-approval?token=tok')
  })

  it('tells the advisor to copy the link when messaging is not set up', async () => {
    issue.mockResolvedValueOnce(link('unavailable'))
    updateEstimate.mockResolvedValueOnce({ id: 'EST-1', status: 'sent' })
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'draft', customerSignedAt: null }} />, { role: 'advisor' })

    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    // SAL-11: sending a draft puts it forward first; the link follows.
    expect(updateEstimate).toHaveBeenCalledWith('EST-1', { status: 'sent' }, expect.anything())
    expect(updateEstimate.mock.invocationCallOrder[0]).toBeLessThan(issue.mock.invocationCallOrder.at(-1)!)
    expect(await screen.findByText(/Messaging is not set up for this garage/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy link/ })).toBeInTheDocument()
  })

  it('does not call an unsent link sent, and points to the counter when no code can be texted', async () => {
    issue.mockResolvedValueOnce({ ...link('unavailable'), codeAvailable: false })
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'advisor' })

    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText(/can read the estimate on this link but cannot sign it/)).toBeInTheDocument()
    expect(screen.queryByText('Link sent')).toBeNull()
  })

  it('says nothing about codes when they can be texted', async () => {
    issue.mockResolvedValueOnce({ ...link('accepted'), codeAvailable: true })
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'advisor' })
    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText('Link sent')).toBeInTheDocument()
    expect(screen.queryByText(/cannot sign it/)).toBeNull()
  })

  it.each([
    ['channel_unavailable', /WhatsApp is not connected for this garage/],
    ['test_blocked', /this is a test environment/],
  ])('explains a %s send and offers no retry that cannot work', async (outcome, words) => {
    issue.mockResolvedValueOnce({ ...link(outcome), codeAvailable: true })
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'advisor' })
    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText(words)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull()
    expect(screen.queryByText('Link sent')).toBeNull()
  })

  it('offers nothing to send once the estimate is approved and signed', () => {
    renderWithProviders(
      <EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'approved', customerSignedAt: '2026-10-30T08:00:00Z' }} />,
      { role: 'advisor' },
    )
    expect(screen.getByText('Approved and signed. The job card moves to repair.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
  })

  it('does not let a role without estimate edit send a link', () => {
    renderWithProviders(<EstimateCustomerPanel estimate={{ id: 'EST-1', status: 'sent', customerSignedAt: null }} />, { role: 'technician' })
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
  })
})
