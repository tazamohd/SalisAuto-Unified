import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Campaign send over a segment audience (the V5-SEG → campaigns wiring).
 *
 *  With the live API, the Send button opens a recipient choice: the provider
 *  default (what a send always meant) or a saved segment, whose
 *  consent-filtered audience the server resolves at the moment of sending.
 *  Pinned here: only computed segments are offered (a legacy typed-rule
 *  segment cannot name an audience), the chosen `segmentId` is what the API
 *  call carries, the default choice sends none, and the toast reports the
 *  server's consent arithmetic rather than a number this client made up.
 *  `server/tests/crm-campaigns.test.ts` proves the server half. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))
const sendCampaignMock = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get segmentsApi() {
      return live.api
    },
  }
})

vi.mock('@/screens/crm/campaign-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/crm/campaign-api')>()
  return { ...mod, sendCampaign: sendCampaignMock }
})

/* The design fixtures carry no row id, which would end `handleSend` before the
 * API call — the send wiring, not fixture ids, is what this suite pins. */
vi.mock('@/screens/registry/writes', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/registry/writes')>()
  return { ...mod, rowId: () => '01CAMPAIGNROWTEST00000001X' }
})

const COMPUTED = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FA1',
  name: 'Lapsed brake customers',
  criteria: { noVisitForDays: 180 },
  legacyRules: null,
  memberCount: 41,
  countedAt: '2026-10-01T08:00:00.000Z',
  version: 3,
  summary: { en: 'no visit in over 180 days', ar: 'لم يزر منذ أكثر من 180 يومًا' },
}
const LEGACY = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FA2',
  name: 'VIP customers',
  criteria: null,
  legacyRules: 'spent over 10,000',
  memberCount: 120,
  countedAt: null,
  version: 1,
  summary: null,
}

beforeEach(() => {
  sendCampaignMock.mockReset()
  live.api = {
    list: vi.fn().mockResolvedValue({ rows: [COMPUTED, LEGACY] }),
    get: vi.fn(),
    create: vi.fn(),
    replace: vi.fn(),
    remove: vi.fn(),
    preview: vi.fn(),
    members: vi.fn(),
    refresh: vi.fn(),
    audience: vi.fn(),
  }
})

async function openSendDialog() {
  const { WhatsAppCampaigns } = await import('@/screens/crm/Crm')
  const user = userEvent.setup()
  renderWithProviders(<WhatsAppCampaigns />, { role: 'owner' })
  await screen.findByText('New Customer Welcome')
  await user.click(screen.getByRole('button', { name: /Send/ }))
  const dialog = await screen.findByRole('dialog')
  return { user, dialog }
}

describe('Campaigns — send to a segment audience (live API)', () => {
  it('offers only computed segments beside the provider default', async () => {
    const { dialog } = await openSendDialog()
    const select = await screen.findByRole('combobox', { name: 'Recipients' })
    expect(dialog).toContainElement(select)
    expect(screen.getByRole('option', { name: /Handled by the provider/ })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Lapsed brake customers' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'VIP customers' })).toBeNull()
  })

  it('sends the chosen segmentId and reports the server’s consent arithmetic', async () => {
    sendCampaignMock.mockResolvedValue({
      segment: { segmentId: COMPUTED.id, channel: 'whatsapp', matched: 9, consented: 5, dispatched: 5 },
    })
    const { user } = await openSendDialog()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Recipients' }), COMPUTED.id)
    await user.click(screen.getByRole('button', { name: 'Send now' }))

    await waitFor(() => expect(sendCampaignMock).toHaveBeenCalledTimes(1))
    expect(sendCampaignMock).toHaveBeenCalledWith('01CAMPAIGNROWTEST00000001X', { segmentId: COMPUTED.id, message: undefined })
    expect(await screen.findByText('Campaign dispatched')).toBeInTheDocument()
    expect(screen.getByText(/5 \/ 9/)).toBeInTheDocument()
  })

  it('carries the typed message and surfaces the provider’s accepted count', async () => {
    sendCampaignMock.mockResolvedValue({
      segment: { segmentId: COMPUTED.id, channel: 'whatsapp', matched: 9, consented: 5, dispatched: 5 },
      dispatch: { accepted: 3, refused: 2, mock: false },
    })
    const { user } = await openSendDialog()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Recipients' }), COMPUTED.id)
    await user.type(screen.getByRole('textbox', { name: 'Message' }), 'Your brakes are due')
    await user.click(screen.getByRole('button', { name: 'Send now' }))

    await waitFor(() => expect(sendCampaignMock).toHaveBeenCalledTimes(1))
    expect(sendCampaignMock).toHaveBeenCalledWith('01CAMPAIGNROWTEST00000001X', {
      segmentId: COMPUTED.id,
      message: 'Your brakes are due',
    })
    expect(await screen.findByText(/3 accepted by the provider, 2 refused/)).toBeInTheDocument()
  })

  it('the provider default sends no segment at all', async () => {
    sendCampaignMock.mockResolvedValue({})
    const { user } = await openSendDialog()
    await user.click(screen.getByRole('button', { name: 'Send now' }))

    await waitFor(() => expect(sendCampaignMock).toHaveBeenCalledTimes(1))
    expect(sendCampaignMock).toHaveBeenCalledWith('01CAMPAIGNROWTEST00000001X', { segmentId: undefined, message: undefined })
  })
})
