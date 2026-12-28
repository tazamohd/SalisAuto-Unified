import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { RepositoryError, type ApprovalLinkDeliveryOutcome } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

const wire = vi.hoisted(() => ({
  estimateGet: null as null | ((id: string) => Promise<unknown>),
  issueLink: vi.fn(),
  otpRequest: vi.fn(),
  otpVerify: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    isLive: true,
    approvalLinks: {
      issue: (...args: unknown[]) => wire.issueLink(...args),
      revoke: vi.fn(),
    },
    estimateOtp: {
      request: (...args: unknown[]) => wire.otpRequest(...args),
      verify: (...args: unknown[]) => wire.otpVerify(...args),
    },
    repository: {
      ...mod.repository,
      estimates: {
        ...mod.repository.estimates,
        get: (id: string) =>
          wire.estimateGet ? wire.estimateGet(id) : mod.repository.estimates.get(id),
      },
      customers: {
        ...mod.repository.customers,
        get: (id: string) => Promise.resolve({ id, name: 'Khalid Al-Harbi', phone: '+966500004567' }),
      },
    },
  }
})

/* The line items are not what this file tests. Left unserved, their read
 * fails on this live build and the page rightly shows that failure as an alert
 * of its own, which would sit beside the send-link alerts asserted below. */
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchEstimateLines: () => Promise.resolve({ rows: [] }) }
})

const SENT_ESTIMATE = {
  _id: '01JEST00000000000000009001',
  id: 'EST-9001',
  customerId: '01JCVST0000000000000009001',
  cust: 'Khalid Al-Harbi',
  veh: 'Toyota Camry 2024',
  amount: 'SAR 500.00',
  status: 'sent',
  subtotalHalalas: 43_478,
  taxHalalas: 6_522,
  discountHalalas: 0,
  totalHalalas: 50_000,
  validUntil: null,
}

function issuedResponse(
  channel: 'whatsapp' | 'sms',
  outcome: ApprovalLinkDeliveryOutcome,
  url = 'https://app.salis.test/estimate-approval?token=tok_secure_123',
) {
  return {
    id: '01JLINK0000000000000000001',
    token: 'tok_secure_123',
    url,
    expiresAt: '2026-12-02T20:00:00Z',
    estimateVersion: 2,
    delivery: { channel, outcome },
  }
}

beforeEach(() => {
  wire.estimateGet = () => Promise.resolve(SENT_ESTIMATE)
  wire.issueLink.mockReset()
  wire.otpRequest.mockReset()
  wire.otpVerify.mockReset()
})

afterEach(() => {
  wire.estimateGet = null
  vi.restoreAllMocks()
})

describe('CustomerApproval — Send approval link', () => {
  it('lets staff with estimates:e send via WhatsApp or SMS alongside the in-person OTP flow without bypassing OTP', async () => {
    const user = userEvent.setup()
    wire.issueLink
      .mockResolvedValueOnce(issuedResponse('sms', 'accepted'))
      .mockResolvedValueOnce(issuedResponse('whatsapp', 'sent_mock', 'https://app.salis.test/estimate-approval?token=tok_whatsapp_456'))

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-9001',
    })

    // Both flows are available side by side once the estimate loads.
    expect(await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()

    const channelSelect = screen.getByRole('combobox', { name: 'Send by' })
    expect(channelSelect).toHaveValue('sms')
    // Whose phone it goes to, by its last four digits only.
    expect(await screen.findByText('Goes by SMS to the number ending in 4567.')).toBeInTheDocument()

    // Send via SMS, the default channel.
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(wire.issueLink).toHaveBeenCalledWith('01JEST00000000000000009001', { channel: 'sms' })
    expect(await screen.findByText('Sent. The provider accepted the message.')).toBeInTheDocument()

    const linkInput = screen.getByRole('textbox', { name: 'Approval link' })
    expect(linkInput).toHaveValue('https://app.salis.test/estimate-approval?token=tok_secure_123')
    expect(linkInput).toHaveAttribute('dir', 'ltr')
    expect(linkInput).toHaveAttribute('readonly')

    // Switch to WhatsApp and send again.
    await user.selectOptions(channelSelect, 'whatsapp')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(wire.issueLink).toHaveBeenLastCalledWith('01JEST00000000000000009001', { channel: 'whatsapp' })
    expect(
      await screen.findByText('Sent through the test messaging transport; no real message left the system.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveValue(
      'https://app.salis.test/estimate-approval?token=tok_whatsapp_456',
    )

    // Sending a link never requests/verifies OTP or claims the estimate is signed.
    expect(wire.otpRequest).not.toHaveBeenCalled()
    expect(wire.otpVerify).not.toHaveBeenCalled()
    expect(screen.queryByText('Signed and authorised')).toBeNull()
  })

  it.each([
    ['customer' as const],
    ['technician' as const],
  ])('hides the Send approval link option for unauthorized role %s while keeping in-person OTP intact', async (role) => {
    renderWithProviders(<CustomerApproval />, {
      role,
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Send by' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
  })

  it.each<[ApprovalLinkDeliveryOutcome, string]>([
    ['unavailable', 'Messaging is not set up for this garage. Copy the link and send it yourself.'],
    ['opted_out', 'The customer turned off estimate messages on this channel. Copy the link instead.'],
    ['no_phone', 'The customer record has no phone number. Copy the link instead.'],
    ['failed', 'The message could not be sent. Try again, or copy the link and send it yourself.'],
  ])('reports non-accepted delivery outcome %s and still shows the copyable link', async (outcome, expectedText) => {
    const user = userEvent.setup()
    wire.issueLink.mockResolvedValueOnce(issuedResponse('whatsapp', outcome))

    renderWithProviders(<CustomerApproval />, {
      role: 'owner',
      route: '/customer-approval?estimate=EST-9001',
    })

    await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))

    expect(await screen.findByText(expectedText)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveValue(
      'https://app.salis.test/estimate-approval?token=tok_secure_123',
    )
    expect(screen.getByRole('button', { name: /Copy link/ })).toBeInTheDocument()
  })

  it('copies the link to the clipboard when supported', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    wire.issueLink.mockResolvedValueOnce(issuedResponse('whatsapp', 'accepted'))

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-9001',
    })

    await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    await user.click(await screen.findByRole('button', { name: /Copy link/ }))

    expect(writeText).toHaveBeenCalledWith('https://app.salis.test/estimate-approval?token=tok_secure_123')
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('falls back to selecting the link and showing a manual-copy alert when clipboard copy fails', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'))
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    wire.issueLink.mockResolvedValueOnce(issuedResponse('sms', 'unavailable'))

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-9001',
    })

    await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Send by' }), 'sms')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))

    const linkInput = (await screen.findByRole('textbox', { name: 'Approval link' })) as HTMLInputElement
    const selectSpy = vi.spyOn(linkInput, 'select')

    await user.click(screen.getByRole('button', { name: /Copy link/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not copy the link. Select it and copy it yourself.',
    )
    expect(linkInput).toHaveFocus()
    expect(selectSpy).toHaveBeenCalled()
  })

  it('falls back cleanly when navigator.clipboard is unavailable', async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    })
    wire.issueLink.mockResolvedValueOnce(issuedResponse('whatsapp', 'accepted'))

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-9001',
    })

    await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))
    await user.click(await screen.findByRole('button', { name: /Copy link/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not copy the link. Select it and copy it yourself.',
    )
    expect(screen.getByRole('textbox', { name: 'Approval link' })).toHaveFocus()
  })

  it('shows an error alert if the approval-links API refuses the request', async () => {
    const user = userEvent.setup()
    wire.issueLink.mockRejectedValueOnce(
      new RepositoryError('forbidden' as never, 'You do not have permission to issue an approval link.', {
        status: 403,
      }),
    )

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-9001',
    })

    await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')
    await user.click(screen.getByRole('button', { name: /Send approval link/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to issue an approval link.',
    )
  })

  it('hides Send approval link for shop-approved, customer-signed, rejected, or expired estimates while keeping OTP open for shop-approved unsigned estimates', async () => {
    wire.estimateGet = () =>
      Promise.resolve({
        ...SENT_ESTIMATE,
        status: 'approved',
        customerSignedAt: null,
      })

    const first = renderWithProviders(<CustomerApproval />, {
      role: 'owner',
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(
      await screen.findByText('Shop approval is recorded. The customer signature is still required.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
    first.unmount()

    wire.estimateGet = () =>
      Promise.resolve({
        ...SENT_ESTIMATE,
        status: 'sent',
        customerSignedAt: '2026-12-01T10:30:00.000Z',
      })

    const second = renderWithProviders(<CustomerApproval />, {
      role: 'owner',
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(await screen.findByText('This estimate has already been signed by the customer.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
    second.unmount()

    wire.estimateGet = () =>
      Promise.resolve({
        ...SENT_ESTIMATE,
        status: 'rejected',
      })

    const third = renderWithProviders(<CustomerApproval />, {
      role: 'owner',
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(await screen.findByText('This estimate has already been declined.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send one-time code/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
    third.unmount()

    wire.estimateGet = () =>
      Promise.resolve({
        ...SENT_ESTIMATE,
        validUntil: '2020-01-01T00:00:00.000Z',
      })

    renderWithProviders(<CustomerApproval />, {
      role: 'owner',
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(await screen.findByText('This estimate has expired')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
  })

  it('renders the Send approval link option in Arabic/RTL and on mobile viewports', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    wire.issueLink.mockResolvedValueOnce(issuedResponse('whatsapp', 'accepted'))

    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      language: 'ar',
      route: '/customer-approval?estimate=EST-9001',
    })

    expect(await screen.findByText('Khalid Al-Harbi · Toyota Camry 2024')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: arabic('Send by') })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: arabic('Send approval link') }))

    expect(
      await screen.findByText(arabic('Sent. The provider accepted the message.')),
    ).toBeInTheDocument()
    const linkInput = screen.getByRole('textbox', { name: arabic('Approval link') })
    expect(linkInput).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('button', { name: arabic('Copy link') })).toBeInTheDocument()
  })
})

describe('CustomerApproval — when codes cannot be texted', () => {
  const RAW = 'One-time codes cannot be delivered. Phone codes need MESSAGING_TRANSPORT=unifonic and MESSAGING_PROVIDER_TOKEN.'
  const refuse = (messages?: { en: string; ar: string }) => {
    wire.estimateGet = () => Promise.resolve({ ...SENT_ESTIMATE, _version: 2 })
    wire.otpRequest.mockRejectedValue(new RepositoryError('external_dependency_unavailable', RAW, { status: 503, messages }))
  }

  it('points staff to the counter and never shows the server configuration text', async () => {
    refuse()
    renderWithProviders(<CustomerApproval />, { role: 'advisor', route: '/customer-approval?estimate=EST-9001' })
    await userEvent.click(await screen.findByRole('button', { name: /Send one-time code/ }))
    expect(await screen.findByText('SMS not connected')).toBeInTheDocument()
    expect(screen.getByText(/Take the customer's answer in person or by phone/)).toBeInTheDocument()
    expect(screen.queryByText(/MESSAGING_TRANSPORT/)).toBeNull()
  })

  it('shows the reason the server gave in the reader’s language', async () => {
    refuse({ en: 'This is a test environment.', ar: 'هذه بيئة اختبار.' })
    renderWithProviders(<CustomerApproval />, { role: 'advisor', language: 'ar', route: '/customer-approval?estimate=EST-9001' })
    await userEvent.click(await screen.findByRole('button', { name: arabic('Send one-time code') }))
    expect(await screen.findByText('هذه بيئة اختبار.')).toBeInTheDocument()
  })
})

describe('CustomerApproval — opened with no estimate', () => {
  it('sends staff to the estimates list', () => {
    renderWithProviders(<CustomerApproval />, { role: 'advisor', route: '/customer-approval' })
    expect(screen.getByRole('link', { name: 'Go to estimates' })).toHaveAttribute('href', expect.stringMatching(/\/estimates$/))
  })

  it('tells a customer to ask for a new link, and shows no staff list', () => {
    renderWithProviders(<CustomerApproval />, { role: 'customer', route: '/customer-approval' })
    expect(screen.getByText(/Ask your advisor to send you a new link/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Go to estimates' })).toBeNull()
  })
})
