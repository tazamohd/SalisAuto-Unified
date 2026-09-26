import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The thirteen CRM, loyalty and customer-channel screens of BLK-013 wave 2,
 *  pack AG. Each reads a live-only accessor — `crmChannelsApi`, `refundsApi`
 *  or `customerChannelsApi` — that is the HTTP client or nothing. These pin:
 *  the fixture build names the endpoint rather than inventing a balance, a
 *  call or a refund; unconfigured `[D]` values say so; figures are shown as
 *  the server sent them; transport refusals are reported, never shown as a
 *  send; and each write sends exactly what the form holds. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ crm: null as Api | null, refunds: null as Api | null, customer: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get crmChannelsApi() {
      return live.crm
    },
    get refundsApi() {
      return live.refunds
    },
    get customerChannelsApi() {
      return live.customer
    },
  }
})

beforeEach(() => {
  live.crm = null
  live.refunds = null
  live.customer = null
})

const unset = (key: string, decision: string) => ({ key, decision, configured: false, value: null })
const set = <T,>(key: string, decision: string, value: T) => ({ key, decision, configured: true, value })

const loyaltyConfig = (over: Record<string, unknown> = {}) => ({
  earnHalalasPerPoint: unset('portal.loyaltyEarnHalalasPerPoint', 'D-140'),
  pointValueHalalas: unset('portal.loyaltyPointValueHalalas', 'D-141'),
  tiers: unset('portal.loyaltyTiers', 'D-142'),
  expiryDays: unset('portal.loyaltyPointsExpiryDays', 'D-143'),
  ...over,
})

describe('fixture build — every screen names its endpoint instead of inventing data', () => {
  it('staff screens', async () => {
    const cases: Array<[string, string, string]> = [
      ['@/screens/marketing/LoyaltyProgram', 'LoyaltyProgram', 'GET /crm/loyalty/summary'],
      ['@/screens/crm/CustomerLoyalty', 'CustomerLoyalty', 'GET /crm/loyalty/customers/:id'],
      ['@/screens/crm/ReferralProgram', 'ReferralProgram', 'GET /crm/referrals'],
      ['@/screens/marketing/MarketingAutomation', 'MarketingAutomation', 'GET /crm/automation/rules'],
      ['@/screens/support/Chat', 'Chat', 'GET /crm/portal-messages/threads'],
      ['@/screens/call-center/CallCenter', 'CallCenter', 'POST /callcenter/calls'],
      ['@/screens/call-center/CallCenterLogs', 'CallCenterLogs', 'GET /callcenter/calls'],
      ['@/screens/accounting/RefundManagement', 'RefundManagement', 'GET /refunds'],
    ]
    for (const [path, name, endpoint] of cases) {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { unmount } = renderWithProviders(<Screen />, { role: 'owner' })
      expect(screen.getByText(endpoint), name).toBeInTheDocument()
      unmount()
    }
  })

  it('customer app screens', async () => {
    const mod = await import('@/screens/customer-app/CustomerApp')
    for (const [Screen, endpoint] of [
      [mod.CustomerAppWallet, 'portal/customer/wallet'],
      [mod.CustomerAppMarketplace, 'portal/customer/marketplace'],
      [mod.CustomerAppNotifications, 'portal/customer/notifications'],
    ] as const) {
      const { unmount } = renderWithProviders(<Screen />, { role: 'customer' })
      expect(screen.getByText('This portal reads live records only')).toBeInTheDocument()
      expect(screen.getByText(endpoint)).toBeInTheDocument()
      unmount()
    }
  })
})

describe('Loyalty Program', () => {
  it('says no points are earned while the earn rate is unset, and shows no invented value', async () => {
    live.crm = {
      loyaltySummary: async () => ({
        config: loyaltyConfig(),
        autoEarn: false,
        totals: { members: 0, outstandingPoints: 0, earnedPoints: 0, redeemedPoints: 0, expiredPoints: 0, adjustedPoints: 0, redeemedValueHalalas: 0, outstandingValueHalalas: null, expirablePoints: null, unearnedPaidInvoices: null },
        tiers: null,
      }),
    }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'manager' })
    expect(await screen.findByText(/No points are being earned automatically/)).toBeInTheDocument()
    expect(screen.getByText('Needs a point value (D-141)')).toBeInTheDocument()
    for (const decision of ['D-140', 'D-141', 'D-142', 'D-143']) expect(screen.getByText(decision)).toBeInTheDocument()
  })

  it('shows the server’s totals and tier distribution once configured', async () => {
    live.crm = {
      loyaltySummary: async () => ({
        config: loyaltyConfig({
          earnHalalasPerPoint: set('portal.loyaltyEarnHalalasPerPoint', 'D-140', 1000),
          pointValueHalalas: set('portal.loyaltyPointValueHalalas', 'D-141', 50),
          tiers: set('portal.loyaltyTiers', 'D-142', [{ name: 'Silver', minPoints: 100 }]),
        }),
        autoEarn: true,
        totals: { members: 3, outstandingPoints: 420, earnedPoints: 500, redeemedPoints: 80, expiredPoints: 0, adjustedPoints: 0, redeemedValueHalalas: 4000, outstandingValueHalalas: 21000, expirablePoints: null, unearnedPaidInvoices: 2 },
        tiers: [{ name: 'Silver', minPoints: 100, members: 2 }],
      }),
    }
    const { LoyaltyProgram } = await import('@/screens/marketing/LoyaltyProgram')
    renderWithProviders(<LoyaltyProgram />, { role: 'manager' })
    expect(await screen.findByText('420')).toBeInTheDocument()
    expect(screen.getByText('SAR 210.00')).toBeInTheDocument()
    expect(screen.queryByText(/No points are being earned automatically/)).not.toBeInTheDocument()
    expect(screen.getByText(/paid invoices have earned no points/)).toBeInTheDocument()
  })
})

describe('Customer Loyalty', () => {
  it('shows a member’s ledger and records a redemption with exactly the form’s values', async () => {
    const record = vi.fn(async () => ({ id: 'e9' }))
    live.crm = {
      loyaltyMembers: async () => ({ rows: [{ customerId: 'c1', name: 'Ahmed Al-Rashid', phone: '+966500000000', balance: 120, lifetimeEarned: 150, tier: null, lastActivityAt: null }], truncated: false }),
      loyaltyAccount: async () => ({
        customer: { id: 'c1', name: 'Ahmed Al-Rashid', phone: '+966500000000' },
        config: loyaltyConfig({ pointValueHalalas: set('portal.loyaltyPointValueHalalas', 'D-141', 50) }),
        standing: { balance: 120, lifetimeEarned: 150, redeemed: 30, expired: 0, expirable: null, valueHalalas: 6000, tier: null, nextTier: null },
        entries: [{ id: 'e1', customerId: 'c1', kind: 'earn', points: 150, invoiceId: 'i1', invoiceCode: 'INV-2026-0001', valueHalalas: null, reason: 'Invoice paid', actorName: 'Accountant', createdAt: '2026-09-20T10:00:00.000Z' }],
        truncated: false,
        earnableInvoices: [],
      }),
      recordLoyaltyEntry: record,
    }
    const { CustomerLoyalty } = await import('@/screens/crm/CustomerLoyalty')
    renderWithProviders(<CustomerLoyalty />, { role: 'advisor' })
    fireEvent.click(await screen.findByText('Ahmed Al-Rashid'))
    expect(await screen.findByText('INV-2026-0001')).toBeInTheDocument()
    expect(screen.getByText('SAR 60.00')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Points'), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Discount on oil change' } })
    fireEvent.click(screen.getByRole('button', { name: /Record/ }))
    await waitFor(() => expect(record).toHaveBeenCalled())
    expect(record.mock.calls[0]![0]).toEqual({ kind: 'redeem', customerId: 'c1', points: 20, reason: 'Discount on oil change' })
  })
})

describe('Referral Program', () => {
  it('cannot mark a referral rewarded while no reward is configured', async () => {
    live.crm = {
      referrals: async () => ({
        reward: unset('crm.referralRewardHalalas', 'D-144'),
        totals: { total: 1, invited: 0, converted: 1, rewarded: 0, cancelled: 0, rewardedHalalas: 0 },
        rows: [{ id: 'r1', code: 'REF-ABC123', referrerCustomerId: 'c1', referrerName: 'Ahmed Al-Rashid', referredCustomerId: 'c2', referredName: 'Fatima Al-Zahrani', referredPhone: null, status: 'converted', convertedAt: '2026-09-01T00:00:00.000Z', rewardedAt: null, rewardHalalas: null, cancelledAt: null, notes: null, version: 2, createdAt: '2026-08-01T00:00:00.000Z' }],
        truncated: false,
      }),
    }
    const { ReferralProgram } = await import('@/screens/crm/ReferralProgram')
    renderWithProviders(<ReferralProgram />, { role: 'manager' })
    const row = (await screen.findByText('REF-ABC123')).closest('tr')!
    expect(within(row).getByRole('button', { name: 'Mark rewarded' })).toBeDisabled()
    expect(screen.getByText('D-144')).toBeInTheDocument()
  })
})

describe('Marketing Automation', () => {
  it('reports an unconfigured transport as not sent, never as sent', async () => {
    const rule = { id: 'a1', code: 'AUT-1', name: 'Service due SMS', trigger: 'service_due', channel: 'sms', campaignId: null, campaignName: null, message: 'Due', status: 'active', lastRunAt: null, version: 1, createdAt: null, messages: { delivered: 0, queued: 0, dispatched: 0, failed: 0 } }
    live.crm = {
      automationRules: async () => ({
        totals: { rules: 1, active: 1, delivered: 0, queued: 0, dispatched: 0, failed: 0 },
        triggers: { service_due: set('portal.serviceIntervalDays', 'D-050', 180), lapsed: unset('crm.lapsedCustomerDays', 'D-017') },
        birthdayTracked: false,
        transport: { name: 'unconfigured', configured: false },
        rows: [rule],
      }),
      automationMessages: async () => ({ rows: [], truncated: false }),
      runAutomationRule: async () => ({ ruleId: 'a1', decision: 'D-050', matched: 2, enqueued: 2, alreadyMessaged: 0, dispatched: 0, stillQueued: 2, transport: { name: 'unconfigured', state: 'unconfigured', requires: ['MESSAGING_PROVIDER_URL'] } }),
    }
    const { MarketingAutomation } = await import('@/screens/marketing/MarketingAutomation')
    renderWithProviders(<MarketingAutomation />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: 'Run now: Service due SMS' }))
    expect(await screen.findByText(/Not sent: the messaging provider is not configured\./)).toBeInTheDocument()
    expect(screen.getByText(/Birthday messages are not offered/)).toBeInTheDocument()
  })
})

describe('Live Chat', () => {
  it('lists threads waiting on a reply and sends a reply to that customer', async () => {
    const reply = vi.fn(async () => ({}))
    live.crm = {
      chatThreads: async () => ({ rows: [{ customerId: 'c1', customerName: 'Ahmed Al-Rashid', messages: 1, lastAt: '2026-09-26T08:00:00.000Z', lastAuthorKind: 'customer', lastBody: 'Is my car ready?', awaitingReply: true }], truncated: false, awaitingReply: 1 }),
      chatThread: async () => ({ messages: [{ id: 'm1', customerId: 'c1', customerName: 'Ahmed Al-Rashid', feedbackId: null, jobCardId: null, jobCode: null, authorKind: 'customer', authorName: 'Ahmed Al-Rashid', body: 'Is my car ready?', createdAt: '2026-09-26T08:00:00.000Z' }], truncated: false }),
      replyInThread: reply,
    }
    const { Chat } = await import('@/screens/support/Chat')
    renderWithProviders(<Chat />, { role: 'advisor' })
    expect(await screen.findByText('Awaiting reply')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Ahmed Al-Rashid/ }))
    fireEvent.change(await screen.findByLabelText('Your reply'), { target: { value: 'Ready at 5pm.' } })
    fireEvent.click(screen.getByRole('button', { name: /Send reply/ }))
    await waitFor(() => expect(reply).toHaveBeenCalledWith({ customerId: 'c1', body: 'Ready at 5pm.' }))
  })
})

describe('Call centre', () => {
  const summary = { total: 2, inbound: 1, outbound: 1, timedCalls: 1, averageDurationSeconds: 185, followUpsOpen: 1, byOutcome: [{ outcome: 'resolved', calls: 1 }], telephonyIntegrated: false }

  it('the console logs what the agent entered, with the duration in seconds', async () => {
    const logCall = vi.fn(async () => ({ code: 'CALL-1' }))
    live.crm = { callSummary: async () => summary, calls: async () => ({ rows: [], truncated: false }), logCall }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })
    expect(await screen.findByText('3:05')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Caller name'), { target: { value: 'Walk-in caller' } })
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Price of brake pads' } })
    fireEvent.change(screen.getByLabelText('Duration in minutes (if timed)'), { target: { value: '2.5' } })
    fireEvent.click(screen.getByRole('button', { name: /Log call/ }))
    await waitFor(() => expect(logCall).toHaveBeenCalled())
    expect(logCall.mock.calls[0]![0]).toEqual({ callerName: 'Walk-in caller', direction: 'inbound', outcome: 'resolved', subject: 'Price of brake pads', durationSeconds: 150 })
  })

  it('a role that only reads the log is not offered the form', async () => {
    live.crm = { callSummary: async () => summary, calls: async () => ({ rows: [], truncated: false }) }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'manager' })
    expect(await screen.findByText('Your role reads the call log; call-centre agents record calls.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Log call/ })).not.toBeInTheDocument()
  })

  it('the log shows the server’s totals for the filter', async () => {
    const callSummary = vi.fn(async () => summary)
    live.crm = { callSummary, calls: async () => ({ rows: [], truncated: false }) }
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'manager' })
    expect(await screen.findByText('3:05')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'outbound' } })
    await waitFor(() => expect(callSummary).toHaveBeenLastCalledWith({ direction: 'outbound' }))
  })
})

describe('Refund Management', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'f1', code: 'RFD-1', invoiceId: 'i1', invoiceCode: 'INV-2026-0009', paymentId: 'p1', paidOn: '2026-09-20', paymentAmountHalalas: 115000,
    customerId: 'c1', customerName: 'Ahmed Al-Rashid', amountHalalas: 60000, method: 'card', reason: 'Part not fitted', status: 'requested',
    requestedBy: 'u1', requestedAt: '2026-09-21T00:00:00.000Z', approvedBy: null, approvedAt: null, rejectedBy: null, rejectedAt: null,
    rejectionReason: null, paidBy: null, paidAt: null, journalEntryId: null, journalCode: null, version: 1, ...over,
  })
  const totals = [
    { status: 'requested', count: 1, amountHalalas: 60000 },
    { status: 'approved', count: 0, amountHalalas: 0 },
    { status: 'paid', count: 0, amountHalalas: 0 },
    { status: 'rejected', count: 0, amountHalalas: 0 },
  ]

  it('approval sends the transition; rejection demands a reason', async () => {
    const transition = vi.fn(async () => ({}))
    live.refunds = { list: async () => ({ rows: [row()], truncated: false, totals }), transition }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Approve: RFD-1' }))
    await waitFor(() => expect(transition).toHaveBeenCalledWith('f1', 'approved', undefined))
    fireEvent.click(screen.getByRole('button', { name: 'Reject: RFD-1' }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Reject' })
    expect(confirm).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Why is it rejected?'), { target: { value: 'Duplicate' } })
    fireEvent.click(confirm)
    await waitFor(() => expect(transition).toHaveBeenCalledWith('f1', 'rejected', 'Duplicate'))
  })

  it('a role without payment authority sees no approval buttons', async () => {
    live.refunds = { list: async () => ({ rows: [row()], truncated: false, totals }), transition: vi.fn() }
    const { RefundManagement } = await import('@/screens/accounting/RefundManagement')
    renderWithProviders(<RefundManagement />, { role: 'advisor' })
    expect(await screen.findByText('RFD-1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve: RFD-1' })).not.toBeInTheDocument()
  })
})

describe('Customer app', () => {
  it('Wallet: shows the ledger balance and withholds a money value the workshop has not set', async () => {
    live.customer = {
      wallet: async () => ({
        linked: true,
        loyalty: { balance: 75, lifetimeEarned: 100, redeemed: 25, expired: 0, valueHalalas: null, pointValueConfigured: false, earnConfigured: true, tier: null, nextTier: null, tiersConfigured: false },
        money: { invoicedHalalas: 115000, paidHalalas: 115000, outstandingHalalas: 0, refundedHalalas: 60000, refundsPendingHalalas: 0, storedCreditTracked: false },
        entries: [{ id: 'e1', kind: 'earn', points: 100, invoiceCode: 'INV-2026-0009', valueHalalas: null, reason: null, createdAt: '2026-09-20T00:00:00.000Z' }],
        refunds: [{ id: 'f1', code: 'RFD-1', invoiceCode: 'INV-2026-0009', amountHalalas: 60000, status: 'paid', requestedAt: null, paidAt: null }],
      }),
    }
    const { CustomerAppWallet } = await import('@/screens/customer-app/CustomerApp')
    renderWithProviders(<CustomerAppWallet />, { role: 'customer' })
    expect(await screen.findByText('75')).toBeInTheDocument()
    expect(screen.getByText('Point value not set by the workshop')).toBeInTheDocument()
    expect(screen.getByText('RFD-1 · INV-2026-0009')).toBeInTheDocument()
    expect(screen.getByText(/There is no prepaid credit or top-up balance/)).toBeInTheDocument()
  })

  it('Marketplace: only published packages, booked through an appointment', async () => {
    live.customer = { marketplace: async () => ({ offerings: [{ id: 'k1', name: 'Oil change package', nameAr: null, category: 'maintenance', description: null, priceHalalas: 12000 }], checkout: false }) }
    const { CustomerAppMarketplace } = await import('@/screens/customer-app/CustomerApp')
    renderWithProviders(<CustomerAppMarketplace />, { role: 'customer' })
    expect(await screen.findByText('Oil change package')).toBeInTheDocument()
    expect(screen.getByText('SAR 120.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Book an appointment/ })).toBeInTheDocument()
  })

  it('Notifications: the customer’s own in-app messages and service-desk replies', async () => {
    live.customer = {
      notifications: async () => ({
        items: [
          { id: 'n1', kind: 'service_desk_reply', body: 'Ready at 5pm.', from: 'Advisor', jobCode: null, createdAt: '2026-09-26T09:00:00.000Z' },
          { id: 'n2', kind: 'workshop_message', body: 'Your car is due for a service.', from: null, jobCode: null, createdAt: '2026-09-25T09:00:00.000Z' },
        ],
        truncated: false,
      }),
    }
    const { CustomerAppNotifications } = await import('@/screens/customer-app/CustomerApp')
    renderWithProviders(<CustomerAppNotifications />, { role: 'customer' })
    expect(await screen.findByText('Ready at 5pm.')).toBeInTheDocument()
    expect(screen.getByText('Your car is due for a service.')).toBeInTheDocument()
    expect(screen.getByText('Service desk · Advisor')).toBeInTheDocument()
  })
})

describe('Sales Guide — content only', () => {
  it('renders the guidance and its tabs with no data call', async () => {
    const { SalesGuide } = await import('@/screens/integrations/SalesGuide')
    renderWithProviders(<SalesGuide />, { role: 'advisor' })
    expect(screen.getByText('Greet the customer')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /Scripts & Responses/ }))
    expect(screen.getByText(/It is too expensive\./)).toBeInTheDocument()
  })
})
