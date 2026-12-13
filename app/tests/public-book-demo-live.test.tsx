import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** The live-path counterpart to component/public/PublicBookDemo.test.tsx.
 *
 *  That file checks the page renders in both languages and holds the time
 *  slots it offers. This one checks what happens when the form is actually
 *  filled in and submitted: the page must reach the real `POST /public/leads`
 *  endpoint, report success only when the server has accepted the lead, and
 *  must not lose what the visitor typed when it does not.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the
 *  repository module is substituted before BookDemo is imported — the
 *  tests/public-contact-live.test.tsx pattern. Vitest isolates the module
 *  registry per test file, so this file sees a live API while the sibling
 *  file sees the fixture.
 *
 *  The persisted lead itself is proved by the server suite against a real
 *  PostgreSQL (`server/tests/public-leads-scope.test.ts`); what follows
 *  proves that the page sends the right request and reports the server's
 *  answer truthfully. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

// Imported after the mock is registered (vi.mock is hoisted above imports).
const { PublicBookDemo } = await import('@/screens/public/BookDemo')

function renderDemo() {
  // English: initialLanguage() defaults an unseeded session to Arabic; this
  // suite asserts English copy and error text explicitly.
  window.localStorage.setItem('salis-lang', 'en')
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={['/public-portal/book-demo']}>
        <PublicBookDemo />
      </MemoryRouter>
    </PreferencesProvider>
  )
}

/** A unique marker on every field, so the request body can be matched to
 *  what the visitor typed rather than to a fixed fixture string. */
const MARKER = 'bookdemo-marker-4471'

/* A required field's label carries its asterisk, so the label text is
 * "Name *" and not "Name" — the matchers are anchored rather than exact. */
const NAME = /^Name/
const EMAIL = /^Email/
const COMPANY = /^Company Name/
const DATE = /^Preferred Date/
const MESSAGE = /^Message/

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(NAME), `Ahmed ${MARKER}`)
  await user.type(screen.getByLabelText(EMAIL), 'ahmed@example.sa')
  await user.type(screen.getByLabelText(COMPANY), `Al-Rashid ${MARKER}`)
  await user.type(screen.getByLabelText(DATE), '2026-12-01')
  await user.selectOptions(screen.getByRole('combobox'), 'Morning')
  await user.type(screen.getByLabelText(MESSAGE), `I would like a demo. ${MARKER}`)
  await user.click(screen.getByRole('checkbox', { name: /agree to be contacted/i }))
}

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('book a demo — live endpoint', () => {
  it('POSTs the lead to /public/leads and reports success only on the server\'s 202', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }),
    )
    const user = userEvent.setup()
    renderDemo()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Demo request submitted.'))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.test/public/leads')
    expect(init.method).toBe('POST')
    // The one public write carries no token — no Authorization header at all.
    expect(init.headers).not.toHaveProperty('authorization')
    expect(init.headers).not.toHaveProperty('Authorization')
    const body = JSON.parse(init.body as string)
    expect(body).toMatchObject({
      name: `Ahmed ${MARKER}`,
      email: 'ahmed@example.sa',
      company: `Al-Rashid ${MARKER}`,
      source: 'Website — Book a Demo',
      // The agreement to be contacted travels with the lead: the server
      // refuses a submission that arrives without it.
      consent: true,
    })
    /* The date and the time slot are folded into the message, because the
     * lead contract does not model them as fields. */
    expect(body.message).toContain('Preferred date: 2026-12-01')
    expect(body.message).toContain('Preferred time: Morning')
    expect(body.message).toContain(MARKER)
    // The form clears only after a real acceptance.
    expect(screen.getByLabelText(NAME)).toHaveValue('')
  })

  it('sends nothing when the visitor never gave consent', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }),
    )
    const user = userEvent.setup()
    renderDemo()
    await user.type(screen.getByLabelText(NAME), `Ahmed ${MARKER}`)
    await user.type(screen.getByLabelText(EMAIL), 'ahmed@example.sa')
    await user.type(screen.getByLabelText(COMPANY), `Al-Rashid ${MARKER}`)
    await user.type(screen.getByLabelText(DATE), '2026-12-01')
    await user.selectOptions(screen.getByRole('combobox'), 'Morning')
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please confirm you agree to be contacted about this request.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('spends no request on a form that is not valid yet', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }),
    )
    const user = userEvent.setup()
    renderDemo()
    await user.type(screen.getByLabelText(NAME), `Ahmed ${MARKER}`)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    /* The summary names what is missing, and nothing was sent. */
    expect(await screen.findByRole('alert')).toHaveTextContent('Please fix the following before submitting:')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps what the visitor typed when the request fails', async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ error: { code: 'bad_request', message: 'Provide an email or a phone number so we can reply.' } }),
          { status: 400 },
        ),
    )
    const user = userEvent.setup()
    renderDemo()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Provide an email or a phone number so we can reply.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    /* Recoverable: the visitor can correct the field and send it again. */
    expect(screen.getByLabelText(NAME)).toHaveValue(`Ahmed ${MARKER}`)
    expect(screen.getByLabelText(COMPANY)).toHaveValue(`Al-Rashid ${MARKER}`)
  })

  it('maps a 429 to a wait-and-retry message', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ statusCode: 429, message: 'Rate limit exceeded' }), { status: 429 }),
    )
    const user = userEvent.setup()
    renderDemo()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Too many requests from this address.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('falls back to a transport message when the server cannot be reached', async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError('Failed to fetch')
    })
    const user = userEvent.setup()
    renderDemo()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('We could not reach the server.')
  })

  it('sends one request however many times the button is pressed while it is saving', async () => {
    /* The button is disabled while the request is in flight, so a visitor
     * who taps it twice cannot raise two leads. */
    let release: (() => void) | undefined
    fetchMock.mockImplementation(
      async () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }))
        }),
    )
    const user = userEvent.setup()
    renderDemo()
    await fillValid(user)

    const button = screen.getByRole('button', { name: 'Book Demo' })
    await user.click(button)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled())
    await user.click(screen.getByRole('button', { name: 'Sending…' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    release?.()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Demo request submitted.'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
