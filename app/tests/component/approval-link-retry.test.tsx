import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApprovalLinkDeliveryOutcome } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the components below (build-registry.mjs reads this exact form). */
import { EstimateCustomerPanel } from '@/screens/workshop/EstimateCustomerPanel'
import { SendApprovalLinkCard } from '@/screens/workshop/SendApprovalLinkCard'
import { approvalLinkDeliveryKind } from '@/screens/workshop/approval-link-delivery'

/** Sending the customer their approval link: failure feedback and retry
 *  (FIX-011).
 *
 *  A send that did not go out is a warning, shown in orange with an icon and
 *  the reason. When the provider refused or could not be reached, a second
 *  attempt may work, so Try again sends the same message again on the same
 *  channel. When there is no number, the customer opted out, or messaging is
 *  not set up, sending again cannot help, so no retry is offered. The link is
 *  there to copy in every case. Both places a link is sent from behave the
 *  same, from one table. */

const wire = vi.hoisted(() => ({ issue: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    isLive: true,
    approvalLinks: { issue: (...args: unknown[]) => wire.issue(...args), revoke: vi.fn() },
  }
})

function issued(channel: 'whatsapp' | 'sms', outcome: ApprovalLinkDeliveryOutcome, token = 'tok_1') {
  return {
    id: `LINK_${token}`,
    token,
    url: `https://app.salis.test/estimate-approval?token=${token}`,
    expiresAt: '2026-12-22T20:00:00Z',
    estimateVersion: 2,
    delivery: { channel, outcome },
  }
}

const ESTIMATE = { _id: '01JEST00000000000000009001', id: 'EST-9001', status: 'sent', customerSignedAt: null }

beforeEach(() => {
  wire.issue.mockReset()
})

describe('approvalLinkDeliveryKind (FIX-011)', () => {
  it.each<[ApprovalLinkDeliveryOutcome, string]>([
    ['accepted', 'sent'],
    ['sent_mock', 'sent'],
    ['failed', 'retry'],
    ['unavailable', 'manual'],
    ['opted_out', 'manual'],
    ['no_phone', 'manual'],
  ])('%s → %s', (outcome, kind) => {
    expect(approvalLinkDeliveryKind(outcome)).toBe(kind)
  })
})

describe('the estimate board’s customer panel (FIX-011)', () => {
  const render = () => renderWithProviders(<EstimateCustomerPanel estimate={ESTIMATE} />, { role: 'advisor' })

  it('shows a failed send as a warning and retries it on the channel it failed on', async () => {
    const user = userEvent.setup()
    wire.issue
      .mockResolvedValueOnce(issued('sms', 'failed', 'tok_1'))
      .mockResolvedValueOnce(issued('sms', 'accepted', 'tok_2'))
    render()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Send by' }), 'sms')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))

    const status = await screen.findByText('The message could not be sent. Try again, or copy the link and send it yourself.')
    expect(status.className).toContain('text-salis-orange-ink')
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveValue(
      'https://app.salis.test/estimate-approval?token=tok_1',
    )
    expect(screen.getByText('Sending again issues a new link, and the current one stops working.')).toBeInTheDocument()

    // Moving the picker does not change what Try again resends.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Send by' }), 'whatsapp')
    await user.click(screen.getByRole('button', { name: /Try again/ }))

    expect(wire.issue).toHaveBeenLastCalledWith('01JEST00000000000000009001', { channel: 'sms' })
    const sent = await screen.findByText('Sent. The provider accepted the message.')
    expect(sent.className).toContain('text-blue-ink')
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveValue(
      'https://app.salis.test/estimate-approval?token=tok_2',
    )
  })

  it.each<[ApprovalLinkDeliveryOutcome, string]>([
    ['unavailable', 'Messaging is not set up for this garage. Copy the link and send it yourself.'],
    ['opted_out', 'The customer turned off estimate messages on this channel. Copy the link instead.'],
    ['no_phone', 'The customer record has no phone number. Copy the link instead.'],
  ])('warns on %s without offering a retry that cannot help', async (outcome, text) => {
    const user = userEvent.setup()
    wire.issue.mockResolvedValueOnce(issued('whatsapp', outcome))
    render()

    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    const status = await screen.findByText(text)
    expect(status.className).toContain('text-salis-orange-ink')
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Copy link/ })).toBeInTheDocument()
  })
})

describe('the customer-approval screen’s send card (FIX-011)', () => {
  const render = () =>
    renderWithProviders(<SendApprovalLinkCard targetId="01JEST00000000000000009001" loadingEstimate={false} />, {
      role: 'advisor',
    })

  it('retries a failed send on the channel it failed on', async () => {
    const user = userEvent.setup()
    wire.issue
      .mockResolvedValueOnce(issued('whatsapp', 'failed', 'tok_1'))
      .mockResolvedValueOnce(issued('whatsapp', 'sent_mock', 'tok_2'))
    render()

    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    await screen.findByText('The message could not be sent. Try again, or copy the link and send it yourself.')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Send by' }), 'sms')
    await user.click(screen.getByRole('button', { name: /Try again/ }))

    expect(wire.issue).toHaveBeenLastCalledWith('01JEST00000000000000009001', { channel: 'whatsapp' })
    expect(
      await screen.findByText('Sent through the test messaging transport; no real message left the system.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull()
  })

  it('offers no retry when there is no number to send to', async () => {
    const user = userEvent.setup()
    wire.issue.mockResolvedValueOnce(issued('sms', 'no_phone'))
    render()

    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    await screen.findByText('The customer record has no phone number. Copy the link instead.')
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull()
  })
})
