import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkshopCheckIn } from '@/screens/workshop/WorkshopCheckIn'
import { arabic, renderWithProviders } from '../helpers/render'

/** What the receiver can actually record at check-in.
 *
 *  Two of the Workshop Flow canvas's check-in board's fields were missing here,
 *  and both lost information rather than polish: there was no way to log an
 *  **empty** tank, so a vehicle that arrived dry was recorded as a quarter
 *  full; and the odometer field stood alone, so a receiver typing 4,821 for a
 *  car last seen at 42,180 had nothing on screen to catch the dropped digit. */
describe('the check-in capture fields', () => {
  it('offers the five fuel levels the board offers, empty among them', async () => {
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: '/x' })

    const group = await screen.findByRole('radiogroup', { name: 'Fuel Level' })
    const levels = [...group.querySelectorAll('[role="radio"]')]
    expect(levels.map((chip) => chip.textContent)).toEqual([
      'Empty',
      '1/4',
      '1/2',
      '3/4',
      'Full',
    ])
  })

  it('records an empty tank as empty, rather than leaving it at a quarter', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: '/x' })

    const half = await screen.findByRole('radio', { name: '1/2' })
    const empty = screen.getByRole('radio', { name: 'Empty' })
    // The field opens with nothing chosen: a gauge nobody read is not a reading.
    expect(half).toHaveAttribute('aria-checked', 'false')

    await user.click(empty)
    expect(empty).toHaveAttribute('aria-checked', 'true')
    expect(half).toHaveAttribute('aria-checked', 'false')
  })

  it('says the two end levels in Arabic, which is why they are words and not E and F', () => {
    // The board draws these as the glyphs `E` and `F`. Spelt out, they are keys
    // the dictionary already carries; as initials they would be two new keys
    // that read as nothing aloud in either language.
    expect(arabic('Empty')).not.toBe('Empty')
    expect(arabic('Full')).not.toBe('Full')
  })

  it('puts the vehicle’s last odometer reading under the field, and links the two', async () => {
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: '/x' })

    const field = await screen.findByRole('textbox', { name: 'Odometer Reading' })

    // The figure is the car's own record — the first demo job is the Camry, on
    // file at 42,180 km — not a number this screen made up. The described-by
    // list also carries the policy sentence's id, so the hint is whichever
    // named element says "Last reading". The record loads after the field is on
    // screen, and the link appears with it, so both are read until they do.
    await waitFor(() => {
      const hint = (field.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .find((el) => el?.textContent?.includes('Last reading'))
      expect(hint?.textContent ?? '').toContain('42,180 km')
    })
  })
})
