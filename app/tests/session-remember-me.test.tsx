import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** Task 6.3.1. The server issues the longer remembered session when the login
 *  body carries `rememberMe: true`. The checkbox therefore has to reach the
 *  wire, ticked or not, and it starts unticked because front-desk computers
 *  are shared.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the repository
 *  module is substituted before Login is imported (as in login-live.test.tsx). */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'Invalid credentials.' } }), {
      status: 401,
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const isLogin = ([url]: unknown[]) => String(url).includes('/auth/login')

/** Signs in, clicking the checkbox `clicks` times first, and answers with the
 *  body that was sent. */
async function signIn(clicks: number): Promise<unknown> {
  const user = userEvent.setup()
  const { container } = renderWithProviders(<Login />, { route: '/login' })
  await user.type(container.querySelector('#email') as HTMLInputElement, 'someone@example.sa')
  await user.type(container.querySelector('#pw') as HTMLInputElement, 'not-the-password')
  for (let i = 0; i < clicks; i += 1) await user.click(screen.getByRole('checkbox', { name: /Remember me/i }))
  await user.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)
  await waitFor(() => expect(fetchMock.mock.calls.some(isLogin)).toBe(true))
  const init = fetchMock.mock.calls.find(isLogin)?.[1] as RequestInit
  return JSON.parse(String(init.body))
}

describe('Login — Remember me reaches the server', () => {
  it('starts unticked and asks for the ordinary session', async () => {
    expect(await signIn(0)).toEqual({ email: 'someone@example.sa', password: 'not-the-password', rememberMe: false })
  })

  it('asks for the remembered session when the box is ticked', async () => {
    expect(await signIn(1)).toMatchObject({ rememberMe: true })
  })

  it('asks for the ordinary session again when the box is unticked', async () => {
    expect(await signIn(2)).toMatchObject({ rememberMe: false })
  })
})
