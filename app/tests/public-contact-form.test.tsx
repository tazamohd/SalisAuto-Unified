import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { PublicContact, validateContact } from '@/screens/public/Contact'
import { setViewportWidth } from '@/test-setup'
import { arabic } from './helpers/render'

function renderContact() {
  // English: initialLanguage() defaults an unseeded session to Arabic; this
  // suite asserts English copy and error text explicitly.
  window.localStorage.setItem('salis-lang', 'en')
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
  await user.click(screen.getByRole('checkbox', { name: /agree to be contacted/i }))
}

describe('contact form validation', () => {
  it('rejects an empty submission with per-field errors', async () => {
    const user = userEvent.setup()
    renderContact()
    await user.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Please enter a message.')).toBeInTheDocument()
    expect(
      screen.getByText('Please confirm you agree to be contacted about this request.')
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('refuses a submission that never gave consent', async () => {
    const user = userEvent.setup()
    renderContact()
    await user.type(screen.getByLabelText('Name'), 'Ahmed Al-Rashid')
    await user.type(screen.getByLabelText('Email'), 'ahmed@example.sa')
    await user.type(screen.getByLabelText('Message'), 'I would like a demo for my workshop.')
    // Every other field is valid; the agreement is not given.
    await user.click(screen.getByRole('button', { name: 'Send Message' }))

    expect(
      screen.getByText('Please confirm you agree to be contacted about this request.')
    ).toBeInTheDocument()
    // Nothing was delivered, and no outcome is claimed either way.
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: /agree to be contacted/i })
    ).toHaveAttribute('aria-invalid', 'true')
  })

  it('rejects a malformed email and ties the error to the field', async () => {
    const user = userEvent.setup()
    renderContact()
    await user.type(screen.getByLabelText('Name'), 'Ahmed')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Message'), 'Hello')
    await user.click(screen.getByRole('button', { name: 'Send Message' }))
    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Please enter a valid email address.')
  })

  it('validateContact accepts a complete, well-formed message', () => {
    expect(
      validateContact({ name: 'A', email: 'a@b.co', message: 'hi', consent: true })
    ).toEqual({})
  })

  it('validateContact refuses a message that never gave consent', () => {
    expect(
      validateContact({ name: 'A', email: 'a@b.co', message: 'hi', consent: false })
    ).toEqual({
      consent: 'Please confirm you agree to be contacted about this request.',
    })
  })
})

describe('contact form delivery — fixture build (no VITE_API_URL)', () => {
  // The public lead endpoint now exists (F-025), but this test build ships no
  // backend (API_URL is ''), so there is genuinely nowhere to deliver. The
  // honest outcome is the "not launched here" state with working channels — no
  // success is faked. The live 202/429/400 paths are covered in
  // public-contact-live.test.tsx, which mocks the endpoint.
  it('a valid submission states messaging is not live in this build, with working fallback channels', async () => {
    const user = userEvent.setup()
    renderContact()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Send Message' }))

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('We could not send your message.')
    expect(alert).toHaveTextContent('Online messaging has not launched for this site yet.')
    // The failure state hands the visitor channels that actually work.
    expect(alert.querySelector('a[href="mailto:info@salisauto.sa"]')).toBeTruthy()
    expect(alert.querySelector('a[href="tel:+966112345678"]')).toBeTruthy()
  })

  it('never fakes a success state on the fixture build', async () => {
    const user = userEvent.setup()
    const { container } = renderContact()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(container.textContent).not.toMatch(/message sent|thank you/i)
  })
})

describe('contact page on a phone (390px)', () => {
  it('renders one column with an email keyboard, a pinned send bar and thumb-sized channels', () => {
    setViewportWidth(390)
    const { container } = renderContact()
    expect(container.querySelector('[data-layout="phone"]')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Contact Us' })).toBeInTheDocument()

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('type', 'email')
    expect(email).toHaveAttribute('autocomplete', 'email')
    expect(email).toHaveClass('h-12', 'text-base')
    expect(screen.getByLabelText('Name')).toHaveAttribute('autocomplete', 'name')

    const bar = container.querySelector('[data-lead-submit-bar]') as HTMLElement
    expect(bar).toHaveClass('sticky', 'bottom-0')
    expect(within(bar).getByRole('button', { name: 'Send Message' })).toBeInTheDocument()

    expect(screen.getByRole('link', { name: '+966 11 234 5678' })).toHaveClass('min-h-[44px]')
    expect(screen.getByRole('link', { name: 'info@salisauto.sa' })).toHaveClass('min-h-[44px]')
  })

  it('renders the same phone layout in Arabic, right to left', () => {
    setViewportWidth(390)
    window.localStorage.setItem('salis-lang', 'ar')
    const { container } = render(
      <PreferencesProvider>
        <MemoryRouter>
          <PublicContact />
        </MemoryRouter>
      </PreferencesProvider>
    )
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('form', { name: arabic('Contact form') })).toBeInTheDocument()
    const bar = container.querySelector('[data-lead-submit-bar]') as HTMLElement
    expect(within(bar).getByRole('button', { name: arabic('Send Message') })).toBeInTheDocument()

    // every validation message reads in Arabic, none falls back to its English source
    fireEvent.submit(screen.getByRole('form', { name: arabic('Contact form') }))
    for (const source of [
      'Please enter your name.',
      'Please enter a message.',
      'Please confirm you agree to be contacted about this request.',
    ]) {
      expect(arabic(source)).not.toBe(source)
      expect(screen.getAllByText(arabic(source)).length).toBeGreaterThan(0)
      expect(screen.queryByText(source)).toBeNull()
    }
  })

  it('moves focus to the first invalid field, then shows the fixture outcome', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    renderContact()
    await user.type(screen.getByLabelText('Name'), 'Ahmed')
    await user.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(screen.getByLabelText('Email')).toHaveFocus()

    await user.type(screen.getByLabelText('Email'), 'ahmed@example.sa')
    await user.type(screen.getByLabelText('Message'), 'Hello')
    await user.click(screen.getByRole('checkbox', { name: /agree to be contacted/i }))
    await user.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(screen.getByRole('alert')).toHaveTextContent('We could not send your message.')
  })

  it('keeps the desktop layout without a pinned bar', () => {
    const { container } = renderContact()
    expect(container.querySelector('[data-layout="desktop"]')).not.toBeNull()
    expect(container.querySelector('[data-lead-submit-bar]')).toBeNull()
  })
})
