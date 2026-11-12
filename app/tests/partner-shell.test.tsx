import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { PartnerMe } from '@contract'
import { arabic, renderWithProviders } from './helpers/render'

/** The partner chrome and the overview inside it, against a faked partner
 *  client: the real one is null without an API URL, and what is under test is
 *  how the shell and the overview behave for each answer `/partner/me` gives. */
const api = vi.hoisted(() => ({
  me: vi.fn(),
  links: vi.fn(),
  requestLink: vi.fn(),
  respondToLink: vi.fn(),
  revokeLink: vi.fn(),
}))

vi.mock('@/data/repository/apis-partner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-partner')>()),
  partnerApi: api,
}))

const { PartnerShell } = await import('@/components/shell/PartnerShell')
const { PartnerHome } = await import('@/screens/partner/PartnerHome')
const { RepositoryError } = await import('@/data/repository/types')

const ME: PartnerMe = {
  organization: {
    id: '01HPARTNER0000000000000001',
    orgId: '01HHOME00000000000000001',
    kind: 'insurer',
    name: 'Example Insurance',
    nameAr: 'مثال للتأمين',
    crNumber: '1010000000',
    vatNumber: null,
    city: null,
    status: 'active',
    slug: 'example-insurance',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  member: {
    id: '01HMEMBER00000000000000001',
    userId: '01HUSER000000000000000001',
    name: 'Reviewer One',
    email: 'reviewer@example.test',
    role: 'ins_manager',
    approvalLimitHalalas: 6_000_000,
    requestLimitHalalas: null,
    scope: { vehicleIds: [] },
    grants: { partnerportal: 'v', partnerlinks: 'vce' },
  },
  mfaRequired: true,
  mfaEnrolled: true,
  linkedWorkshops: [],
  pendingLinks: 1,
}

const LINK = {
  id: '01HLINK0000000000000000001',
  partnerOrgId: ME.organization.id,
  partnerName: ME.organization.name,
  partnerKind: 'insurer' as const,
  workshopOrgId: '01HWORKSHOP0000000000000001',
  workshopName: 'Example Workshop',
  workshopSlug: 'example-workshop',
  status: 'pending_partner' as const,
  initiatedBy: 'workshop' as const,
  invitedByName: null,
  respondedAt: null,
  createdAt: '2026-02-01T00:00:00.000Z',
}

function mount(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <PartnerShell>
      <PartnerHome />
    </PartnerShell>,
    { role: 'partner', language, route: '/partner' },
  )
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  api.me.mockResolvedValue(ME)
  api.links.mockResolvedValue([LINK])
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})
afterEach(() => vi.restoreAllMocks())

describe('PartnerShell and the overview', () => {
  it('names the organisation and the member, and shows the real pending count on the bell', async () => {
    mount()
    expect((await screen.findAllByText('Example Insurance')).length).toBeGreaterThan(0)
    expect(screen.getByText('Reviewer One')).toBeInTheDocument()
    /* One bell per composition (phone bar, top bar); the unused one is hidden by CSS. */
    expect(screen.getAllByRole('button', { name: 'Notifications: 1' }).length).toBeGreaterThan(0)
  })

  it('offers only destinations whose screens exist: the insurer portal registered five, and nothing of the other kinds', async () => {
    mount()
    await screen.findAllByText('Example Insurance')
    const sidebar = document.querySelector('[data-shell-nav="sidebar"]') as HTMLElement
    const links = Array.from(sidebar.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(links).toContain('/partner')
    /* The insurer portal's destinations are present; the claim and survey detail
     * screens are reached from their lists and have no nav item of their own. */
    expect(links.filter((href) => href?.startsWith('/partner/insurer/')).sort()).toEqual([
      '/partner/insurer/claims',
      '/partner/insurer/network',
      '/partner/insurer/payments',
      '/partner/insurer/settings',
      '/partner/insurer/surveys',
    ])
    expect(links.some((href) => href?.startsWith('/partner/fleet/') || href?.startsWith('/partner/supplier/'))).toBe(false)
  })

  it('lists the workshop link waiting for an answer and accepts it for a member who may', async () => {
    api.respondToLink.mockResolvedValue({ id: LINK.id, status: 'active' })
    mount()
    expect(await screen.findByText('Example Workshop')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Accept' })[0])
    await waitFor(() => expect(api.respondToLink).toHaveBeenCalledWith(LINK.id, 'accept'))
  })

  it('hides the answer buttons from a member without the edit grant', async () => {
    api.me.mockResolvedValue({ ...ME, member: { ...ME.member, grants: { partnerportal: 'v', partnerlinks: 'v' } } })
    mount()
    expect(await screen.findByText('Example Workshop')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    expect(screen.queryByLabelText('Ask a workshop to link')).toBeNull()
  })

  it('points a member who has not turned on two-step verification at the setup screen', async () => {
    api.me.mockResolvedValue({ ...ME, mfaEnrolled: false })
    mount()
    const link = await screen.findByRole('link', { name: 'Set it up' })
    expect(link).toHaveAttribute('href', '/partner/security')
  })

  it('sends a link request and offers Undo that withdraws it', async () => {
    api.requestLink.mockResolvedValue({ id: 'link-new', status: 'pending_workshop' })
    api.revokeLink.mockResolvedValue({ id: 'link-new', status: 'revoked' })
    mount()
    await screen.findByText('Example Workshop')
    fireEvent.change(screen.getByLabelText('Ask a workshop to link'), { target: { value: 'Example-Workshop' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }))
    await waitFor(() => expect(api.requestLink).toHaveBeenCalledWith('example-workshop'))
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(api.revokeLink).toHaveBeenCalledWith('link-new'))
  })

  it('says why when the account is not a partner member, using the server wording in the session language', async () => {
    api.me.mockRejectedValue(
      new RepositoryError('forbidden', 'x', {
        status: 403,
        field: 'not_a_partner',
        messages: { en: 'English reason', ar: 'سبب بالعربية' },
      }),
    )
    mount('ar')
    expect(await screen.findByText('سبب بالعربية')).toBeInTheDocument()
    expect(screen.getByText(arabic('This area is for partner organisations'))).toBeInTheDocument()
  })

  it('offers a retry, not a dead end, when the server cannot be reached', async () => {
    api.me.mockRejectedValueOnce(new RepositoryError('internal', 'down', { status: 0 }))
    mount()
    const retry = await screen.findByRole('button', { name: 'Reconnect' })
    fireEvent.click(retry)
    await waitFor(() => expect(api.me).toHaveBeenCalledTimes(2))
    expect((await screen.findAllByText('Example Insurance')).length).toBeGreaterThan(0)
  })

  it('draws the Arabic organisation name and role in an Arabic session', async () => {
    mount('ar')
    expect((await screen.findAllByText('مثال للتأمين')).length).toBeGreaterThan(0)
    expect(screen.getByText('مدير المطالبات')).toBeInTheDocument()
  })
})
