import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'
import { answerSessionRead } from './helpers/session-read'

/** The three public partner pages — sign-in, registration, invitation — against
 *  a faked partner client. What matters here is what each page sends, what it
 *  refuses to send, and that a refusal from the server is shown in the reader's
 *  language rather than swallowed. */
const auth = vi.hoisted(() => ({ login: vi.fn(), verifyMfa: vi.fn(), forgotPassword: vi.fn() }))
const pub = vi.hoisted(() => ({
  registryLookup: vi.fn(),
  createApplication: vi.fn(),
  getApplication: vi.fn(),
  uploadDocument: vi.fn(),
  submitApplication: vi.fn(),
  previewInvite: vi.fn(),
  acceptInvite: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))
vi.mock('@/data/repository/apis-partner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-partner')>()),
  partnerAuthApi: auth,
  partnerPublicApi: pub,
}))

const { PartnerSignIn } = await import('@/screens/partner/PartnerSignIn')
const { PartnerInvite } = await import('@/screens/partner/PartnerInvite')
const { PartnerJoin } = await import('@/screens/partner/PartnerJoin')
const { RepositoryError } = await import('@/data/repository/types')

const fetchMock = vi.fn()

const TOKENS = {
  accessToken: 'access-1',
  expiresIn: 900,
  user: { id: 'u1', email: 'a@b.test', name: 'A B', role: 'partner', orgId: 'o1', branchId: null },
}

beforeEach(() => {
  for (const fn of [...Object.values(auth), ...Object.values(pub)]) fn.mockReset()
  fetchMock.mockReset()
  answerSessionRead(fetchMock)
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.sessionStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

function signIn(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <Routes>
      <Route path="/partner/sign-in" element={<PartnerSignIn />} />
      <Route path="/partner" element={<div>partner home</div>} />
      <Route path="/force-password-change" element={<div>forced change</div>} />
    </Routes>,
    { route: '/partner/sign-in', language },
  )
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('PartnerSignIn', () => {
  it('signs in with a password and lands on the partner overview', async () => {
    auth.login.mockResolvedValue({ mfaRequired: false, tokens: TOKENS })
    signIn()
    type('Work email', ' Person@Example.test ')
    type('Password', 'a-long-password')
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByText('partner home')).toBeInTheDocument()
    expect(auth.login).toHaveBeenCalledWith({ email: 'person@example.test', password: 'a-long-password' })
  })

  it('asks for the second factor when the server owes one, and finishes with the code', async () => {
    auth.login.mockResolvedValue({ mfaRequired: true, mfaToken: 'ticket-ticket-ticket-1', methods: ['totp', 'recovery_code'] })
    auth.verifyMfa.mockResolvedValue(TOKENS)
    signIn()
    type('Work email', 'person@example.test')
    type('Password', 'a-long-password')
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeInTheDocument()
    expect(screen.queryByText('partner home')).toBeNull()
    type('Code', '123456')
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('partner home')).toBeInTheDocument()
    expect(auth.verifyMfa).toHaveBeenCalledWith({ mfaToken: 'ticket-ticket-ticket-1', code: '123456' })
  })

  it('does not call the server with an empty form', async () => {
    signIn()
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByText('Please fill in all fields')).toBeInTheDocument()
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('shows the organisation field, and sends the hint, once the server says the address is ambiguous', async () => {
    auth.login.mockRejectedValueOnce(
      new RepositoryError('unauthenticated', 'That email address exists in more than one organization. Sign in from your organization’s address.', { status: 401 }),
    )
    signIn()
    type('Work email', 'person@example.test')
    type('Password', 'a-long-password')
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    const field = await screen.findByLabelText('Organisation short name')
    auth.login.mockResolvedValueOnce({ mfaRequired: false, tokens: TOKENS })
    fireEvent.change(field, { target: { value: 'example-co' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    await screen.findByText('partner home')
    expect(auth.login).toHaveBeenLastCalledWith({ email: 'person@example.test', password: 'a-long-password', orgSlug: 'example-co' })
  })

  it('keeps a wrong password on the form with the reason, and never reaches the second step', async () => {
    auth.login.mockRejectedValue(new RepositoryError('unauthenticated', 'That email or password is not correct.', { status: 401 }))
    signIn()
    type('Work email', 'person@example.test')
    type('Password', 'wrong')
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }))
    expect(await screen.findByText('That email or password is not correct.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Two-step verification' })).toBeNull()
  })

  it('sends a reset request and shows the same confirmation whoever asks', async () => {
    auth.forgotPassword.mockResolvedValue(undefined)
    signIn()
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    type('Work email', 'person@example.test')
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }))
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(auth.forgotPassword).toHaveBeenCalledWith('person@example.test')
  })

  it('is in Arabic in an Arabic session', async () => {
    signIn('ar')
    expect(await screen.findByRole('heading', { name: arabic('Partner sign-in') })).toBeInTheDocument()
    expect(screen.getByLabelText(arabic('Work email'))).toBeInTheDocument()
  })
})

const PREVIEW = {
  organizationName: 'Example Fleet',
  organizationNameAr: 'مثال للأسطول',
  kind: 'fleet' as const,
  inviterName: 'Waleed',
  email: 'driver@example.test',
  name: null,
  role: 'flt_requester' as const,
  approvalLimitHalalas: null,
  requestLimitHalalas: 150_000,
  scope: { vehicleIds: ['01HVEHICLE0000000000000001'], label: 'Riyadh branch' },
  expiresAt: '2026-12-01T00:00:00.000Z',
  mfaRequired: true as const,
}

function invite(token = 'tok-123') {
  return renderWithProviders(
    <Routes>
      <Route path="/partner/invite/:token" element={<PartnerInvite />} />
      <Route path="/partner/sign-in" element={<PartnerSignIn />} />
    </Routes>,
    { route: `/partner/invite/${token}` },
  )
}

describe('PartnerInvite', () => {
  it('shows exactly what the invitation grants, and that two-step is required', async () => {
    pub.previewInvite.mockResolvedValue(PREVIEW)
    invite()
    expect(await screen.findByRole('heading', { name: /Example Fleet/ })).toBeInTheDocument()
    expect(screen.getByText('Maintenance coordinator')).toBeInTheDocument()
    expect(screen.getByText(/Riyadh branch/)).toBeInTheDocument()
    expect(screen.getByText(/1,500\.00/)).toBeInTheDocument()
    expect(screen.getByText(/Two-step verification is required/)).toBeInTheDocument()
    expect(pub.previewInvite).toHaveBeenCalledWith('tok-123')
  })

  it('accepts with a name and a password, then goes to sign-in carrying the organisation', async () => {
    pub.previewInvite.mockResolvedValue(PREVIEW)
    pub.acceptInvite.mockResolvedValue({ email: 'driver@example.test', organizationSlug: 'example-fleet' })
    invite()
    await screen.findByRole('heading', { name: /Example Fleet/ })
    type('Name', 'Sa’ad')
    type('New password', 'a-long-password')
    fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }))
    // The sign-in opens with the address and organisation the invitation was for.
    expect(await screen.findByLabelText('Work email')).toHaveValue('driver@example.test')
    expect(screen.getByLabelText('Organisation short name')).toHaveValue('example-fleet')
    expect(pub.acceptInvite).toHaveBeenCalledWith('tok-123', { name: 'Sa’ad', password: 'a-long-password' })
  })

  it('refuses to send without a name or a password', async () => {
    pub.previewInvite.mockResolvedValue(PREVIEW)
    invite()
    await screen.findByRole('heading', { name: /Example Fleet/ })
    fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }))
    expect(await screen.findByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Choose a password.')).toBeInTheDocument()
    expect(pub.acceptInvite).not.toHaveBeenCalled()
  })

  it('shows one answer for a used, withdrawn, expired or unknown link', async () => {
    pub.previewInvite.mockRejectedValue(new RepositoryError('not_found', 'x', { status: 404 }))
    invite()
    expect(await screen.findByText('This invitation is no longer valid')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept invitation' })).toBeNull()
  })

  it('shows the password policy reason beside the field', async () => {
    pub.previewInvite.mockResolvedValue(PREVIEW)
    pub.acceptInvite.mockRejectedValue(new RepositoryError('validation_failed', 'Use at least twelve characters.', { status: 400, field: 'password' }))
    invite()
    await screen.findByRole('heading', { name: /Example Fleet/ })
    type('Name', 'Sa’ad')
    type('New password', 'short')
    fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }))
    expect(await screen.findByText('Use at least twelve characters.')).toBeInTheDocument()
  })
})

function join(language: 'en' | 'ar' = 'en') {
  return renderWithProviders(<PartnerJoin />, { route: '/partner/join', language })
}

const APPLICATION = {
  id: '01HAPP00000000000000000001',
  kind: 'supplier' as const,
  name: 'Example Parts',
  nameAr: null,
  crNumber: '1010123456',
  vatNumber: null,
  city: null,
  address: null,
  contactName: 'Owner',
  contactEmail: 'owner@example.test',
  contactPhone: '0551234567',
  status: 'draft' as const,
  decisionNote: null,
  submittedAt: null,
  decidedAt: null,
  requiredDocuments: ['commercial_registration', 'vat_certificate', 'authorization_letter'] as const,
  documents: [],
  createdAt: '2026-01-01T00:00:00.000Z',
}

async function reachDetails() {
  join()
  fireEvent.click(await screen.findByRole('button', { name: /Parts supplier/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findByLabelText('Organisation name')
}

describe('PartnerJoin', () => {
  it('does not move past the kind step until one is chosen', async () => {
    join()
    expect(await screen.findByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('shows the server’s own reason, in the session language, when the registry is not connected', async () => {
    pub.registryLookup.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable' as never, 'x', {
        status: 503,
        messages: { en: 'The registry is not connected.', ar: 'السجل غير متصل.' },
      }),
    )
    await reachDetails()
    type('Commercial registration number', '1010123456')
    fireEvent.click(screen.getByRole('button', { name: 'Fetch data' }))
    expect(await screen.findByText(/The registry is not connected\./)).toBeInTheDocument()
    // The form stays usable: the details can be typed instead.
    expect(screen.getByLabelText('Organisation name')).not.toBeDisabled()
  })

  it('shows a real registry record and fills the name only when asked', async () => {
    pub.registryLookup.mockResolvedValue({
      registeredName: 'Registered Parts Co',
      standing: 'active',
      issuedOn: null,
      expiresOn: null,
      checkedAt: '2026-01-01T00:00:00.000Z',
    })
    await reachDetails()
    type('Commercial registration number', '1010123456')
    fireEvent.click(screen.getByRole('button', { name: 'Fetch data' }))
    expect(await screen.findByText('Registered Parts Co')).toBeInTheDocument()
    expect(screen.getByLabelText('Organisation name')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Use this name' }))
    expect(screen.getByLabelText('Organisation name')).toHaveValue('Registered Parts Co')
  })

  it('does not create an application from an invalid form', async () => {
    await reachDetails()
    type('Commercial registration number', '123')
    fireEvent.click(screen.getByRole('button', { name: 'Next: documents' }))
    expect(await screen.findByText('A commercial registration number is ten digits.')).toBeInTheDocument()
    expect(pub.createApplication).not.toHaveBeenCalled()
  })

  it('creates the application, uploads each required document, and submits only when all are in', async () => {
    pub.createApplication.mockResolvedValue({ application: APPLICATION, accessToken: 'secret-token' })
    await reachDetails()
    type('Commercial registration number', '1010123456')
    type('Organisation name', 'Example Parts')
    type('Name', 'Owner')
    type('Work email', 'owner@example.test')
    type('Mobile', '0551234567')
    fireEvent.click(screen.getByRole('button', { name: 'Next: documents' }))
    expect(await screen.findByText('VAT certificate')).toBeInTheDocument()
    expect(pub.createApplication).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'supplier', crNumber: '1010123456', name: 'Example Parts', contactEmail: 'owner@example.test' }),
    )
    // The bearer token is kept for a refresh, and is not on the page.
    expect(window.sessionStorage.getItem('salis.partner.application')).toContain('secret-token')
    expect(document.body.textContent).not.toContain('secret-token')
    expect(screen.getByRole('button', { name: 'Send for review' })).toBeDisabled()

    const docs = APPLICATION.requiredDocuments.map((type, i) => ({
      id: `d${i}`,
      type,
      fileName: `${type}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 10,
      uploadedAt: '2026-01-01T00:00:00.000Z',
    }))
    pub.uploadDocument.mockResolvedValue({ ...APPLICATION, documents: docs })
    const input = screen.getByLabelText('Commercial registration') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'cr.pdf', { type: 'application/pdf' })] } })
    await waitFor(() => expect(pub.uploadDocument).toHaveBeenCalled())
    expect(pub.uploadDocument.mock.calls[0].slice(0, 3)).toEqual([APPLICATION.id, 'secret-token', 'commercial_registration'])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send for review' })).toBeEnabled())

    pub.submitApplication.mockResolvedValue({ ...APPLICATION, documents: docs, status: 'submitted', submittedAt: '2026-01-02T00:00:00.000Z' })
    fireEvent.click(screen.getByRole('button', { name: 'Send for review' }))
    expect(await screen.findByRole('heading', { name: 'We received your application' })).toBeInTheDocument()
    expect(screen.getByText('Under review')).toBeInTheDocument()
  })

  it('resumes a saved application after a refresh instead of starting a second one', async () => {
    window.sessionStorage.setItem('salis.partner.application', JSON.stringify({ id: APPLICATION.id, token: 'secret-token' }))
    pub.getApplication.mockResolvedValue({ ...APPLICATION, status: 'submitted', submittedAt: '2026-01-02T00:00:00.000Z' })
    join()
    expect(await screen.findByRole('heading', { name: 'We received your application' })).toBeInTheDocument()
    expect(pub.createApplication).not.toHaveBeenCalled()
    expect(pub.getApplication).toHaveBeenCalledWith(APPLICATION.id, 'secret-token')
  })

  it('is in Arabic in an Arabic session', async () => {
    join('ar')
    expect(await screen.findByRole('heading', { name: arabic('Register your organisation on SALIS') })).toBeInTheDocument()
  })
})
