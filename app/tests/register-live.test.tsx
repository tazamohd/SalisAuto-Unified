import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { destinationFor } from '@/data/rbac'
import { useSession } from '@/providers/SessionProvider'
import { renderWithProviders } from './helpers/render'

/** Registration against a live server.
 *
 *  The form creates a real account on the server — the organization, its main
 *  branch and its owner — so three things have to hold: the request goes to
 *  the registration route with what the reader typed, a second click does not
 *  create a second organization, and a refusal (an address that already has
 *  an account) is shown on the field it belongs to rather than swallowed.
 *
 *  The repository is mocked before the screen is imported, because `LIVE` is
 *  decided when the module loads. */

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Register } = await import('@/screens/auth/Register')

const fetchMock = vi.fn()

const TOKENS = {
  accessToken: 'access-token-1',
  refreshToken: 'refresh-token-1',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: {
    id: '01USER001',
    email: 'sara@example.sa',
    name: 'Sara Al-Harbi',
    role: 'owner',
    orgId: 'org1',
    branchId: 'branch1',
  },
  organizationKind: 'garage',
}

function SessionProbe() {
  const { signedIn, status } = useSession()
  return (
    <p data-testid="session">
      signedIn:{String(signedIn)} status:{status}
    </p>
  )
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByLabelText('Full Name'), 'Sara Al-Harbi')
  await user.type(screen.getByLabelText('Garage name'), 'Al-Harbi Motors')
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Phone'), '+966 55 000 1111')
  await user.type(screen.getByLabelText('Password'), 'a-perfectly-fine-password')
  await user.type(screen.getByLabelText('Confirm Password'), 'a-perfectly-fine-password')
  await user.click(screen.getByRole('checkbox'))
}

function mount() {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/onboarding" element={<h1>Setup landed</h1>} />
        <Route path={destinationFor('owner', 'fleet')} element={<h1>Fleet landed</h1>} />
      </Routes>
      <SessionProbe />
    </>,
    { route: '/register' }
  )
}

/** The registration request itself: the session reads that follow it are
 *  the session's own, not the form's. */
function registerCalls(): [string, RequestInit][] {
  return (fetchMock.mock.calls as [string, RequestInit][]).filter(([url]) =>
    String(url).endsWith('/auth/register')
  )
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    const path = String(url)
    if (path.endsWith('/auth/register')) {
      return new Response(JSON.stringify(TOKENS), { status: 201 })
    }
    if (path.endsWith('/auth/me')) {
      return new Response(JSON.stringify({ user: null, entitlements: null }), { status: 200 })
    }
    if (path.endsWith('/feature-flags')) {
      return new Response(JSON.stringify({ flags: {} }), { status: 200 })
    }
    return new Response('{}', { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Register — with the API configured', () => {
  it('posts the account to the registration route and opens workshop setup for the new owner', async () => {
    const user = userEvent.setup()
    mount()
    await fillForm(user, 'sara@example.sa')
    await user.click(screen.getByRole('button', { name: 'Register' }))

    await waitFor(() => expect(registerCalls()).toHaveLength(1))
    const [url, init] = registerCalls()[0]
    expect(url).toBe('https://api.test/auth/register')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Sara Al-Harbi',
      email: 'sara@example.sa',
      password: 'a-perfectly-fine-password',
      phone: '+966 55 000 1111',
      organizationName: 'Al-Harbi Motors',
      organizationKind: 'garage',
    })
    expect(await screen.findByText('Setup landed')).toBeInTheDocument()
  })

  it('sends a commercial registration typed in Arabic digits as ASCII', async () => {
    const user = userEvent.setup()
    mount()
    await fillForm(user, 'sara@example.sa')
    await user.type(screen.getByLabelText('Commercial registration number'), '٤٠٣٠٠٠٠٠٠١')
    await user.click(screen.getByRole('button', { name: 'Register' }))

    await waitFor(() => expect(registerCalls()).toHaveLength(1))
    expect(JSON.parse(registerCalls()[0]![1].body as string)).toMatchObject({ crNumber: '4030000001' })
  })

  it('takes a new fleet to its own screen, not to workshop setup', async () => {
    const answer = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/register')
        ? new Response(JSON.stringify({ ...TOKENS, organizationKind: 'fleet' }), { status: 201 })
        : answer(url)
    )
    const user = userEvent.setup()
    mount()
    await fillForm(user, 'sara@example.sa')
    await user.click(screen.getByRole('button', { name: 'Register' }))
    expect(await screen.findByText('Fleet landed')).toBeInTheDocument()
  })

  it('sends one request when the form is submitted twice', async () => {
    /* The button is disabled while the request is in flight, so a second
     * click cannot create a second organization. */
    let release: ((response: Response) => void) | undefined
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).endsWith('/auth/register')) {
        return new Promise<Response>((resolve) => {
          release = resolve
        })
      }
      return new Response('{}', { status: 200 })
    })

    const user = userEvent.setup()
    mount()
    await fillForm(user, 'sara@example.sa')
    await user.click(screen.getByRole('button', { name: 'Register' }))

    const busy = await screen.findByRole('button', { name: 'Creating your account…' })
    expect(busy).toBeDisabled()
    await user.click(busy)
    expect(registerCalls()).toHaveLength(1)

    release?.(new Response(JSON.stringify(TOKENS), { status: 201 }))
    expect(await screen.findByText('Setup landed')).toBeInTheDocument()
    expect(registerCalls()).toHaveLength(1)
  })

  it('shows the refusal when the address already has an account', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const path = String(url)
      if (path.endsWith('/auth/register')) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'conflict',
              message:
                'That email address already has an account. Sign in instead, or use password recovery.',
              field: 'email',
            },
          }),
          { status: 409 }
        )
      }
      return new Response('{}', { status: 200 })
    })

    const user = userEvent.setup()
    mount()
    await fillForm(user, 'sara@example.sa')
    await user.click(screen.getByRole('button', { name: 'Register' }))

    expect(
      await screen.findByText(
        'That email address already has an account. Sign in instead, or use password recovery.'
      )
    ).toBeInTheDocument()
    /* The address is still in the field, so the reader can see which one was
     * refused, and nobody was signed in by a refused registration. */
    expect(screen.getByLabelText('Email')).toHaveValue('sara@example.sa')
    expect(screen.getByTestId('session')).toHaveTextContent('signedIn:false status:anonymous')
    expect(screen.queryByText('Setup landed')).toBeNull()
  })
})
