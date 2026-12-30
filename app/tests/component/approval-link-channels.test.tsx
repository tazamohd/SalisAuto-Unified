import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { OtpChannelAvailability } from '@contract/auth'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
import { EstimateCustomerPanel } from '@/screens/workshop/EstimateCustomerPanel'
import { SendApprovalLinkCard } from '@/screens/workshop/SendApprovalLinkCard'

/** Sending an approval link starts on SMS and offers only what the server can
 *  send (RA6): both ways, one way with no choice to make, or none — where the
 *  link is copied instead. Before sending, staff see the last four digits of
 *  the number; when a link could not be created, what became of the draft. */

const wire = vi.hoisted(() => ({ issue: vi.fn(), update: vi.fn(), channels: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    isLive: true,
    approvalLinks: { issue: wire.issue, revoke: vi.fn() },
    repository: { ...mod.repository, estimates: { ...mod.repository.estimates, update: wire.update } },
  }
})

vi.mock('@/providers/phone-auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/providers/phone-auth')>()),
  fetchOtpChannels: () => wire.channels(),
}))

/* The on-behalf action shows only on a build with a server to record it. */
vi.mock('@/lib/customerSigning', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/customerSigning')>()),
  signingApi: { signOnBehalf: vi.fn(), signWithPin: vi.fn(), signWithPasskey: vi.fn() },
}))

const ID = '01JEST00000000000000009001'
const URL = 'https://app.salis.test/estimate-approval?token=tok'
const PHONE = '+966 50 000 4567'
const SMS_ONLY: OtpChannelAvailability = { sms: true, whatsapp: false, email: false }
const BOTH: OtpChannelAvailability = { sms: true, whatsapp: true, email: true }
const NONE: OtpChannelAvailability = { sms: false, whatsapp: false, email: true }

const link = (channel: 'sms' | 'whatsapp' | null) => ({
  id: 'LINK_1',
  token: 'tok',
  url: URL,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  estimateVersion: 2,
  delivery: channel ? { channel, outcome: 'accepted' } : null,
})

beforeEach(() => {
  vi.clearAllMocks()
  wire.channels.mockResolvedValue(BOTH)
})
afterEach(() => vi.unstubAllGlobals())

type Lang = 'en' | 'ar'
const panel = (status = 'sent', language: Lang = 'en') =>
  renderWithProviders(
    <EstimateCustomerPanel estimate={{ _id: ID, id: 'EST-9001', status, customerSignedAt: null }} customerPhone={PHONE} />,
    { role: 'advisor', language },
  )
const card = (over: { draft?: boolean } = {}, language: Lang = 'en') =>
  renderWithProviders(<SendApprovalLinkCard targetId={ID} loadingEstimate={false} customerPhone={PHONE} {...over} />, {
    role: 'advisor',
    language,
  })

describe('the estimate board’s customer panel', () => {
  it('offers both ways, starting on SMS, and shows only the last four digits', async () => {
    wire.issue.mockResolvedValue(link('sms'))
    panel()
    expect(await screen.findByRole('radio', { name: 'SMS' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'WhatsApp' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Goes by SMS to the number ending in 4567.')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('50 000')

    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(wire.issue).toHaveBeenCalledWith(ID, { channel: 'sms' })
    expect(await screen.findByText('Sent. The provider accepted the message.')).toBeInTheDocument()
    expect(screen.getByText('Link sent')).toBeInTheDocument()
  })

  it('shows no choice when SMS is the only way', async () => {
    wire.channels.mockResolvedValue(SMS_ONLY)
    wire.issue.mockResolvedValue(link('sms'))
    panel()
    await waitFor(() => expect(screen.queryByRole('radio')).toBeNull())
    expect(screen.queryByText('Send by')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(wire.issue).toHaveBeenCalledWith(ID, { channel: 'sms' })
  })

  it('with no way to send, says so, copies the link instead and keeps the on-behalf signature', async () => {
    wire.channels.mockResolvedValue(NONE)
    wire.issue.mockResolvedValue(link(null))
    const user = userEvent.setup()
    panel()
    expect(await screen.findByText(/Messages are not connected on this server/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send approval link/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Sign on the customer/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(wire.issue).toHaveBeenCalledWith(ID, undefined)
    expect(await screen.findByRole('textbox', { name: 'Approval link' })).toHaveValue(URL)
    expect(await navigator.clipboard.readText()).toBe(URL)
    /* Nothing was sent, so nothing says it was. */
    expect(screen.getByText('Link created')).toBeInTheDocument()
    expect(screen.queryByText('Link sent')).toBeNull()
  })

  it('says a draft is now marked as sent when only the link failed, and does not mark it twice', async () => {
    wire.update.mockResolvedValue({ id: 'EST-9001', status: 'sent' })
    wire.issue.mockRejectedValueOnce(new RepositoryError('internal', 'boom', { status: 500 })).mockResolvedValueOnce(link('sms'))
    panel('draft')
    await userEvent.click(await screen.findByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText('The estimate is marked as sent, but the customer has no link yet. Try again.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText('Sent. The provider accepted the message.')).toBeInTheDocument()
    expect(wire.update).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/The estimate is marked as sent/)).toBeNull()
  })

  it('says a draft is still a draft when it could not be put forward', async () => {
    wire.update.mockRejectedValue(new RepositoryError('rule_violated', 'No lines.', { status: 422 }))
    panel('draft')
    await userEvent.click(await screen.findByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByText('The estimate is still a draft. Nothing was sent.')).toBeInTheDocument()
    expect(wire.issue).not.toHaveBeenCalled()
  })
})

describe('the customer-approval screen’s send card', () => {
  it('offers both ways, starting on SMS, with the last four digits', async () => {
    wire.issue.mockResolvedValue(link('sms'))
    card()
    expect(await screen.findByRole('combobox', { name: 'Send by' })).toHaveValue('sms')
    expect(screen.getByText('Goes by SMS to the number ending in 4567.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Send approval link/ }))
    expect(wire.issue).toHaveBeenCalledWith(ID, { channel: 'sms' })
  })

  it('shows no choice when SMS is the only way', async () => {
    wire.channels.mockResolvedValue(SMS_ONLY)
    card()
    await waitFor(() => expect(screen.queryByRole('combobox')).toBeNull())
    expect(screen.getByRole('button', { name: /Send approval link/ })).toBeEnabled()
  })

  it('copies the link when no message can be sent', async () => {
    wire.channels.mockResolvedValue(NONE)
    wire.issue.mockResolvedValue(link(null))
    const user = userEvent.setup()
    card()
    expect(await screen.findByText(/Messages are not connected on this server/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(wire.issue).toHaveBeenCalledWith(ID, undefined)
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it.each([
    [new RepositoryError('rule_violated', 'No phone.', { status: 422 }), /The estimate is still a draft/],
    [new RepositoryError('network', 'offline'), /may already be marked as sent/],
  ])('says what became of a draft (%s)', async (cause, text) => {
    wire.issue.mockRejectedValue(cause)
    card({ draft: true })
    await userEvent.click(await screen.findByRole('button', { name: /Send approval link/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
  })
})

describe('in Arabic, on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })

  it.each<[string, OtpChannelAvailability, number]>([
    ['both', BOTH, 2],
    ['SMS only', SMS_ONLY, 0],
  ])('the panel with %s', async (_name, channels, choices) => {
    wire.channels.mockResolvedValue(channels)
    panel('sent', 'ar')
    await waitFor(() => expect(screen.queryAllByRole('radio')).toHaveLength(choices))
    expect(screen.getByText(/^يُرسل عبر .+ إلى الرقم المنتهي بـ 4567\.$/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /رابط/ })).toBeEnabled()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('the panel with none', async () => {
    wire.channels.mockResolvedValue(NONE)
    panel('sent', 'ar')
    expect(await screen.findByText(/خدمة الرسائل غير مرتبطة على هذا الخادم/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /نسخ الرابط/ })).toBeEnabled()
    expect(document.body.textContent).not.toContain('Messages are not connected')
  })

  it.each<[string, OtpChannelAvailability, number]>([
    ['both', BOTH, 1],
    ['SMS only', SMS_ONLY, 0],
    ['none', NONE, 0],
  ])('the card with %s', async (_name, channels, pickers) => {
    wire.channels.mockResolvedValue(channels)
    card({}, 'ar')
    await waitFor(() => expect(screen.queryAllByRole('combobox')).toHaveLength(pickers))
    expect(
      await screen.findByText(channels.sms ? /إلى الرقم المنتهي بـ 4567/ : /خدمة الرسائل غير مرتبطة/),
    ).toBeInTheDocument()
  })
})
