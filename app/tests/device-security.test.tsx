import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BiometricSetup, CreatePIN } from '@/screens/auth/VerificationScreens'
import { RepositoryError } from '@/data/repository/types'
import { arabic, renderWithProviders } from './helpers/render'

/** Create PIN used to advance after four digits as though a PIN had been set,
 *  and Biometric Setup offered Continue/Skip with no enrolment behind either.
 *  The server has no PIN credential, so a PIN must be confirmed and then
 *  reported as not saved; biometric enrolment goes to the server's WebAuthn
 *  routes and only the server's answer counts as success. */

const flags = vi.hoisted(() => ({ live: true, supported: true }))
const enrol = vi.hoisted(() => vi.fn())

vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...mod,
    useSession: () => ({ ...mod.useSession(), live: flags.live }),
  }
})

vi.mock('@/lib/passkeyEnrolment', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/passkeyEnrolment')>()
  return { ...mod, enrolPasskey: enrol, passkeysSupported: () => flags.supported }
})

function mount(route: '/create-pin' | '/biometric-setup', language: 'en' | 'ar' = 'en') {
  return renderWithProviders(
    <Routes>
      <Route path="/create-pin" element={<CreatePIN />} />
      <Route path="/biometric-setup" element={<BiometricSetup />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
    </Routes>,
    { route, language }
  )
}

async function typePin(user: ReturnType<typeof userEvent.setup>, digits: string) {
  for (const digit of digits) await user.click(screen.getByRole('button', { name: digit }))
}

beforeEach(() => {
  flags.live = true
  flags.supported = true
  enrol.mockReset()
})

describe('CreatePIN', () => {
  it('asks for the PIN a second time instead of advancing after four digits', async () => {
    const user = userEvent.setup()
    mount('/create-pin')
    await typePin(user, '1234')
    expect(screen.getByRole('heading', { name: 'Confirm PIN' })).toBeInTheDocument()
    expect(screen.queryByText('Biometric Setup')).not.toBeInTheDocument()
  })

  it('refuses a confirmation that does not match and starts again', async () => {
    const user = userEvent.setup()
    mount('/create-pin')
    await typePin(user, '1234')
    await typePin(user, '4321')
    expect(screen.getByRole('alert')).toHaveTextContent('The PINs did not match. Start again.')
    expect(screen.getByRole('heading', { name: 'Create PIN' })).toBeInTheDocument()
  })

  it('says plainly that a matched PIN was not saved, then offers biometric setup', async () => {
    const user = userEvent.setup()
    mount('/create-pin')
    await typePin(user, '2580')
    await typePin(user, '2580')
    expect(screen.getByText(/your PIN was not saved/)).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Continue to biometric setup' }))
    expect(screen.getByRole('heading', { name: 'Biometric Setup' })).toBeInTheDocument()
  })

  it('reads in Arabic', async () => {
    const user = userEvent.setup()
    mount('/create-pin', 'ar')
    await typePin(user, '1111')
    expect(screen.getByRole('heading', { name: arabic('Confirm PIN') })).toBeInTheDocument()
  })
})

describe('BiometricSetup', () => {
  it('enrols through the server and reports success only on its answer', async () => {
    enrol.mockResolvedValue({ id: 'PK1' })
    const user = userEvent.setup()
    mount('/biometric-setup')
    await user.click(screen.getByRole('button', { name: 'Set up biometric sign-in' }))
    expect(enrol).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Biometric sign-in is set up on this device.')
    await user.click(screen.getByRole('link', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: 'Dashboard landed' })).toBeInTheDocument()
  })

  it("shows the server's bilingual reason when WebAuthn is not configured, and allows a retry", async () => {
    enrol.mockRejectedValue(
      new RepositoryError('external_dependency_unavailable', 'WebAuthn is not configured.', {
        status: 503,
        messages: { en: 'Biometric sign-in is not configured on this server.', ar: 'الدخول بالبصمة غير مُعدّ على هذا الخادم.' },
      })
    )
    const user = userEvent.setup()
    mount('/biometric-setup')
    await user.click(screen.getByRole('button', { name: 'Set up biometric sign-in' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Biometric sign-in is not configured on this server.')
    )
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('treats a cancelled device prompt as not enrolled', async () => {
    const { PasskeyDeviceError } = await import('@/lib/passkeyEnrolment')
    enrol.mockRejectedValue(new PasskeyDeviceError('cancelled'))
    const user = userEvent.setup()
    mount('/biometric-setup')
    await user.click(screen.getByRole('button', { name: 'Set up biometric sign-in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('cancelled or not confirmed')
  })

  it('offers no enrolment in a build with no server, but can still be skipped', async () => {
    flags.live = false
    const user = userEvent.setup()
    mount('/biometric-setup')
    expect(screen.queryByRole('button', { name: 'Set up biometric sign-in' })).not.toBeInTheDocument()
    expect(screen.getByText('Biometric enrolment needs the live server, and this build has none.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Skip for now' }))
    expect(screen.getByRole('heading', { name: 'Dashboard landed' })).toBeInTheDocument()
    expect(enrol).not.toHaveBeenCalled()
  })

  it('says so when the device cannot do biometric sign-in', () => {
    flags.supported = false
    mount('/biometric-setup')
    expect(screen.queryByRole('button', { name: 'Set up biometric sign-in' })).not.toBeInTheDocument()
    expect(screen.getByText('This device or browser cannot use biometric sign-in.')).toBeInTheDocument()
  })
})
