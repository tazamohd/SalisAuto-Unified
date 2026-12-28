import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { answerSessionRead, sessionReadMade } from './helpers/session-read'

/** `Onboarding` (auth/Onboarding.tsx), step one, with a signed-in session.
 *
 *  The wizard used to store nothing at all. Step one now reads the
 *  organization the registration form created and writes the trade name,
 *  commercial registration and VAT number back through `PATCH /organization`;
 *  a refusal keeps the person on the step. */
const taxProfile = vi.fn()
const updateProfile = vi.fn()

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
  organizationApi: {
    taxProfile: (...args: unknown[]) => taxProfile(...args),
    updateProfile: (...args: unknown[]) => updateProfile(...args),
  },
}))

const { Onboarding } = await import('@/screens/auth/Onboarding')

const REFRESH_KEY = 'salis-refresh'
const fetchMock = vi.fn()

const PROFILE = {
  name: 'Salis Garage',
  nameAr: null,
  vatNumber: null,
  crNumber: null,
  vatRateBps: 1500,
  vatRateSource: 'deployment-configuration',
}

async function openSignedIn() {
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        accessToken: 'access-token-1',
        refreshToken: 'refresh-token-1',
        expiresIn: 900,
        user: {
          id: '01USER001',
          email: 'owner@salisauto.sa',
          name: 'Owner',
          role: 'owner',
          baseRole: 'owner',
          orgId: 'org1',
          branchId: 'branch1',
        },
      }),
      { status: 200 },
    ),
  )
  renderScreen(Onboarding, { role: 'owner' })
  await waitFor(() => expect(sessionReadMade(fetchMock)).toBe(true))
}

beforeEach(() => {
  fetchMock.mockReset()
  taxProfile.mockReset().mockResolvedValue(PROFILE)
  updateProfile.mockReset()
  answerSessionRead(fetchMock)
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Onboarding — signed in', () => {
  it('fills the English trade name from the organization the registration created', async () => {
    await openSignedIn()
    expect(await screen.findByDisplayValue('Salis Garage')).toBeInTheDocument()
  })

  it('saves the identity through PATCH /organization and moves on', async () => {
    updateProfile.mockResolvedValue({ ...PROFILE, vatNumber: '300000000000003' })
    await openSignedIn()
    await screen.findByDisplayValue('Salis Garage')

    fireEvent.change(document.getElementById('ob-vat') as HTMLInputElement, { target: { value: '300000000000003' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1))
    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Salis Garage',
      nameAr: null,
      crNumber: null,
      vatNumber: '300000000000003',
    })
    expect(await screen.findByLabelText('Branch Name')).toBeInTheDocument()
  })

  it('saves numbers typed in Arabic digits as ASCII', async () => {
    updateProfile.mockResolvedValue(PROFILE)
    await openSignedIn()
    await screen.findByDisplayValue('Salis Garage')

    fireEvent.change(document.getElementById('ob-vat') as HTMLInputElement, { target: { value: '٣٠٠٠٠٠١١١٠٠٠٠٠٣' } })
    fireEvent.change(document.getElementById('ob-cr') as HTMLInputElement, { target: { value: '۴۰۳۰۰۰۰۰۰۱' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1))
    expect(updateProfile.mock.calls[0]![0]).toMatchObject({ vatNumber: '300000111000003', crNumber: '4030000001' })
  })

  it('stays on step one and says why when the server refuses', async () => {
    updateProfile.mockRejectedValue(new Error('Forbidden'))
    await openSignedIn()
    await screen.findByDisplayValue('Salis Garage')

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Could not save')).toBeInTheDocument()
    expect(screen.queryByLabelText('Branch Name')).not.toBeInTheDocument()
  })

  it('does not call the server with a malformed VAT number', async () => {
    await openSignedIn()
    await screen.findByDisplayValue('Salis Garage')

    fireEvent.change(document.getElementById('ob-vat') as HTMLInputElement, { target: { value: '12345' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))

    await waitFor(() => expect(screen.getByText('Check the highlighted fields.')).toBeInTheDocument())
    expect(updateProfile).not.toHaveBeenCalled()
  })

  it('offers a retry when the organization cannot be read', async () => {
    taxProfile.mockRejectedValue(new Error('boom'))
    await openSignedIn()
    expect(await screen.findByTestId('state-error')).toBeInTheDocument()
  })
})
