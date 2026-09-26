import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEMO_PASSWORD } from '@contract'
import { renderWithProviders } from './helpers/render'

/** S0-T11, live half. With an API configured the shared demo password must
 *  never reach the page — not in the notice, not via a role card, not
 *  pre-filled — in either language, and not after a failed sign-in either.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the repository
 *  module is substituted before Login (and SessionProvider, through the render
 *  helper) is imported — the tests/public-contact-live.test.tsx pattern. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  // SessionProvider's mount-time renew does not fetch without a stored refresh
  // token, but the sign-in submit does.
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Login — live API never exposes the demo password', () => {
  for (const language of ['en', 'ar'] as const) {
    it(`renders no demo password, role cards or demo badge (${language})`, () => {
      const { container } = renderWithProviders(<Login />, { route: '/login', language })
      expect(document.body.textContent).not.toContain(DEMO_PASSWORD)
      expect(screen.queryByText('Quick access — pick a role')).toBeNull()
      expect(container.querySelectorAll('[aria-pressed]').length).toBe(0)
      expect(screen.queryByTestId('demo-environment-badge')).toBeNull()
      expect((container.querySelector('#pw') as HTMLInputElement).value).toBe('')
    })
  }

  it('a failed sign-in goes to the API and still shows no demo password or demo hint', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'Invalid credentials.' } }), {
        status: 401,
      }),
    )
    const user = userEvent.setup()
    const { container } = renderWithProviders(<Login />, { route: '/login' })
    await user.type(screen.getByLabelText('Email'), 'someone@example.sa')
    await user.type(container.querySelector('#pw') as HTMLInputElement, 'not-the-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('https://api.test/auth/login', expect.anything()),
    )
    expect(await screen.findByText('Invalid credentials.')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(DEMO_PASSWORD)
    expect(screen.queryByText('Pick a demo role to fill valid credentials.')).toBeNull()
  })
})
