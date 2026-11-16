import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { BiLabel, useBiLabel } from '@/components/ui/BiLabel'
import { arabic, renderWithProviders } from '../helpers/render'

/** Dual labels are the decision the Workshop Flow canvas settled: every label
 *  carries Arabic and English at once, and the language toggle decides which
 *  of the two leads rather than which one you get.
 *
 *  What is worth pinning is the part that is easy to get wrong in either
 *  direction — that an English session still renders the Arabic half (it is
 *  `ar()`, not `t()`, that makes this possible), and that the sub-label is
 *  hidden from assistive technology so no label is announced twice. */

const KEY = 'Job Cards'

describe('BiLabel', () => {
  it('leads with Arabic and follows with English in an Arabic session', () => {
    renderWithProviders(<BiLabel label={KEY} />, { language: 'ar' })

    expect(screen.getByText(arabic(KEY))).toBeInTheDocument()
    expect(screen.getByText(KEY)).toBeInTheDocument()
  })

  it('leads with English and still renders the Arabic in an English session', () => {
    renderWithProviders(<BiLabel label={KEY} />, { language: 'en' })

    // The half that `t()` alone could not produce: in English mode `t()` hands
    // back the source for both halves, so a regression here shows up as the
    // English string rendered twice.
    expect(arabic(KEY)).not.toBe(KEY)
    expect(screen.getByText(KEY)).toBeInTheDocument()
    expect(screen.getByText(arabic(KEY))).toBeInTheDocument()
  })

  it('hides the sub-label from assistive technology and tags its language', () => {
    renderWithProviders(<BiLabel label={KEY} />, { language: 'ar' })

    const sub = screen.getByText(KEY)
    expect(sub).toHaveAttribute('aria-hidden', 'true')
    expect(sub).toHaveAttribute('lang', 'en')

    // The leading half carries the accessible name, so it must not be hidden.
    expect(screen.getByText(arabic(KEY))).not.toHaveAttribute('aria-hidden')
  })

  it('joins the pair on one line when inline', () => {
    renderWithProviders(<BiLabel label={KEY} inline />, { language: 'ar' })

    expect(screen.getByText(`· ${KEY}`)).toBeInTheDocument()
  })
})

function BothProbe({ label }: { label: string }) {
  return <span data-testid="both">{useBiLabel(label).both}</span>
}

describe('useBiLabel', () => {
  it('joins both languages with the separator the boards use', () => {
    renderWithProviders(<BothProbe label={KEY} />, { language: 'ar' })

    expect(screen.getByTestId('both')).toHaveTextContent(`${arabic(KEY)} · ${KEY}`)
  })

  it('collapses to one string when a key has no Arabic yet', () => {
    const untranslated = 'Zzz placeholder board name that has no Arabic'
    renderWithProviders(<BothProbe label={untranslated} />, { language: 'ar' })

    // Not "X · X": a missing translation should read as one label, not as a
    // pair that happens to say the same thing twice.
    expect(screen.getByTestId('both')).toHaveTextContent(untranslated)
    expect(screen.getByTestId('both').textContent).not.toContain('·')
  })
})
