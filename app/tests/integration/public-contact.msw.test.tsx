import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { server } from '../msw/server'

/** The public contact form's real-network counterpart to
 *  `tests/public-contact-live.test.tsx`, which stubs `fetch` by hand. Here MSW
 *  answers the actual `fetch('https://api.test/public/leads')` call the form
 *  makes, matching the shared handler in `tests/msw/handlers.ts`. */

const API = 'https://api.test'

vi.stubEnv('VITE_API_URL', API)
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: API,
}))

const { PublicContact } = await import('@/screens/public/Contact')

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function renderContact() {
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={['/public-portal/contact']}>
        <PublicContact />
      </MemoryRouter>
    </PreferencesProvider>
  )
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Name'), 'Ahmed Al-Rashid')
  await user.type(screen.getByLabelText('Email'), 'ahmed@example.sa')
  await user.type(screen.getByLabelText('Message'), 'I would like a demo for my workshop.')
}

describe('Contact form delivery against a real MSW-backed API', () => {
  it('submits the lead and shows the server-confirmed acceptance', async () => {
    const user = userEvent.setup()
    renderContact()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Send Message' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Message sent.'))
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  it('surfaces a 500 from the server as a failure, not a false confirmation', async () => {
    server.use(
      http.post(`${API}/public/leads`, () =>
        HttpResponse.json({ error: { code: 'internal', message: 'Internal error' } }, { status: 500 }),
      ),
    )
    const user = userEvent.setup()
    renderContact()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Send Message' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
