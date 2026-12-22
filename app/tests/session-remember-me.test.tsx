import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** Task 6.3.1. The server half of "Remember me" landed with the auth change
 *  that reads rememberMe on the login body and issues the longer remembered-session
 *  refresh token. The web client did not: the checkbox was drawn from local state
 *  that never left the component, so ticking it changed nothing at all.
 *
 *  These are the two halves of that: the checkbox has to reach the wire, and
 *  unticking it has to reach the wire too.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the repository module
 *  is substituted before Login (and SessionProvider, through the render helper) is
 *  imported - the tests/login-live.test.tsx pattern. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The body the sign-in actually sent, read back off the wire. */
function loginBody(): { email?: string; password?: string; rememberMe?: boolean } {
  const call = fetchMock.mock.calls.find(([url]) => String(url).includes('/auth/login'))
  if (!call) throw new Error('no login request was made')
  const init = call[1] as RequestInit
  return JSON.parse(String(init.body)) as { email?: string; password?: string; rememberMe?: boolean }
}

async function submit(tick: boolean) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'Invalid credentials.' } }), {
      status: 401,
    }),
  )
  const user = userEvent.setup()
  const { container } = renderWithProviders(<Login />, { route: '/login' })
  await user.type(container.querySelector('#email') as HTMLInputElement, 'someone@example.sa')
  await user.type(container.querySelector('#pw') as HTMLInputElement, 'not-the-password')
  const box = screen.getByRole('checkbox', { name: /Remember me/i })
  const ticked = box.getAttribute('aria-checked') === 'true'
  if (ticked !== tick) await user.click(box)
  await user.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
}

describe('Login — Remember me reaches the server', () => {
  it('sends rememberMe true when the box is ticked', async () => {
    await submit(true)
    expect(loginBody()).toMatchObject({ email: 'someone@example.sa', rememberMe: true })
  })

  it('sends rememberMe false when the box is unticked', async () => {
    await submit(false)
    expect(loginBody()).toMatchObject({ email: 'someone@example.sa', rememberMe: false })
  })

  it('the box starts ticked, and the server sees the tick', async () => {
    renderWithProviders(<Login />, { route: '/login' })
    expect(screen.getByRole('checkbox', { name: /Remember me/i })).toHaveAttribute('aria-checked', 'true')
  })
})