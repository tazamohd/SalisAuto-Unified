// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { AccountingMenu } from '@/screens/accounting/AccountingMenu'
import { when } from '@/screens/workshop-ops/OpsKit'
import { dateLocale, formatDate } from '@/lib/format'
import { localeFor } from '@/lib/formatDate'
import { arabic, renderWithProviders } from '../helpers/render'

describe('one date format per language', () => {
  const ISO = '2026-07-15T09:00:00Z'

  it('both date helpers use the same locale', () => {
    for (const language of ['en', 'ar'] as const) expect(localeFor(language)).toBe(dateLocale(language))
  })

  it('keeps Arabic on the Gregorian calendar with Latin digits', () => {
    expect(formatDate(ISO, 'ar')).toContain('2026')
    for (const text of [formatDate(ISO, 'ar'), when(ISO, 'ar')]) expect(text).not.toMatch(/[\u0660-\u0669]/)
    expect(formatDate(ISO, 'en')).toContain('Jul 15, 2026')
  })
})

describe('a status chip with no label of its own', () => {
  it('translates the value', () => {
    renderWithProviders(
      <>
        <StatusBadge value="in_progress" />
        <ServiceBadge value="maintenance" />
      </>,
      { language: 'ar' },
    )
    for (const key of ['in progress', 'maintenance']) {
      expect(arabic(key), key).not.toBe(key)
      expect(screen.getByText(arabic(key))).toBeInTheDocument()
    }
  })
})

describe('AccountingMenu on a screen reached from outside accounting', () => {
  it('offers reception no link to a section it cannot open', () => {
    renderWithProviders(<AccountingMenu active="accounting" />, { role: 'frontdesk' })
    const nav = screen.getByRole('navigation', { name: 'Accounting menu' })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/invoices'])
  })
})
