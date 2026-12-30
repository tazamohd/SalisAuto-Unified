import { afterEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { Onboarding } from '@/screens/auth/Onboarding'
import { STORAGE_KEYS } from '@/lib/storage'
import { renderWithProviders } from './helpers/render'

/** The wizard is the board's four steps (`WorkshopSetup.dc.html`): business
 *  details, branch and bays with the working week, team, ready. With a
 *  signed-in session each step writes through a route that already exists —
 *  `PATCH /organization`, `PATCH /branches/:id`, `POST /service-bays`, `PATCH /org-settings/org`, `POST /admin/staff` in
 *  invite mode, and the logo through `POST /documents/upload` then
 *  `PUT /brand-profile` — refusing a malformed CR or VAT without spending the
 *  request. Without one, nothing is stored, the regions that need a session
 *  say they are not available, and the review says nothing was stored. Fields
 *  are controlled, so Back never loses input. */

const live = vi.hoisted(() => ({
  /** `organizationApi` as the screen sees it; null is a build with no API. */
  api: null as null | { taxProfile: ReturnType<typeof vi.fn>; updateProfile: ReturnType<typeof vi.fn> },
  settings: null as null | { admin: ReturnType<typeof vi.fn>; saveOrg: ReturnType<typeof vi.fn> },
  branding: null as null | { state: ReturnType<typeof vi.fn>; saveProfile: ReturnType<typeof vi.fn> },
  documents: null as null | { uploadDocument: ReturnType<typeof vi.fn> },
  createStaff: vi.fn(),
  authenticated: false,
  /** The main branch and the bays the server holds; the bays grow as added. */
  branches: [] as Record<string, unknown>[],
  bays: 0,
  branchReadFails: 0,
  updateBranch: vi.fn(),
  createBay: vi.fn(),
  registration: null as null | { read: ReturnType<typeof vi.fn> },
}))

vi.mock('@/data/repository/apis-registration', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-registration')>()),
  get registrationApi() {
    return live.registration
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: {
      ...actual.repository,
      branches: {
        list: async () => {
          if (live.branchReadFails > 0) {
            live.branchReadFails -= 1
            throw new Error('down')
          }
          return ({ rows: live.branches, page: { total: live.branches.length } })
        },
        update: (...args: unknown[]) => live.updateBranch(...args),
      },
      serviceBays: {
        list: async () => ({ rows: [], page: { total: live.bays } }),
        create: (...args: unknown[]) => live.createBay(...args),
      },
    },
    get organizationApi() {
      return live.api
    },
    get orgSettingsApi() {
      return live.settings
    },
    get brandingApi() {
      return live.branding
    },
    get adminRemainderApi() {
      return live.documents
    },
  }
})

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/admin/api')>()
  return { ...actual, createStaff: (...args: unknown[]) => live.createStaff(...args) }
})

vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => {
      const session = actual.useSession()
      return live.authenticated ? { ...session, status: 'authenticated' as const } : session
    },
  }
})

afterEach(() => {
  live.api = null
  live.settings = null
  live.branding = null
  live.documents = null
  live.createStaff.mockReset()
  live.updateBranch.mockReset()
  live.createBay.mockReset()
  live.registration = null
  live.branches = []
  live.bays = 0
  live.branchReadFails = 0
  live.authenticated = false
})

function signIn(profile: Record<string, unknown> = {}) {
  live.authenticated = true
  live.branches = [{ _id: 'br1', _version: 1, name: 'Main Branch', nameAr: '', city: '', isMain: true }]
  live.updateBranch.mockImplementation(async (id: string, patch: Record<string, unknown>) => {
    const row = live.branches.find((b) => b._id === id)!
    Object.assign(row, patch, { _version: (row._version as number) + 1 })
    return { ...row }
  })
  live.createBay.mockImplementation(async (input: unknown) => {
    live.bays += 1
    return input
  })
  live.registration = { read: vi.fn().mockResolvedValue({ registration: null }) }
  live.api = {
    taxProfile: vi.fn().mockResolvedValue({ name: '', nameAr: null, crNumber: null, vatNumber: null, ...profile }),
    updateProfile: vi.fn().mockResolvedValue({}),
  }
  live.settings = {
    admin: vi.fn().mockResolvedValue({ org: { _version: 3 }, branches: [] }),
    saveOrg: vi.fn().mockResolvedValue({}),
  }
  return live.api
}

function mount() {
  return renderWithProviders(
    <Routes>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route: '/onboarding' }
  )
}

type User = ReturnType<typeof userEvent.setup>
const cont = (user: User) => user.click(screen.getByRole('button', { name: 'Continue' }))
const heading = () => screen.getByRole('heading', { level: 1 })
const stepIs = (n: number) => expect(document.body.textContent).toContain(`Step ${n} of 4`)

describe('Onboarding', () => {
  it('says which step this is, with the board’s four steps and one title', () => {
    mount()
    expect(heading()).toHaveTextContent('Business details')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(document.body.textContent).toContain('Welcome to SALIS AUTO')
    stepIs(1)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    const stepper = screen.getByRole('list', { name: 'Workshop setup steps' })
    const items = within(stepper).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Business details'),
      expect.stringContaining('Branch and bays'),
      expect.stringContaining('Team'),
      expect.stringContaining('Ready'),
    ])
    expect(items[0]).toHaveAttribute('aria-current', 'step')
  })

  it('refuses to continue past a malformed registration, and spends no request on it', async () => {
    const api = signIn()
    const user = userEvent.setup()
    mount()
    const cr = await screen.findByLabelText('Commercial Registration')

    await user.type(cr, '123')
    await cont(user)

    expect(screen.getByText('Check the highlighted fields.')).toBeInTheDocument()
    stepIs(1)
    expect(api.updateProfile).not.toHaveBeenCalled()
  })

  it('counts a number while it is typed, and calls it wrong only when it is', async () => {
    const user = userEvent.setup()
    mount()
    const cr = screen.getByLabelText('Commercial Registration')
    const vat = screen.getByLabelText('VAT Number')
    expect(vat).toHaveAccessibleDescription('15 digits, starting and ending with 3')

    await user.type(cr, '123')
    expect(cr).toHaveAccessibleDescription('3 / 10')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.type(cr, '4567890')
    expect(cr).toHaveAccessibleDescription('The number looks right.')
    await user.type(cr, '1')
    expect(screen.getByRole('alert')).toHaveTextContent('The commercial registration is 10 digits.')
    expect(cr).toHaveAttribute('aria-invalid', 'true')
    await user.type(cr, '{Backspace}')
    expect(screen.queryByRole('alert')).toBeNull()

    await user.type(vat, '1')
    expect(screen.getByRole('alert')).toHaveTextContent('The VAT number is 15 digits, starting and ending with 3.')
    await user.clear(vat)
    await user.type(vat, '30000000000000')
    expect(vat).toHaveAccessibleDescription('14 / 15')
    await user.type(vat, '3')
    expect(vat).toHaveAccessibleDescription('The number looks right.')
  })

  it('takes Arabic digits, and a number pasted with spaces', async () => {
    const user = userEvent.setup()
    mount()
    const cr = screen.getByLabelText('Commercial Registration')
    await user.type(cr, '١٠١٠١٢٣٤٥٦')
    expect(cr).toHaveValue('1010123456')
    await user.clear(cr)
    await user.click(cr)
    await user.paste('1010 123-456')
    expect(cr).toHaveValue('1010123456')
  })

  it('takes the reader to the number that stopped them, and to the title of a new step', async () => {
    const user = userEvent.setup()
    mount()
    const vat = screen.getByLabelText('VAT Number')
    await user.type(vat, '31')
    await cont(user)
    expect(vat).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('The VAT number is 15 digits, starting and ending with 3.')
    await user.clear(vat)
    await cont(user)
    stepIs(2)
    expect(heading()).toHaveFocus()
  })

  it('fills the first step from what registration recorded, and writes back what is typed', async () => {
    const api = signIn({ name: 'Salis Riyadh', crNumber: '1010123456' })
    const user = userEvent.setup()
    mount()

    expect(await screen.findByLabelText('Trade name — English')).toHaveValue('Salis Riyadh')
    expect(screen.getByLabelText('Commercial Registration')).toHaveValue('1010123456')

    await user.type(screen.getByLabelText('VAT Number'), '300000000000003')
    await cont(user)

    await waitFor(() => stepIs(2))
    expect(api.updateProfile).toHaveBeenCalledTimes(1)
    expect(api.updateProfile).toHaveBeenCalledWith({
      name: 'Salis Riyadh',
      nameAr: null,
      crNumber: '1010123456',
      vatNumber: '300000000000003',
    })
  })

  it('fills in the commercial registration typed at sign-up', async () => {
    signIn({ name: 'Salis Riyadh' })
    window.sessionStorage.setItem(STORAGE_KEYS.pendingCrNumber, '1010123456')
    mount()
    expect(await screen.findByDisplayValue('1010123456')).toBeInTheDocument()
    window.sessionStorage.removeItem(STORAGE_KEYS.pendingCrNumber)
  })

  it('says a refused save in the catalogue wording, never the server’s sentence', async () => {
    const api = signIn({ name: 'Salis Riyadh' })
    api.updateProfile.mockRejectedValue(new RepositoryError('forbidden', 'Organization-wide settings are changed by an owner.', { status: 403 }))
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)

    expect(await screen.findByText('Your role cannot change this. Ask the workshop owner.')).toBeInTheDocument()
    expect(screen.queryByText('Organization-wide settings are changed by an owner.')).toBeNull()
    stepIs(1)
  })

  it('shows the logo picker as not available without a session, never a picker that stores nothing', () => {
    mount()
    expect(screen.getByRole('group', { name: 'Workshop logo · Not available yet' })).toBeInTheDocument()
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })

  it('uploads the logo and writes it onto the brand profile', async () => {
    signIn({ name: 'Salis Riyadh', nameAr: 'سلس الرياض' })
    live.documents = { uploadDocument: vi.fn().mockResolvedValue({ _id: 'DOC1' }) }
    live.branding = {
      state: vi.fn().mockResolvedValue({
        profile: null,
        branches: [],
        defaults: { colours: { primary: 'primary', accent: 'accent', text: 'text' }, layout: {}, optionalBlocks: [], lockedBlocks: {} },
      }),
      saveProfile: vi.fn().mockResolvedValue({}),
    }
    mount()
    await screen.findByLabelText('Trade name — English')
    const file = new File(['png'], 'logo.png', { type: 'image/png' })
    fireEvent.change(document.getElementById('ob-logo') as HTMLInputElement, { target: { files: [file] } })

    expect(await screen.findByText(/Logo saved/)).toBeInTheDocument()
    expect(live.documents.uploadDocument).toHaveBeenCalledWith(file, { title: 'Workshop logo', category: 'other' })
    expect(live.branding.saveProfile).toHaveBeenCalledWith(
      expect.objectContaining({ logoDocumentId: 'DOC1', nameAr: 'سلس الرياض', nameEn: 'Salis Riyadh' })
    )
  })

  it('refuses a logo the server would refuse, before uploading it', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.documents = { uploadDocument: vi.fn() }
    live.branding = { state: vi.fn(), saveProfile: vi.fn() }
    mount()
    await screen.findByLabelText('Trade name — English')
    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })
    fireEvent.change(document.getElementById('ob-logo') as HTMLInputElement, { target: { files: [svg] } })

    expect(await screen.findByText('Use a PNG, JPEG or WebP image.')).toBeInTheDocument()
    expect(live.documents.uploadDocument).not.toHaveBeenCalled()
  })

  it('advances with the values and comes back to them', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Trade name — English'), 'Salis Riyadh')
    await cont(user)
    stepIs(2)
    expect(heading()).toHaveTextContent('Branch and bays')

    await user.click(screen.getByRole('button', { name: 'Back' }))
    stepIs(1)
    expect(screen.getByLabelText('Trade name — English')).toHaveValue('Salis Riyadh')
  })

  it('counts bays with the board’s stepper, left to right and bounded', async () => {
    const user = userEvent.setup()
    mount()
    await cont(user)
    const bays = document.getElementById('ob-bays') as HTMLOutputElement
    expect(bays).toHaveTextContent('4')
    expect(bays).toHaveAttribute('dir', 'ltr')

    await user.click(screen.getByRole('button', { name: 'More bays' }))
    expect(bays).toHaveTextContent('5')
    for (let i = 0; i < 5; i += 1) await user.click(screen.getByRole('button', { name: 'Fewer bays' }))
    expect(bays).toHaveTextContent('1')
    expect(screen.getByRole('button', { name: 'Fewer bays' })).toBeDisabled()
  })

  it('keeps the branch step as it was left', async () => {
    const user = userEvent.setup()
    mount()
    await cont(user)
    await user.type(screen.getByLabelText('Branch Name'), 'Main Workshop')
    await user.click(screen.getByRole('button', { name: 'More bays' }))
    await cont(user)
    await user.click(screen.getByRole('button', { name: 'Back' }))

    stepIs(2)
    expect(screen.getByLabelText('Branch Name')).toHaveValue('Main Workshop')
    expect(document.getElementById('ob-bays')).toHaveTextContent('5')
  })

  it('has real toggles for the working days on the branch step', async () => {
    const user = userEvent.setup()
    mount()
    await cont(user)
    const group = screen.getByRole('group', { name: 'Working days' })
    const buttons = within(group).getAllByRole('button')
    expect(buttons).toHaveLength(7)
    expect(buttons.filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(6)

    const friday = within(group).getByRole('button', { name: 'Friday' })
    expect(friday).toHaveAttribute('aria-pressed', 'false')
    await user.click(friday)
    expect(friday).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Opens')).toHaveValue('08:00')
    expect(screen.getByLabelText('Closes')).toHaveValue('18:00')
  })

  it('will not continue with no working day', async () => {
    const user = userEvent.setup()
    mount()
    await cont(user)
    const group = screen.getByRole('group', { name: 'Working days' })
    for (const day of within(group).getAllByRole('button')) {
      if (day.getAttribute('aria-pressed') === 'true') await user.click(day)
    }
    await cont(user)
    expect(screen.getByText('Pick at least one working day.')).toBeInTheDocument()
    stepIs(2)
  })

  it('writes the working week to the organization settings, Saturday to Thursday open', async () => {
    signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))

    expect(live.settings!.saveOrg).toHaveBeenCalledTimes(1)
    const [patch, version] = live.settings!.saveOrg.mock.calls[0] as [{ businessHours: { day: number; closed: boolean; opensAt: string | null }[] }, number]
    expect(version).toBe(3)
    expect(patch.businessHours).toHaveLength(7)
    expect(patch.businessHours.find((d) => d.day === 5)).toEqual({ day: 5, closed: true, opensAt: null, closesAt: null })
    expect(patch.businessHours.find((d) => d.day === 6)).toEqual({ day: 6, closed: false, opensAt: '08:00', closesAt: '18:00' })
  })

  it('without a session, the team step says invitations are not available and offers no send', async () => {
    const user = userEvent.setup()
    mount()
    await cont(user)
    await cont(user)
    stepIs(3)
    expect(heading()).toHaveTextContent('Invite your team')
    expect(screen.getByRole('group', { name: 'Invite your team · Not available yet' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'WhatsApp invite · Not available yet' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send invites' })).toBeNull()
  })

  it('invites the team by email through the staff route, one call per person', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.createStaff.mockResolvedValue({ mode: 'invite', user: {}, expiresAt: '2026-12-01T00:00:00Z' })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))

    const list = screen.getByRole('list', { name: 'Team members' })
    await user.type(within(list).getByLabelText('Name'), 'Saeed')
    await user.type(within(list).getByLabelText('Email'), 'saeed@workshop.sa')
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    const names = within(list).getAllByLabelText('Name')
    await user.type(names[1] as HTMLElement, 'Mona')
    await user.type(within(list).getAllByLabelText('Email')[1] as HTMLElement, 'mona@workshop.sa')
    await user.selectOptions(within(list).getAllByLabelText('Role')[1] as HTMLElement, 'frontdesk')
    await user.click(screen.getByRole('button', { name: 'Send invites' }))

    await waitFor(() => stepIs(4))
    expect(live.createStaff).toHaveBeenCalledTimes(2)
    expect(live.createStaff).toHaveBeenCalledWith({ name: 'Saeed', email: 'saeed@workshop.sa', role: 'technician', mode: 'invite' })
    expect(live.createStaff).toHaveBeenCalledWith({ name: 'Mona', email: 'mona@workshop.sa', role: 'frontdesk', mode: 'invite' })
    expect(document.body.textContent).toContain('2 invitations sent')
  })

  it('keeps a refused invitation on the step, says why, and does not resend the ones that went', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.createStaff
      .mockResolvedValueOnce({ mode: 'invite', user: {}, expiresAt: '2026-12-01T00:00:00Z' })
      .mockRejectedValueOnce(new RepositoryError('conflict', 'That email address already has an account in this organization.', { status: 409 }))
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))

    const list = screen.getByRole('list', { name: 'Team members' })
    await user.type(within(list).getByLabelText('Name'), 'Saeed')
    await user.type(within(list).getByLabelText('Email'), 'saeed@workshop.sa')
    await user.click(screen.getByRole('button', { name: 'Add member' }))
    await user.type(within(list).getAllByLabelText('Name')[1] as HTMLElement, 'Mona')
    await user.type(within(list).getAllByLabelText('Email')[1] as HTMLElement, 'taken@workshop.sa')
    await user.click(screen.getByRole('button', { name: 'Send invites' }))

    expect(await screen.findByText('That email address already has an account in this workshop.')).toBeInTheDocument()
    expect(screen.getByText('Invitation sent by email')).toBeInTheDocument()
    stepIs(3)

    live.createStaff.mockResolvedValueOnce({ mode: 'invite', user: {}, expiresAt: '2026-12-01T00:00:00Z' })
    const email = within(list).getAllByLabelText('Email')[1] as HTMLElement
    await user.clear(email)
    await user.type(email, 'mona@workshop.sa')
    await user.click(screen.getByRole('button', { name: 'Send invites' }))
    await waitFor(() => stepIs(4))
    expect(live.createStaff).toHaveBeenCalledTimes(3)
  })

  it('lets the team step be skipped without sending anything', async () => {
    signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    stepIs(4)
    expect(live.createStaff).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Import customers and vehicles' })).toHaveAttribute('href', '/data-import-export')
    expect(screen.getByRole('link', { name: 'Open e-invoicing settings' })).toHaveAttribute('href', '/zatca-settings')
  })

  it('reviews what was entered, admits nothing was stored, and finishes on the dashboard', async () => {
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Trade name — English'), 'Salis Riyadh')
    await cont(user)
    await user.type(screen.getByLabelText('Branch Name'), 'Main Workshop')
    await cont(user)
    await cont(user)
    stepIs(4)
    expect(heading()).toHaveTextContent('Review and start')
    expect(screen.getByText('Salis Riyadh')).toBeInTheDocument()
    expect(document.body.textContent).toContain('Main Workshop')
    expect(screen.getByText(/nothing you entered was stored/)).toBeInTheDocument()
    expect(screen.queryByText('Workspace ready')).toBeNull()
    expect(screen.getByRole('region', { name: 'Suggestion only' })).toHaveTextContent('saved as CSV')
    /* Importing needs an account, so there is nowhere to send this reader yet. */
    expect(screen.queryByRole('link', { name: 'Import customers and vehicles' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Open dashboard' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  const toReview = async (user: User) => {
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    stepIs(4)
  }
  const row = (label: string) => within(screen.getByRole('main')).getByText(label).closest('li') as HTMLElement

  it('stores the city, the branch name and the bays, and marks each one saved', async () => {
    signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    mount()
    await user.selectOptions(await screen.findByLabelText('City'), 'Jeddah')
    await cont(user)
    await waitFor(() => stepIs(2))
    expect(live.updateBranch).toHaveBeenCalledWith('br1', { city: 'Jeddah' }, { version: 1 })

    const name = screen.getByLabelText('Branch Name')
    expect(name).toHaveValue('Main Branch')
    await user.clear(name)
    await user.type(name, 'Olaya')
    await user.click(screen.getByRole('button', { name: 'Fewer bays' }))
    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.updateBranch).toHaveBeenLastCalledWith('br1', { name: 'Olaya' }, { version: 2 })
    expect(live.createBay.mock.calls.map(([bay]) => bay)).toEqual([
      { name: 'Bay 1', nameAr: 'مسار الخدمة 1' },
      { name: 'Bay 2', nameAr: 'مسار الخدمة 2' },
      { name: 'Bay 3', nameAr: 'مسار الخدمة 3' },
    ])

    await user.click(screen.getByRole('button', { name: 'Skip' }))
    for (const label of ['City', 'Branch and bays', 'Working hours']) {
      expect(row(label)).toHaveTextContent('Saved')
      expect(row(label)).not.toHaveTextContent('Not stored')
    }
    expect(row('City')).toHaveTextContent('Jeddah')
    expect(row('Branch and bays')).toHaveTextContent('Olaya · 3 bays')
  })

  it('finishes the bays a failure left out, without adding the others twice', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.createBay
      .mockImplementationOnce(async () => void (live.bays += 1))
      .mockRejectedValueOnce(new RepositoryError('network', 'down', { status: 0 }))
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    expect(await screen.findByText('The server could not be reached.')).toBeInTheDocument()
    stepIs(2)
    expect(live.settings!.saveOrg).not.toHaveBeenCalled()

    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.bays).toBe(4)
    expect(live.settings!.saveOrg).toHaveBeenCalledTimes(1)
  })

  it('changes nothing on a second visit: the city, bays and hours on record stay', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.branches[0]!.city = 'Abha'
    live.bays = 6
    const hours = [0, 1, 2, 3, 4, 5, 6].map((day) =>
      day > 3 ? { day, closed: true, opensAt: null, closesAt: null } : { day, closed: false, opensAt: '09:00', closesAt: '17:00' }
    )
    live.settings!.admin.mockResolvedValue({ org: { _version: 3, businessHours: hours }, branches: [] })
    const user = userEvent.setup()
    mount()
    expect(await screen.findByLabelText('City')).toHaveValue('Abha')
    await cont(user)
    await waitFor(() => stepIs(2))
    expect(document.getElementById('ob-bays')).toHaveTextContent('6')
    expect(screen.getByRole('button', { name: 'Fewer bays' })).toBeDisabled()
    expect(screen.getByText(/To take one out of use, block it/)).toHaveTextContent('Bays already set up: 6')
    expect(screen.getByLabelText('Opens')).toHaveValue('09:00')
    expect(screen.getByRole('button', { name: 'Thursday' })).toHaveAttribute('aria-pressed', 'false')
    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.updateBranch).not.toHaveBeenCalled()
    expect(live.createBay).not.toHaveBeenCalled()
    expect(live.settings!.saveOrg).not.toHaveBeenCalled()
  })

  it('keeps each day’s own hours when only the working days change', async () => {
    signIn({ name: 'Salis Riyadh' })
    const hours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, closed: false, opensAt: day === 6 ? '10:00' : '08:00', closesAt: '16:00' }))
    live.settings!.admin.mockResolvedValue({ org: { _version: 3, businessHours: hours }, branches: [] })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await user.click(screen.getByRole('button', { name: 'Friday' }))
    await cont(user)
    await waitFor(() => stepIs(3))
    const [patch] = live.settings!.saveOrg.mock.calls[0] as [{ businessHours: typeof hours }]
    expect(patch.businessHours.find((d) => d.day === 6)).toEqual(hours[6])
    expect(patch.businessHours.find((d) => d.day === 5)).toEqual({ day: 5, closed: true, opensAt: null, closesAt: null })
  })

  it('never clears a registration number it could not read', async () => {
    const api = signIn()
    api.taxProfile.mockRejectedValue(new RepositoryError('internal', 'down', { status: 500 }))
    const user = userEvent.setup()
    mount()
    await user.type(await screen.findByLabelText('Trade name — English'), 'Salis Riyadh')
    await cont(user)
    await waitFor(() => stepIs(2))
    expect(api.updateProfile).toHaveBeenCalledWith({ name: 'Salis Riyadh' })
  })

  it('does not count bays for a workshop with several branches', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.branches.push({ _id: 'br2', _version: 1, name: 'Second', city: 'Jeddah', isMain: false })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    expect(screen.queryByRole('button', { name: 'More bays' })).toBeNull()
    expect(screen.getByText(/more than one branch/)).toBeInTheDocument()
    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.createBay).not.toHaveBeenCalled()
  })

  it('adds no bays to a workshop with several branches, even when the first read failed', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.branches.push({ _id: 'br2', _version: 1, name: 'Second', city: 'Jeddah', isMain: false })
    live.branchReadFails = 1
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.createBay).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(row('Branch and bays')).toHaveTextContent('Not stored')
  })

  it.each([
    [null, 'Not submitted yet', 'Complete the registration in Settings'],
    [{ id: 'reg1' }, 'Submitted for review', 'See the registration in Settings'],
  ])('says where the business registration stands, and sends the reader to it', async (registration, state, link) => {
    signIn({ name: 'Salis Riyadh' })
    live.registration!.read.mockResolvedValue({ registration })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await toReview(user)
    expect(await screen.findByText(state)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', '/settings')
  })

  it('saves the current step and leaves on Save and exit', async () => {
    const api = signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await user.click(screen.getByRole('button', { name: 'Save and exit' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
    expect(api.updateProfile).toHaveBeenCalledTimes(1)
  })

  it('lands a signed-in account on the dashboard when the wizard is finished', async () => {
    /* The no-session path is covered above: it admits that nothing was stored.
     * A signed-in account has a workshop to set up, so the wizard's last step
     * has somewhere real to send it. */
    signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    mount()
    await screen.findByLabelText('Trade name — English')
    await user.type(screen.getByLabelText('Trade name — English'), 'Salis Riyadh')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    stepIs(4)

    await user.click(screen.getByRole('button', { name: 'Open dashboard' }))
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })
})

describe('Onboarding — opened a second time', () => {
  it('writes the organization once, however many times the wizard is opened', async () => {
    const api = signIn({ name: 'Salis Riyadh' })
    const user = userEvent.setup()
    const first = mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1))
    first.unmount()

    /* Opening the wizard again reads what is already stored and asks the
     * server for nothing: the second visit does not write the setup a second
     * time. */
    mount()
    await screen.findByLabelText('Trade name — English')
    expect(api.updateProfile).toHaveBeenCalledTimes(1)
  })

  it('does not send the team invitations again', async () => {
    signIn({ name: 'Salis Riyadh' })
    live.createStaff.mockResolvedValue({ mode: 'invite', user: {}, expiresAt: '2026-12-01T00:00:00Z' })
    const user = userEvent.setup()
    const first = mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))

    const list = screen.getByRole('list', { name: 'Team members' })
    await user.type(within(list).getByLabelText('Name'), 'Saeed')
    await user.type(within(list).getByLabelText('Email'), 'saeed@workshop.sa')
    await user.click(screen.getByRole('button', { name: 'Send invites' }))
    await waitFor(() => stepIs(4))
    expect(live.createStaff).toHaveBeenCalledTimes(1)
    first.unmount()

    /* The team is still there, and the second visit offers to invite them
     * again — it does not do it by itself. */
    mount()
    await screen.findByLabelText('Trade name — English')
    await cont(user)
    await waitFor(() => stepIs(2))
    await cont(user)
    await waitFor(() => stepIs(3))
    expect(live.createStaff).toHaveBeenCalledTimes(1)
  })
})
