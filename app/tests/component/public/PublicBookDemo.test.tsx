import { describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PublicBookDemo, validateBookDemo } from '@/screens/public/BookDemo'
import { normalizeLeadPhone, PHONE_ERROR } from '@/screens/public/sections/PhoneLeadForm'
import { setViewportWidth } from '@/test-setup'
import { arabic } from '../../helpers/render'
import { forEachLanguage, headingText, renderScreen } from '../_helpers/renderScreen'

/** Public portal · Book a Demo (/public-portal/book-demo). A Tier C
 *  lead-capture page: it submits to the real `POST /public/leads` (F-025) and,
 *  in a build with no API, says online requests have not launched rather than
 *  firing the fake "Demo booked" toast it used to.
 *
 *  Nothing here reads a collection — the page's own data is the slot catalogue
 *  it offers and the fields it collects — so the content asserted is the
 *  labelled time-slot control with the screen's own TIME_OPTIONS inside it.
 *
 *  Asserted in both directions: the heading, the sub-line, the time-slot
 *  options, the submit action, and that no error summary is showing. */

describe('PublicBookDemo', () => {
  it('renders the heading, the demo form and its time slots, in English and Arabic', async () => {
    await forEachLanguage(PublicBookDemo, async ({ dir, t, label }) => {
      expect(document.documentElement.dir, label).toBe(dir)

      /* The page's own heading and sub-line, in the language under test. */
      expect(headingText(), label).toContain(t('Book a Demo'))
      expect(
        screen.getByText(t('Pick a date and time and we will walk you through the platform live')),
        label,
      ).toBeInTheDocument()

      /* Data: the slot catalogue the page offers, inside the Preferred Time
       * select, plus its own placeholder option. */
      const form = screen.getByRole('form', { name: t('Book a demo form') })
      const slots = within(form).getByRole('combobox')
      expect(within(slots).getByRole('option', { name: t('Select a time slot') }), label).toBeInTheDocument()
      expect(within(slots).getByRole('option', { name: t('Morning') }), label).toBeInTheDocument()
      expect(within(slots).getByRole('option', { name: t('Evening') }), label).toBeInTheDocument()
      expect(within(form).getByRole('button', { name: t('Book Demo') }), label).toBeInTheDocument()

      /* Untouched form: no validation summary, no failure notice, no retry. */
      expect(screen.queryByRole('alert'), label).toBeNull()
      expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
    })
  })
})

describe('PublicBookDemo on a phone (390px)', () => {
  it('renders one column with phone keyboards and a pinned submit bar, in English and Arabic', async () => {
    setViewportWidth(390)
    await forEachLanguage(PublicBookDemo, async ({ dir, t, label, result }) => {
      expect(document.documentElement.dir, label).toBe(dir)
      expect(headingText(), label).toContain(t('Book a Demo'))
      expect(result.container.querySelector('[data-layout="phone"]'), label).not.toBeNull()

      const form = screen.getByRole('form', { name: t('Book a demo form') })
      const phone = form.querySelector('input[type="tel"]')
      expect(phone, label).toHaveAttribute('inputmode', 'tel')
      expect(phone, label).toHaveAttribute('autocomplete', 'tel')
      expect(phone, label).toHaveClass('h-12', 'text-base')
      expect(form.querySelector('input[type="email"]'), label).toHaveClass('h-12', 'text-base')
      expect(within(form).getByRole('combobox'), label).toHaveClass('h-12', 'text-base')

      const bar = form.querySelector('[data-lead-submit-bar]') as HTMLElement
      expect(bar, label).toHaveClass('sticky', 'bottom-0')
      expect(within(bar).getByRole('button', { name: t('Book Demo') }), label).toBeInTheDocument()
    })
  })

  it('shows every validation message in Arabic', () => {
    setViewportWidth(390)
    renderScreen(PublicBookDemo, { language: 'ar' })
    fireEvent.submit(screen.getByRole('form', { name: arabic('Book a demo form') }))
    for (const source of Object.values(
      validateBookDemo({ name: '', email: '', company: '', date: '', time: '', consent: false }),
    )) {
      expect(arabic(source)).not.toBe(source)
      expect(screen.getAllByText(arabic(source)).length).toBeGreaterThan(0)
    }
  })

  it('has no pinned bar at desktop width', () => {
    const { container } = renderScreen(PublicBookDemo)
    expect(container.querySelector('[data-layout="desktop"]')).not.toBeNull()
    expect(container.querySelector('[data-lead-submit-bar]')).toBeNull()
  })

  it('moves focus to the first invalid field, then shows the fixture outcome', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    renderScreen(PublicBookDemo)
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))
    expect(screen.getByLabelText('Name *')).toHaveFocus()

    await user.type(screen.getByLabelText('Name *'), 'Ahmed')
    await user.type(screen.getByLabelText('Email *'), 'ahmed@example.sa')
    await user.type(screen.getByLabelText('Phone'), '12345')
    await user.type(screen.getByLabelText('Company Name *'), 'Al-Rashid Motors')
    await user.type(screen.getByLabelText('Preferred Date *'), '2026-12-01')
    await user.selectOptions(screen.getByLabelText('Preferred Time *'), 'Morning')
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))
    expect(screen.getByLabelText('Phone')).toHaveFocus()
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription(PHONE_ERROR)

    await user.clear(screen.getByLabelText('Phone'))
    await user.type(screen.getByLabelText('Phone'), '055 210 4471')
    await user.click(screen.getByRole('checkbox', { name: /agree to be contacted/i }))
    await user.click(screen.getByRole('button', { name: 'Book Demo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('We could not send your request.')
  })
})

describe('Saudi phone format', () => {
  it.each([
    ['0552104471', '+966552104471'],
    ['55 210 4471', '+966552104471'],
    ['+966 55 210 4471', '+966552104471'],
    ['966552104471', '+966552104471'],
    ['00966552104471', '+966552104471'],
    ['011 234 5678', '+966112345678'],
    ['٠٥٥٢١٠٤٤٧١', '+966552104471'],
    ['+971 50 123 4567', '+971501234567'],
  ])('accepts %s', (typed, expected) => {
    expect(normalizeLeadPhone(typed)).toBe(expected)
  })

  it.each(['12345', '055210447', '+966 12', '+96655210447100', 'call me'])('rejects %s', (typed) => {
    expect(normalizeLeadPhone(typed)).toBeNull()
  })

  it('stays optional on the form', () => {
    expect(
      validateBookDemo({
        name: 'A',
        email: 'a@b.co',
        company: 'Acme',
        date: '2026-12-01',
        time: 'Morning',
        phone: '',
        consent: true,
      })
    ).toEqual({})
  })

  it('refuses a booking that never gave consent', () => {
    expect(
      validateBookDemo({
        name: 'A',
        email: 'a@b.co',
        company: 'Acme',
        date: '2026-12-01',
        time: 'Morning',
        phone: '',
        consent: false,
      }),
    ).toEqual({
      consent: 'Please confirm you agree to be contacted about this request.',
    })
  })
})
