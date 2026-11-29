import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { PublicRequestDemo, validateRequestDemo } from '@/screens/public/RequestDemo'
import { PHONE_ERROR } from '@/screens/public/sections/PhoneLeadForm'
import { setViewportWidth } from '@/test-setup'
import { arabic } from './helpers/render'

function renderForm() {
  // English: initialLanguage() defaults an unseeded session to Arabic; this
  // suite asserts English copy and error text explicitly.
  window.localStorage.setItem('salis-lang', 'en')
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={['/public-portal/request-demo']}>
        <PublicRequestDemo />
      </MemoryRouter>
    </PreferencesProvider>
  )
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Full name *'), 'Ahmed Al-Rashid')
  await user.type(screen.getByLabelText('Work email *'), 'ahmed@example.sa')
  await user.type(screen.getByLabelText('Company name *'), 'Al-Rashid Motors')
  await user.click(screen.getByRole('checkbox', { name: /agree to be contacted/i }))
}

describe('Request a Demo form validation', () => {
  it('rejects an empty submission with an accessible error summary and per-field errors', async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))

    const summary = screen.getByRole('alert')
    expect(summary).toHaveTextContent('Please fix the following before submitting')
    expect(within(summary).getByText('Please enter your full name.')).toBeInTheDocument()
    expect(within(summary).getByText('Please enter your work email address.')).toBeInTheDocument()
    expect(within(summary).getByText('Please enter your company name.')).toBeInTheDocument()
    expect(
      within(summary).getByText('Please confirm you agree to be contacted about this request.')
    ).toBeInTheDocument()
  })

  it('never pre-selects the consent checkbox', () => {
    renderForm()
    expect(screen.getByRole('checkbox', { name: /agree to be contacted/i })).not.toBeChecked()
  })

  it('rejects a malformed email and ties the error to the field', async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByLabelText('Full name *'), 'Ahmed')
    await user.type(screen.getByLabelText('Work email *'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))
    const email = screen.getByLabelText('Work email *')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Please enter a valid email address.')
  })

  it('requires consent even when every other field is valid', async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByLabelText('Full name *'), 'Ahmed')
    await user.type(screen.getByLabelText('Work email *'), 'ahmed@example.sa')
    await user.type(screen.getByLabelText('Company name *'), 'Al-Rashid Motors')
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))
    expect(
      screen.getAllByText('Please confirm you agree to be contacted about this request.').length
    ).toBeGreaterThan(0)
  })

  it('validateRequestDemo accepts a complete, well-formed submission', () => {
    expect(
      validateRequestDemo({ name: 'A', email: 'a@b.co', company: 'Acme', consent: true })
    ).toEqual({})
  })
})

describe('Request a Demo form delivery — fixture build (no VITE_API_URL)', () => {
  // Same honest pattern as Contact.tsx: this test build ships no backend, so
  // the real 202/429/400 paths against POST /public/leads are covered
  // elsewhere for the shared endpoint; here we only assert no success is
  // faked when there is nowhere for the request to go.
  it('a valid submission states requests are not live in this build, with working fallback channels', async () => {
    const user = userEvent.setup()
    renderForm()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('We could not send your request.')
    expect(alert).toHaveTextContent('Online requests have not launched for this site yet.')
    expect(alert.querySelector('a[href="mailto:info@salisauto.sa"]')).toBeTruthy()
    expect(alert.querySelector('a[href="tel:+966112345678"]')).toBeTruthy()
  })

  it('never fakes a success state on the fixture build', async () => {
    const user = userEvent.setup()
    const { container } = renderForm()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))
    expect(container.textContent).not.toMatch(/demo request submitted|thank you/i)
  })
})

describe('Request a Demo form accessibility', () => {
  it('every visible field label is programmatically associated with its control', () => {
    renderForm()
    for (const label of [
      'Full name *',
      'Work email *',
      'Phone',
      'Company name *',
      'Job role',
      'Business type',
      'City',
      'Number of branches',
      'Approximate monthly job cards',
      'Preferred contact method',
      'Message',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
  })

  it('carries autocomplete hints for the common identity fields', () => {
    renderForm()
    expect(screen.getByLabelText('Full name *')).toHaveAttribute('autocomplete', 'name')
    expect(screen.getByLabelText('Work email *')).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText('Phone')).toHaveAttribute('autocomplete', 'tel')
    expect(screen.getByLabelText('Company name *')).toHaveAttribute('autocomplete', 'organization')
  })

  it('links consent to the Privacy Policy', () => {
    renderForm()
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy-policy'
    )
  })
})

describe('Request a Demo on a phone (390px)', () => {
  it('renders one column with phone keyboards, thumb-sized choices and a pinned submit bar', () => {
    setViewportWidth(390)
    const { container } = renderForm()
    expect(container.querySelector('[data-layout="phone"]')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Request a Demo' })).toBeInTheDocument()

    const phone = screen.getByLabelText('Phone')
    expect(phone).toHaveAttribute('type', 'tel')
    expect(phone).toHaveAttribute('inputmode', 'tel')
    expect(phone).toHaveClass('h-12', 'text-base')
    expect(screen.getByLabelText('Work email *')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Job role')).toHaveClass('h-12', 'text-base')
    expect(screen.getByLabelText('City').closest('.grid')).not.toHaveClass('sm:grid-cols-2')
    expect(screen.getByRole('checkbox', { name: 'Fleet management' }).closest('label')).toHaveClass(
      'min-h-[44px]'
    )

    const bar = container.querySelector('[data-lead-submit-bar]') as HTMLElement
    expect(bar).toHaveClass('sticky', 'bottom-0')
    expect(within(bar).getByRole('button', { name: 'Submit Request' })).toBeInTheDocument()
  })

  it('renders the same phone layout in Arabic, right to left', () => {
    setViewportWidth(390)
    window.localStorage.setItem('salis-lang', 'ar')
    const { container } = render(
      <PreferencesProvider>
        <MemoryRouter>
          <PublicRequestDemo />
        </MemoryRouter>
      </PreferencesProvider>
    )
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('form', { name: arabic('Request a demo form') })).toBeInTheDocument()
    const bar = container.querySelector('[data-lead-submit-bar]') as HTMLElement
    expect(within(bar).getByRole('button', { name: arabic('Submit Request') })).toBeInTheDocument()
  })

  it('moves focus to the first invalid field, including a malformed phone number', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))
    expect(screen.getByLabelText('Full name *')).toHaveFocus()

    await fillRequired(user)
    await user.type(screen.getByLabelText('Phone'), '12345')
    await user.click(screen.getByRole('button', { name: 'Submit Request' }))
    expect(screen.getByLabelText('Phone')).toHaveFocus()
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription(PHONE_ERROR)
  })

  it('keeps the desktop layout without a pinned bar', () => {
    const { container } = renderForm()
    expect(container.querySelector('[data-layout="desktop"]')).not.toBeNull()
    expect(container.querySelector('[data-lead-submit-bar]')).toBeNull()
  })
})
